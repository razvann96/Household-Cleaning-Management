// The household the pages show: the trimmed ID, or null when the variable is missing or blank.
// TODO(TD-rooms-chores-views-1): the household comes from the signed-in user (onboarding-ui, auth-web-google).
export function getHouseholdId(env = import.meta.env) {
  const value = env.VITE_DEMO_HOUSEHOLD_ID;
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  return value.trim();
}
