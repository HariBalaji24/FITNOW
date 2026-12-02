import { db } from "../database/database.js";
import { todayIST } from "../utils/time.js";

/* Finished exercises per day, from the day the plan started until today (IST).
   Only ticked exercises count: un-ticking one takes it back off. */
const workoutsdoneonday = async (req, res) => {
  const userId = req.userId;
  try {
    const plan = await db.query(
      `SELECT to_char(MIN(createdat AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS created_date
       FROM workouts WHERE user_id=$1`,
      [userId]
    );
    const done = await db.query(
      `SELECT to_char(done_on, 'YYYY-MM-DD') AS workout_date, COUNT(*)::int AS total_workouts
       FROM workoutdone WHERE user_id=$1 AND isdone
       GROUP BY done_on ORDER BY done_on`,
      [userId]
    );

    const today = todayIST();
    const firstTick = done.rows[0]?.workout_date || null;
    const planStart = plan.rows[0]?.created_date || null;
    // A plan replaced later must not hide ticks from before it, so start at whichever is earlier
    const from = [planStart, firstTick].filter(Boolean).sort()[0] || null;

    if (done.rows.length === 0) {
      return res.json({ from, to: today, length: 0, exercises: [], message: planStart ? "No workouts are done" : "Workout not found" });
    }
    res.json({ from, to: today, length: done.rows.length, exercises: done.rows });
  } catch (error) {
    console.error("progress failed:", error.message);
    res.status(500).json({ message: "Could not load your progress" });
  }
};

export default { workoutsdoneonday };
