import { lazy, Suspense } from "react";
import { Route, Routes, Outlet, useLocation } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import Navbar from "./components/Navbar";
import { Toaster } from "react-hot-toast";
import ReminderWatcher from "./components/habits/ReminderWatcher";
import ErrorBoundary from "./components/ErrorBoundary";
import ServerWake from "./components/ServerWake";

/* Each page loads when it is first opened, so the first visit downloads less. */
const Login = lazy(() => import("./pages/Login"));
const Home = lazy(() => import("./pages/Home"));
const Today = lazy(() => import("./pages/Today"));
const Deatils = lazy(() => import("./pages/Details"));
const Workouts = lazy(() => import("./pages/Workouts"));
const Workoutforeachday = lazy(() => import("./pages/WorkoutDay"));
const Diet = lazy(() => import("./pages/Diet"));
const Profile = lazy(() => import("./pages/Profile"));
const AiCoach = lazy(() => import("./pages/AiCoach"));
const Progress = lazy(() => import("./pages/Progress"));
const RewardsPage = lazy(() => import("./pages/RewardsPage"));
const Groups = lazy(() => import("./pages/Groups"));
const GroupDetail = lazy(() => import("./pages/GroupDetail"));
const PlanChoice = lazy(() => import("./pages/PlanChoice"));
const Builder = lazy(() => import("./pages/Builder"));
const Review = lazy(() => import("./pages/Review"));
const Muscles = lazy(() => import("./pages/Muscles"));

const PageLoading = () => (
  <div role="status" aria-live="polite" className="flex min-h-[60vh] items-center justify-center">
    <div className="h-1.5 w-48 overflow-hidden bg-white/15">
      <div className="fn-sweep h-full w-2/5 bg-gold" />
    </div>
    <span className="sr-only">Loading</span>
  </div>
);

function WithNavbarLayout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:font-bold focus:text-ink"
      >
        Skip to content
      </a>
      <Navbar />
      <ReminderWatcher />
      <Outlet />
    </>
  );
}

const Googlewrapper = () => {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <Login />
    </GoogleOAuthProvider>
  );
};

function App() {
  const { pathname } = useLocation();
  return (
    <>
      <ServerWake />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 1500,
          style: {
            background: "#c6f432",
            color: "#050505",
            fontWeight: 600,
            borderRadius: 8,
          },
        }}
      />

      <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route element={<WithNavbarLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/today" element={<Today />} />
          <Route path="/workouts" element={<Workouts/>} />
          <Route path="/workouts/build" element={<Builder/>} />
          <Route path="/workouts/review" element={<Review/>} />
          <Route path="/workouts/:day" element={<Workoutforeachday/>} />
          <Route path="/muscles" element={<Muscles/>} />
          <Route path="/dietplan" element={<Diet/>} />
          <Route path="/profile" element={<Profile/>} />
          <Route path="/aicoach" element={<AiCoach/>} />
          <Route path="/progress" element={<Progress/>} />
          <Route path="/rewards" element={<RewardsPage/>} />
          <Route path="/groups" element={<Groups/>} />
          <Route path="/groups/:id" element={<GroupDetail/>} />
          <Route path="/join/:code" element={<Groups/>} />
        </Route>

        <Route>
          <Route path="/signin" element={<Googlewrapper />} />
          <Route path="/details" element={<Deatils />} />
          <Route path="/plan-choice" element={<PlanChoice />} />
        </Route>
      </Routes>
      </Suspense>
      </ErrorBoundary>
    </>
  );
}

export default App;
