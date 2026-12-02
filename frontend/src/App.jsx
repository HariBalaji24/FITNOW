import { lazy, Suspense } from "react";
import { Route, Routes, Outlet, useLocation } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import Navbar from "../components/Navbar";
import { Toaster } from "react-hot-toast";
import ReminderWatcher from "../components/habits/ReminderWatcher";
import ErrorBoundary from "../components/ErrorBoundary";

/* Each page loads when it is first opened, so the first visit downloads less. */
const Login = lazy(() => import("../components/Login"));
const Home = lazy(() => import("../components/Home"));
const Today = lazy(() => import("../components/Today"));
const Deatils = lazy(() => import("../components/Details"));
const Workouts = lazy(() => import("../components/Workouts"));
const Workoutforeachday = lazy(() => import("../components/Workoutforeachday"));
const Diet = lazy(() => import("../components/Diet"));
const Profile = lazy(() => import("../components/Profile"));
const AiCoach = lazy(() => import("../components/AiCoach"));
const Progress = lazy(() => import("../components/Progress"));
const RewardsPage = lazy(() => import("../components/RewardsPage"));
const Groups = lazy(() => import("../components/Groups"));
const GroupDetail = lazy(() => import("../components/GroupDetail"));
const PlanChoice = lazy(() => import("../components/PlanChoice"));
const Builder = lazy(() => import("../components/Builder"));
const Review = lazy(() => import("../components/Review"));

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
