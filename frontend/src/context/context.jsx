import { createContext, useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { wipeCache } from "../lib/queryClient";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export const Context = createContext();

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

/* Every call to our own API carries the sign-in token. The server checks it on every
   private route, so no page has to remember to add the header itself. */
axios.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("auth-token");
  if (token && String(cfg.url || "").startsWith(API) && !cfg.headers?.Authorization) {
    cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

/* What the pages need to know, so none of them has to guess from missing data:
   detailsStatus: "loading" | "missing" (profile not filled in) | "ready"
   workoutStatus / dietStatus: "idle" | "generating" | "failed" | "done" */
export const ContextProvider = ({ children }) => {
  const token = localStorage.getItem("auth-token");
  const url = API;
  const [id, setId] = useState(null);
  const [accountName, setAccountName] = useState(""); // the name on the sign-in account, a fallback for greetings
  const [workoutStatus, setWorkoutStatus] = useState("idle");
  const [dietStatus, setDietStatus] = useState("idle");
  const [detailsfilled,setdetailsfilled] = useState(false)
  const [logged,setlogged] = useState(false)
  const [, setAuthTick] = useState(0); // bumps to re-read the token after it is cleared
  const busy = useRef({ workout: false, diet: false });

  /* Streak, weekly goal and badges. Call refreshStreak again after anything that changes them. */
  const streakQuery = useQuery({
    queryKey: ["streak", id],
    enabled: !!token && !!id,
    queryFn: async () => (await axios.get(`${url}/streak/${id}`)).data,
  });
  const streak = token ? streakQuery.data ?? null : null;
  const refreshStreak = useCallback(() => streakQuery.refetch(), [streakQuery.refetch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    // Retries a few times, because the database can be slow to wake up on the first request
    async function fetchId() {
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        try {
          const res = await axios.get(`${url}/getid`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.data?.user_id) {
            if (!cancelled) {
              setId(res.data.user_id);
              setAccountName(res.data.name || "");
            }
            return;
          }
        } catch (err) {
          // 401: the token is expired or its account no longer exists. Sign the person out.
          if (err.response?.status === 401) {
            wipeCache();
            localStorage.removeItem("auth-token");
            if (!cancelled) {
              setId(null);
              setAuthTick((t) => t + 1);
            }
            return;
          }
          console.log("Error fetching ID:", err);
        }
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }

    fetchId();
    return () => {
      cancelled = true;
    };
  }, [token, url]);

  // The profile. A 404 means the person has not filled it in yet (the query answers null).
  const detailsQuery = useQuery({
    queryKey: ["details", id],
    enabled: !!token && !!id,
    staleTime: 0,
    queryFn: async () => {
      try {
        return (await axios.get(`${url}/userdetails/${id}`)).data;
      } catch (err) {
        if (err.response?.status === 404) return null;
        throw err;
      }
    },
  });
  const details = token ? detailsQuery.data ?? null : null;
  const detailsStatus = !token || !detailsQuery.isSuccess ? "loading" : detailsQuery.data ? "ready" : "missing";
  const refreshDetails = useCallback(() => detailsQuery.refetch(), [detailsQuery.refetch]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Asks the server to build a plan. The server answers 200 when one already exists. */
  const queryClient = useQueryClient();
  const build = useCallback(
    async (kind, path, setStatus) => {
      if (!id || !details || busy.current[kind]) return;
      busy.current[kind] = true;
      setStatus("generating");
      try {
        await axios.post(`${url}/${path}/${id}`); // the server builds it from the saved profile
        queryClient.invalidateQueries({ queryKey: [kind === "workout" ? "workouts" : "diet", id] }); // cached copy is now old
        setStatus("done");
      } catch (err) {
        console.error(`Could not generate the ${kind} plan:`, err);
        setStatus("failed");
      } finally {
        busy.current[kind] = false;
      }
    },
    [id, details, url, queryClient]
  );

  const generateWorkout = useCallback(() => build("workout", "workout-plan", setWorkoutStatus), [build]);
  const generateDiet = useCallback(() => build("diet", "diet-plan", setDietStatus), [build]);

  // Workout plan: only when the person chose "Let AI build it" (the profile must be filled in)
  useEffect(() => {
    if (detailsfilled && detailsStatus === "ready" && workoutStatus === "idle") generateWorkout();
  }, [detailsfilled, detailsStatus, workoutStatus, generateWorkout]);

  // Plans are built only when the person presses a button on the Workouts or Diet page.

  // Anyone who was signed out loses their cached state
  useEffect(() => {
    if (token) return;
    setWorkoutStatus("idle");
    setDietStatus("idle");
  }, [token]);

  return (
    <Context.Provider
      value={{
        url,
        token,
        id,
        setId,
        details,
        accountName,
        detailsStatus,
        workoutStatus,
        dietStatus,
        generateWorkout,
        generateDiet,
        // kept so older components keep working: false while building, true when done
        workoutgenerated: workoutStatus === "generating" ? false : workoutStatus === "done" ? true : undefined,
        dietgenerated: dietStatus === "generating" ? false : dietStatus === "done" ? true : undefined,
        logged,
        setlogged,
        setdetailsfilled,
        refreshDetails,
        streak,
        refreshStreak,
      }}
    >
      {children}
    </Context.Provider>
  );
};
