import { watch } from "vue";
import { onApiError } from "@/api/http.js";
import { useAuthStore } from "@/stores/auth.js";

// The protected page the session ended on comes back after sign-in (R1, R2, R7).
function toSignIn(router) {
  const { meta, fullPath } = router.currentRoute.value;
  if (!meta.requiresAuth) {
    return Promise.resolve(); // sign-in, not-found, or before the first navigation
  }
  return router.replace({ name: "sign-in", query: { redirect: fullPath } });
}

// A 401 while signed in, outside sign-in (whose PUT /me keeps its own error, R5), ends the
// session; an ended session leaves the page. Returns the stop function.
export function watchSession(router) {
  const auth = useAuthStore();
  const stopApi = onApiError((error) => {
    if (
      error.status === 401 &&
      auth.user &&
      router.currentRoute.value.name !== "sign-in"
    ) {
      auth.endSession(); // never rejects
    }
  });
  const stopWatch = watch(
    () => auth.user,
    (current) => {
      if (!current && auth.sessionEnded) {
        toSignIn(router).catch(() => {}); // a failed navigation leaves the page; no unhandled rejection
      }
    },
  );
  return () => {
    stopApi();
    stopWatch();
  };
}
