import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { ApiError, del, get, patch } from "@/api/http.js";
import { useAuthStore } from "@/stores/auth.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useInvitesStore } from "@/stores/invites.js";

// uid is not an ID_PATTERN value: encoded, so a uid can never change the path (SEC-9).
const memberPath = (householdId, uid) =>
  `/households/${householdId}/members/${encodeURIComponent(uid)}`;

// The API's members map as rows: the owner first, then by name. A name may be null
// (KI-auth-web-google-1), so it sorts as an empty text.
function toMemberList(members) {
  return Object.entries(members ?? {})
    .map(([uid, { name, role }]) => ({ uid, name, role }))
    .sort(
      (a, b) =>
        (b.role === "owner") - (a.role === "owner") ||
        (a.name ?? "").localeCompare(b.name ?? ""),
    );
}

// The members of the current household, for the Settings section and its dialog.
export const useMembersStore = defineStore("members", () => {
  const members = ref([]); // [{ uid, name, role }]
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status of a failed load; null for any other failure

  const ownUid = computed(() => useAuthStore().user?.uid ?? null);
  const isOwner = computed(
    () =>
      members.value.find((member) => member.uid === ownUid.value)?.role ===
      "owner",
  );

  async function load() {
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      state.value = "idle"; // no household, no request
      return;
    }
    state.value = "loading";
    try {
      const answer = await get(`/households/${householdId}`);
      members.value = toMemberList(answer?.members);
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      errorStatus.value = error instanceof ApiError ? error.status : null;
      state.value = "error";
    }
  }

  // An ApiError propagates and the list stays unchanged (R7).
  async function remove(uid) {
    const householdId = useHouseholdStore().currentId;
    await del(memberPath(householdId, uid));
    members.value = members.value.filter((member) => member.uid !== uid);
    // The API moved the member's chores to the pool; the next visit reloads them.
    useChoresStore().reset();
  }

  async function transfer(uid) {
    const householdId = useHouseholdStore().currentId;
    const answer = await patch(`/households/${householdId}`, { ownerId: uid });
    members.value = toMemberList(answer?.members);
    // Copies in other stores: the invites section and the switcher's role labels (R3).
    // Neither rejects, so a successful transfer is never reported as failed.
    await Promise.all([
      useInvitesStore().load(),
      useHouseholdStore().loadHouseholds(),
    ]);
  }

  // The caller runs exitHousehold after it (R4).
  async function leave() {
    const householdId = useHouseholdStore().currentId;
    await del(memberPath(householdId, ownUid.value));
  }

  return {
    members,
    state,
    errorStatus,
    ownUid,
    isOwner,
    load,
    remove,
    transfer,
    leave,
  };
});
