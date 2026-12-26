import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, Outlet, useLocation, useParams } from "react-router-dom";
import Navbar from "./components/Navbar";
import { Toaster } from "react-hot-toast";
import ReminderWatcher from "./components/habits/ReminderWatcher";
import ErrorBoundary from "./components/ErrorBoundary";
import ServerWake from "./components/ServerWake";
import { PageSkeleton } from "./components/ui";
import { ROUTES, LEGACY_REDIRECTS, TITLES } from "./lib/routes";

/* Each page loads when it is first opened, so the first visit downloads less. */
const Login = lazy(() => import("./pages/Login"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Home = lazy(() => import("./pages/Home"));
const Today = lazy(() => import("./pages/Today"));
const Details = lazy(() => import("./pages/Details"));
const Workouts = lazy(() => import("./pages/Workouts"));
const WorkoutDay = lazy(() => import("./pages/WorkoutDay"));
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

const PageLoading = () => <PageSkeleton />;

/* Sets the browser-tab title from the URL, e.g. "Workouts | FitNow". */
const useTitle = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const hit = TITLES.filter(([p]) => pathname.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0];
    document.title = hit ? `${hit[1]} | FitNow` : pathname === "/" ? "FitNow | Workouts, meals and a coach that fit you" : "FitNow";
  }, [pathname]);
};

/* The signed-in product: navbar, reminders and the skip link. */
function AppLayout() {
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

/* Sends an old URL to its new one, keeping :params, ?query and #hash. */
const LegacyRedirect = ({ to }) => {
  const params = useParams();
  const { search, hash } = useLocation();
  const path = to.replace(/:(\w+)/g, (_, k) => params[k] ?? "");
  return <Navigate to={`${path}${search}${hash}`} replace />;
};

function App() {
  const { pathname } = useLocation();
  useTitle();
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
            {/* Marketing and the product share the navbar */}
            <Route element={<AppLayout />}>
              <Route path={ROUTES.home} element={<Home />} />
              <Route path="/join/:code" element={<Groups />} />
              <Route path="/group/:id" element={<GroupDetail />} />

              <Route path={ROUTES.app}>
                <Route index element={<Navigate to={ROUTES.today} replace />} />
                <Route path="today" element={<Today />} />
                <Route path="workouts">
                  <Route index element={<Workouts />} />
                  <Route path="builder" element={<Builder />} />
                  <Route path="review" element={<Review />} />
                  <Route path=":day" element={<WorkoutDay />} />
                </Route>
                <Route path="muscles" element={<Muscles />} />
                <Route path="nutrition" element={<Diet />} />
                <Route path="coach" element={<AiCoach />} />
                <Route path="progress" element={<Progress />} />
                <Route path="rewards" element={<RewardsPage />} />
                <Route path="groups" element={<Groups />} />
                <Route path="settings">
                  <Route index element={<Navigate to="profile" replace />} />
                  <Route path="profile" element={<Profile />} />
                </Route>
              </Route>
            </Route>

            {/* Authentication: full-screen, no navbar */}
            <Route path={ROUTES.login} element={<Login mode="login" />} />
            <Route path={ROUTES.signup} element={<Login mode="signup" />} />
            <Route path={ROUTES.googleCallback} element={<AuthCallback />} />

            {/* Account setup */}
            <Route path="/onboarding">
              <Route index element={<Navigate to="profile" replace />} />
              <Route path="profile" element={<Details />} />
              <Route path="plan" element={<PlanChoice />} />
            </Route>

            {/* Old URLs still work */}
            {Object.entries(LEGACY_REDIRECTS).map(([from, to]) => (
              <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
            ))}

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}

export default App;
