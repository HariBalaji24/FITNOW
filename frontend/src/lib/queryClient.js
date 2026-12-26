import { QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";

const DAY = 24 * 60 * 60 * 1000;
const CACHE_KEY = "fn-cache";

/* Server data is cached for a minute and re-checked when the tab regains focus.
   gcTime must be at least as long as the persisted copy's maxAge. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60 * 1000, gcTime: DAY, retry: 1, refetchOnWindowFocus: false } },
});

export const persister = createSyncStoragePersister({ storage: window.localStorage, key: CACHE_KEY });

/* Only the lightweight, per-user lists survive a refresh. Photos and anything else stay in memory. */
const PERSISTED = new Set(["workouts", "diet", "details", "streak", "workoutsDone", "groups"]);

export const persistOptions = {
  persister,
  maxAge: DAY,
  buster: "v1", // bump to throw away every saved copy after a data-shape change
  dehydrateOptions: {
    shouldDehydrateQuery: (q) => q.state.status === "success" && PERSISTED.has(q.queryKey[0]),
  },
};

/* Called on sign-out so the next person on this browser never sees saved data. */
export const wipeCache = () => {
  queryClient.clear();
  window.localStorage.removeItem(CACHE_KEY);
};
