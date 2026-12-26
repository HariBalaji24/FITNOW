/* Common exercises, each with its main muscle group. Used for suggestions and auto-fill. */
export const MUSCLES = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Cardio", "Full body"];

export const FOCUS = ["Push", "Pull", "Legs", "Upper", "Lower", "Core", "Full Body", "Cardio", "Rest"];

export const EXERCISES = {
  "Bench Press": "Chest",
  "Incline Dumbbell Press": "Chest",
  "Push-up": "Chest",
  "Chest Fly": "Chest",
  "Dips": "Chest",
  "Pull-up": "Back",
  "Barbell Row": "Back",
  "Lat Pulldown": "Back",
  "Seated Cable Row": "Back",
  "Dumbbell Row": "Back",
  "Deadlift": "Back",
  "Overhead Press": "Shoulders",
  "Lateral Raise": "Shoulders",
  "Face Pull": "Shoulders",
  "Arnold Press": "Shoulders",
  "Barbell Curl": "Arms",
  "Hammer Curl": "Arms",
  "Triceps Pushdown": "Arms",
  "Skull Crusher": "Arms",
  "Barbell Squat": "Legs",
  "Goblet Squat": "Legs",
  "Leg Press": "Legs",
  "Romanian Deadlift": "Legs",
  "Walking Lunge": "Legs",
  "Leg Curl": "Legs",
  "Leg Extension": "Legs",
  "Hip Thrust": "Legs",
  "Calf Raise": "Legs",
  "Plank": "Core",
  "Hanging Leg Raise": "Core",
  "Cable Crunch": "Core",
  "Russian Twist": "Core",
  "Ab Wheel Rollout": "Core",
  "Treadmill Run": "Cardio",
  "Cycling": "Cardio",
  "Rowing Machine": "Cardio",
  "Jump Rope": "Cardio",
  "Burpees": "Full body",
  "Kettlebell Swing": "Full body",
};

/* Which muscle groups each focus is made of, to suggest exercises. */
export const FOCUS_MUSCLES = {
  Push: ["Chest", "Shoulders", "Arms"],
  Pull: ["Back", "Arms"],
  Legs: ["Legs"],
  Upper: ["Chest", "Back", "Shoulders", "Arms"],
  Lower: ["Legs", "Core"],
  Core: ["Core"],
  "Full Body": ["Legs", "Back", "Chest", "Core"],
  Cardio: ["Cardio"],
};

const KEYWORDS = {
  Chest: ["chest", "pec"],
  Back: ["back", "lat", "trap", "rhomboid"],
  Shoulders: ["shoulder", "delt"],
  Arms: ["bicep", "tricep", "forearm", "arm"],
  Legs: ["quad", "hamstring", "glute", "calf", "calves", "leg", "thigh", "hip"],
  Core: ["core", "abs", "abdominal", "oblique"],
  Cardio: ["cardio"],
};

/* "Quads Glutes" -> "Legs". Used when loading a plan that was written by the AI. */
export const toMuscle = (text = "") => {
  const t = text.toLowerCase();
  if (/full.?body/.test(t)) return "Full body";
  return MUSCLES.find((m) => KEYWORDS[m]?.some((k) => t.includes(k))) || "Full body";
};
