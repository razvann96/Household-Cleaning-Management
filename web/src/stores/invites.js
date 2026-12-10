import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, del, get, post } from "@/api/http.js";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

const invitesPath = (householdId) => `/households/${householdId}/invites`;

// The invite links of the current household, for the Settings section.
export const useInvitesStore = defineStore("invites", () => {
  const invites = ref([]); // active links, newest first, as the API lists them
  const isOwner = ref(false);
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status of a failed load; null for any other failure
  let ownName = ""; // the owner's member name, for the row of a link created here

  async function load() {
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      state.value = "idle"; // no household, no request (Settings without one)
      return;
    }
    state.value = "loading";
    try {
      const { members } = await get(`/households/${householdId}`);
      const me = members?.[useAuthStore().user?.uid];
      isOwner.value = me?.role === "owner";
      ownName = me?.name ?? "";
      // A member would get 403 for the list: only the owner asks for it.
      invites.value = isOwner.value ? await get(invitesPath(householdId)) : [];
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      errorStatus.value = error instanceof ApiError ? error.status : null;
      state.value = "error";
    }
  }

  // The 201 has no createdBy: the row takes the owner's own name, with no second request.
  // An ApiError propagates and the list stays as it was.
  async function create() {
    const householdId = useHouseholdStore().currentId;
    const { id, token, expiresAt } = await post(invitesPath(householdId));
    const { uid } = useAuthStore().user;
    invites.value = [
      { id, createdBy: { uid, name: ownName }, expiresAt },
      ...invites.value,
    ];
    return { id, token, expiresAt };
  }

  // A 404 means the link is already gone, which is what the owner asked for (as D97).
  async function revoke(inviteId) {
    const householdId = useHouseholdStore().currentId;
    try {
      await del(`${invitesPath(householdId)}/${inviteId}`);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
    invites.value = invites.value.filter((invite) => invite.id !== inviteId);
  }

  return { invites, isOwner, state, errorStatus, load, create, revoke };
});
