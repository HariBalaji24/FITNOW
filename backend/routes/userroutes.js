import express from "express"
import authcontroller from "../controller/authcontroller.js"
import workoutcontoller from "../controller/workoutcontroller.js"
import aicoachcontroller from "../controller/aicoachcontroller.js"
import progresscontroller from "../controller/progresscontroller.js"
import habits from "../controller/habitscontroller.js"
import * as groups from "../controller/groupcontroller.js"
import * as plans from "../controller/plancontroller.js"
import * as diet from "../controller/dietcontroller.js"
import * as today from "../controller/todaycontroller.js"
import * as gx from "../controller/groupextras.js"
import { requireAuth, requireSelf, identify } from "../middleware/auth.js"
import { authLimiter, aiLimiter, writeLimiter, dietLimiter } from "../middleware/limits.js"
import { invalidateMemory } from "../utils/coach/memory.js"

const router = express.Router()

/* Ids in the URL must be plain positive numbers. Anything else is rejected here with a 400, before it can
   reach a database query and come back as a confusing 500. */
for (const name of ["user_id", "id", "set_id", "item_id", "mealId", "foodId", "userId", "day"]) {
  router.param(name, (req, res, next, value) => (/^\d{1,9}$/.test(value) ? next() : res.status(400).json({ message: "Bad request" })))
}

// Per-user ceiling on anything that changes data
router.use(identify, writeLimiter)

/* Any successful write (a tick, a set, a plan edit, a profile change, an applied coach change) makes the
   coach's stored memory out of date. It is rebuilt on the next question. Asking the coach itself changes nothing. */
router.use((req, res, next) => {
  if (req.method !== "GET" && req.path !== "/aicoach") {
    res.on("finish", () => res.statusCode < 400 && invalidateMemory(req.userId));
  }
  next();
});

// Public: signing up and in
router.route("/google").get(authLimiter, authcontroller.googlelogin)
router.route("/signin").post(authLimiter, authcontroller.signin)
router.route("/login").post(authLimiter, authcontroller.login)

// Everything below needs a valid token, and routes with :user_id only work for that user
router.route("/getid").get(requireAuth, authcontroller.getid)
router.route("/adddetails").post(requireAuth, authcontroller.adddetails)
router.route("/updateuser/:user_id").put(requireSelf, authcontroller.updateuser)
router.route("/userdetails/:user_id").get(requireSelf, workoutcontoller.userdetails)

router.route("/workout-plan/:user_id").post(requireSelf, aiLimiter, workoutcontoller.workoutrecommend)
router.route("/getworkouts/:user_id").get(requireSelf, workoutcontoller.getallworkouts)
router.route("/workoutdone/:user_id").post(requireSelf, workoutcontoller.workoutdone)
router.route("/getchangedworkout/:user_id").get(requireSelf, workoutcontoller.getchangedworkout)

router.route("/diet-plan/:user_id").post(requireSelf, aiLimiter, workoutcontoller.dietrecommend)
router.route("/getdietplan/:user_id").get(requireSelf, workoutcontoller.getdiet)

router.route("/aicoach").post(requireAuth, aiLimiter, aicoachcontroller.aicoach)
router.route("/aicoach/actions/:id/apply").post(requireAuth, aicoachcontroller.apply)
router.route("/aicoach/actions/:id/undo").post(requireAuth, aicoachcontroller.undo)
router.route("/aicoach/actions/:id/dismiss").post(requireAuth, aicoachcontroller.dismiss)
router.route("/getresponse/:user_id").get(requireSelf, aicoachcontroller.getresponse)

router.route("/workoutsdoneonday/:user_id").get(requireSelf, progresscontroller.workoutsdoneonday)

router.route("/streak/:user_id").get(requireSelf, habits.getStreak)
router.route("/overview/:user_id").get(requireSelf, habits.getOverview)
router.route("/summary/:user_id").get(requireSelf, habits.getSummary)
router.route("/prefs/:user_id").get(requireSelf, habits.getPrefs).put(requireSelf, habits.savePrefs)
router.route("/sets/:user_id").get(requireSelf, habits.getSets).post(requireSelf, habits.addSet)
router.route("/sets/:user_id/:set_id").delete(requireSelf, habits.deleteSet)
router.route("/records/:user_id").get(requireSelf, habits.getRecords)
router.route("/strength/:user_id").get(requireSelf, habits.getStrength)
router.route("/metrics/:user_id").get(requireSelf, habits.getMetrics).post(requireSelf, habits.saveMetrics)
router.route("/metrics/:user_id/:item_id").delete(requireSelf, habits.deleteMetric)
router.route("/photos/:user_id").get(requireSelf, habits.getPhotos).post(requireSelf, habits.addPhoto)
router.route("/photos/:user_id/:item_id").delete(requireSelf, habits.deletePhoto)

router.route("/groups").get(requireAuth, groups.listGroups).post(requireAuth, groups.createGroup)
router.route("/groups/join").post(requireAuth, groups.joinGroup)
router.route("/groups/:id").get(requireAuth, groups.getGroup).put(requireAuth, groups.renameGroup).delete(requireAuth, groups.deleteGroup)
router.route("/groups/:id/code").post(requireAuth, groups.regenerateCode)
router.route("/groups/:id/me").put(requireAuth, groups.setSharing)
router.route("/groups/:id/members/:userId").delete(requireAuth, groups.removeMember)
router.route("/groups/:id/seen").post(requireAuth, gx.markSeen)
router.route("/groups/:id/react").post(requireAuth, gx.react)
router.route("/groups/:id/challenges").get(requireAuth, gx.getChallenges).post(requireAuth, gx.createChallenge)
router.route("/groups/:id/challenges/:cid").delete(requireAuth, gx.deleteChallenge)
router.route("/groups/:id/shared").get(requireAuth, gx.listShared).post(requireAuth, gx.shareWorkout)
router.route("/groups/:id/shared/:sid").delete(requireAuth, gx.deleteShared)
router.route("/groups/:id/shared/:sid/copy").post(requireAuth, gx.copyShared)
router.route("/groups/:id/plan").get(requireAuth, gx.getPlan).put(requireAuth, gx.setPlan).delete(requireAuth, gx.clearPlan)
router.route("/groups/:id/plan/follow").post(requireAuth, gx.followPlan).delete(requireAuth, gx.unfollowPlan)
router.route("/groups/:id/summary").get(requireAuth, gx.getSummary).post(requireAuth, aiLimiter, gx.makeSummary)

router.route("/today").get(requireAuth, today.getToday)
router.route("/today/adjust").post(requireAuth, today.setAdjust).delete(requireAuth, today.clearAdjust)

router.route("/plan/structured").get(requireAuth, plans.getStructuredPlan)
router.route("/plan/custom").post(requireAuth, plans.saveCustomPlan)
router.route("/plan/day/:day").put(requireAuth, plans.saveDay)
router.route("/plan/review").get(requireAuth, plans.getReview).post(requireAuth, aiLimiter, plans.createReview)

// Meal assistant: food setup, hostel menu, today's meals, swaps. Signed in, rate limited, and the user always comes from the token.
router.use("/diet", requireAuth, dietLimiter)
router.route("/diet/preferences").get(diet.getPreferences).put(diet.savePreferences)
router.route("/diet/foods").get(diet.getFoods)
router.route("/diet/prices/:foodId").put(diet.setPrice).delete(diet.clearPrice)
router.route("/diet/hostel-menu").get(diet.getHostelMenu).post(diet.saveHostelMenu)
router.route("/diet/hostel-menu/:id").patch(diet.patchHostelItem)
router.route("/diet/today").get(diet.getToday)
router.route("/diet/today/generate").post(diet.generateToday)
router.route("/diet/meals/:mealId/swap").post(diet.swapMeal)
router.route("/diet/meals/:mealId/complete").post(diet.completeMeal)
router.route("/diet/meals/:mealId/log-alternative").post(diet.logAlternative)
router.route("/diet/build-from-available-foods").post(diet.buildFromAvailableFoods)
router.route("/diet/affordable-additions").get(diet.getAffordableAdditions)

export default router
