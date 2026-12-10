import { sendNotification, setVapidDetails } from "web-push";
import { loadTodayPlan } from "../todayPlan.js";
import { digestMessage, isDigestDue } from "./digest.js";

const DEFAULT_INTERVAL_MS = 60_000;
const PUSH_TTL_SECONDS = 6 * 3600; // a digest older than six hours is no longer news
const PUSH_TIMEOUT_MS = 10_000;
const GONE = [404, 410]; // the push service no longer knows the subscription

// One digest run: each member with a push subscription whose digest time has come gets today's
// plan. One member's error never stops the others. Errors are logged by status code or message
// only: a WebPushError carries the endpoint, a capability URL (SEC-10).
export async function runDigest({ userStore, householdStore, send, now }) {
  const at = now(); // once: every member is checked at the same instant
  for (const target of await userStore.listPushTargets()) {
    try {
      await digestFor(target, { userStore, householdStore, send, at });
    } catch (error) {
      console.error(
        `Daily digest failed for ${target.uid}: ${error.statusCode ?? error.message}`,
      );
    }
  }
}

async function digestFor(
  { uid, profile, lastDigestDay, subscriptions },
  { userStore, householdStore, send, at },
) {
  const householdId = profile.householdIds?.at(-1); // the current household (D83)
  if (householdId === undefined) {
    return;
  }
  const membership = await householdStore.getMemberHousehold(householdId, uid);
  if (!membership?.isMember) {
    return;
  }
  const { timezone } = membership.household;
  const { due, day } = isDigestDue({
    at,
    timezone,
    digestTime: profile.digestTime,
    quietHours: profile.quietHours,
    lastDigestDay,
  });
  // The claim comes before the plan read and the send: a failure then loses one day's digest, but
  // two runs can never send it twice.
  if (!due || !(await userStore.claimDigestDay(uid, day))) {
    return;
  }
  const plan = await loadTodayPlan({
    householdStore,
    userStore,
    householdId,
    timezone,
    uid,
    at,
  });
  const message = digestMessage(
    plan.chores.filter((chore) => chore.notify !== "never"),
    profile.locale,
  );
  if (message === null) {
    return; // nothing to do today, or away: the day still counts as handled
  }
  for (const { id, ...subscription } of subscriptions) {
    try {
      await send(subscription, message);
    } catch (error) {
      if (GONE.includes(error.statusCode)) {
        await userStore.deletePushSubscription(uid, id);
      } else {
        console.error(
          `Daily digest push failed for ${uid}/${id}: ${error.statusCode ?? error.message}`,
        );
      }
    }
  }
}

// Validates the VAPID details once, so bad keys stop the server at start-up.
export function createPushSender({ publicKey, privateKey, subject }) {
  setVapidDetails(subject, publicKey, privateKey);
  return ({ endpoint, keys }, message) =>
    sendNotification({ endpoint, keys }, JSON.stringify(message), {
      TTL: PUSH_TTL_SECONDS,
      urgency: "low",
      timeout: PUSH_TIMEOUT_MS,
    });
}

// Calls runOnce every interval; returns stop(). A tick while a run is still going is skipped, and
// a failed run is logged, since an unhandled rejection would end the process.
export function startDigestScheduler(
  runOnce,
  { intervalMs = DEFAULT_INTERVAL_MS } = {},
) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) {
      return;
    }
    running = true;
    try {
      await runOnce();
    } catch (error) {
      console.error(`Daily digest run failed: ${error.message}`);
    } finally {
      running = false;
    }
  }, intervalMs);
  return () => clearInterval(timer);
}
