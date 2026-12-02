import hero from "../../assets/photos/hero.webp";
import workout from "../../assets/photos/workout.webp";
import food from "../../assets/photos/food.webp";
import bar from "../../assets/photos/bar.webp";
import battle from "../../assets/photos/battle.webp";
import shape from "../../assets/photos/shape.webp";
import rack from "../../assets/photos/rack.webp";

export { hero, shape, rack };

export const programs = [
  { title: "Workouts", text: "Seven days of training built from your answers.", img: workout, to: "/workouts", icon: "dumbbell", pos: "50% 30%" },
  { title: "Meal plans", text: "Five meals a day that follow your diet and allergies.", img: food, to: "/dietplan", icon: "meal", pos: "50% 50%" },
  { title: "AI coach", text: "Ask about a lift, a meal or a bad week. Get a straight answer.", img: bar, to: "/aicoach", icon: "chat", pos: "50% 40%" },
  { title: "Progress", text: "Tick sessions off and watch the streak build.", img: battle, to: "/progress", icon: "chart", pos: "50% 60%" },
];

export const strip = [
  ["plan", "7-day plan", "Built from your answers"],
  ["meal", "Meal plans", "Five meals a day"],
  ["chat", "AI coach", "Answers in plain words"],
  ["chart", "Progress", "Every set you tick"],
];

export const steps = [
  ["Sign in", "Google or email. One account keeps everything together."],
  ["Answer four pages", "About you, your body, your training and your food."],
  ["Get your plan", "Workouts and meals are generated from your answers."],
  ["Tick it off", "Finished sessions show up in your progress."],
];

export const exampleRows = [
  ["Workouts", "4 of 5 completed"],
  ["Exercises ticked", "38 of 45"],
  ["Active minutes", "210 of 300"],
];
