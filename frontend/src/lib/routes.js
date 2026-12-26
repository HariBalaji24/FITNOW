/* Every URL in the app, in one place.
   Public pages sit at the root, the signed-in product lives under /app, account setup under /onboarding,
   and OAuth providers return to /auth/callback/<provider>. */
export const ROUTES = {
  home: "/",

  // Authentication
  login: "/login",
  signup: "/signup",
  googleCallback: "/auth/callback/google",

  // Onboarding
  onboardingProfile: "/onboarding/profile",
  onboardingPlan: "/onboarding/plan",

  // Product
  app: "/app",
  today: "/app/today",
  workouts: "/app/workouts",
  workoutBuilder: "/app/workouts/builder",
  workoutReview: "/app/workouts/review",
  workoutDay: (day) => `/app/workouts/${day}`,
  muscles: "/app/muscles",
  nutrition: "/app/nutrition",
  coach: "/app/coach",
  progress: "/app/progress",
  rewards: "/app/rewards",
  groups: "/app/groups",
  group: (id) => `/group/${id}`,
  profile: "/app/settings/profile",

  // Shared invite links, kept short because people paste them into chats
  join: (code) => `/join/${code}`,
};

/* Old URLs keep working: each one redirects to its new home. `:param` segments carry over. */
export const LEGACY_REDIRECTS = {
  "/signin": ROUTES.signup,
  "/details": ROUTES.onboardingProfile,
  "/plan-choice": ROUTES.onboardingPlan,
  "/today": ROUTES.today,
  "/workouts": ROUTES.workouts,
  "/workouts/build": ROUTES.workoutBuilder,
  "/workouts/review": ROUTES.workoutReview,
  "/workouts/:day": "/app/workouts/:day",
  "/muscles": ROUTES.muscles,
  "/dietplan": ROUTES.nutrition,
  "/aicoach": ROUTES.coach,
  "/progress": ROUTES.progress,
  "/rewards": ROUTES.rewards,
  "/groups": ROUTES.groups,
  "/groups/:id": "/group/:id",
  "/app/groups/:id": "/group/:id",
  "/profile": ROUTES.profile,
};

/* Browser-tab titles, matched by the longest prefix. */
export const TITLES = [
  [ROUTES.login, "Log in"],
  [ROUTES.signup, "Create your account"],
  [ROUTES.googleCallback, "Signing you in"],
  [ROUTES.onboardingProfile, "Set up your profile"],
  [ROUTES.onboardingPlan, "Choose your plan"],
  [ROUTES.workoutBuilder, "Workout builder"],
  [ROUTES.workoutReview, "Plan review"],
  [ROUTES.today, "Today"],
  [ROUTES.workouts, "Workouts"],
  [ROUTES.muscles, "Muscles"],
  [ROUTES.nutrition, "Nutrition"],
  [ROUTES.coach, "AI Coach"],
  [ROUTES.progress, "Progress"],
  [ROUTES.rewards, "Rewards"],
  [ROUTES.groups, "Groups"],
  [ROUTES.profile, "Profile"],
  ["/group/", "Group"],
  ["/join/", "Join a group"],
];

/* Only allow redirects to a path inside this app, never to another site. */
export const safeNext = (value, fallback = ROUTES.today) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
