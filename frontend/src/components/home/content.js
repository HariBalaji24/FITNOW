import hero from "../../assets/photos/hero.webp";
import workout from "../../assets/photos/workout.webp";
import food from "../../assets/photos/food.webp";
import bar from "../../assets/photos/bar.webp";
import battle from "../../assets/photos/battle.webp";
import shape from "../../assets/photos/shape.webp";
import rack from "../../assets/photos/rack.webp";
import pullup from "../../assets/photos/pullup.webp";
import press from "../../assets/photos/press.webp";
import groupGym from "../../assets/photos/group-gym.webp";
import deadlift from "../../assets/photos/deadlift.webp";

export { hero, shape, rack };

export const programs = [
  { title: "Workouts", text: "Seven days of training built from your answers.", img: workout, to: "/app/workouts", icon: "dumbbell", pos: "50% 30%" },
  { title: "Meal plans", text: "Five meals a day that follow your diet and allergies.", img: food, to: "/app/nutrition", icon: "meal", pos: "50% 50%" },
  { title: "AI coach", text: "Ask about a lift, a meal or a bad week. Get a straight answer.", img: bar, to: "/app/coach", icon: "chat", pos: "50% 40%" },
  { title: "Progress", text: "Tick sessions off and watch the streak build.", img: battle, to: "/app/progress", icon: "chart", pos: "50% 60%" },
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

/* The three secondary pages, shown as big buttons right under the hero. */
export const quick = [
  { label: "AI Coach", sub: "Ask anything", to: "/app/coach", icon: "chat" },
  { label: "Muscles", sub: "See what you train", to: "/app/muscles", icon: "muscle" },
  { label: "Rewards", sub: "XP, levels & badges", to: "/app/rewards", icon: "trophy" },
];

/* Every feature of the app, including the newer ones. */
export const features = [
  { title: "Today", text: "One screen with your workout, meals, water and streak.", to: "/app/today", icon: "sun", img: hero, pos: "50% 30%" },
  { title: "Workouts", text: "Seven days built from your answers. Log sets, finish partial days.", to: "/app/workouts", icon: "dumbbell", img: workout, pos: "50% 30%" },
  { title: "Muscle map", text: "Tap a muscle to see how much you hit it and what trains it.", to: "/app/muscles", icon: "muscle", fresh: true, img: pullup, pos: "50% 25%" },
  { title: "Custom builder", text: "Pick your own exercises and design the plan yourself.", to: "/app/workouts/builder", icon: "plan", fresh: true, img: press, pos: "50% 40%" },
  { title: "Meal plans", text: "Five meals a day that follow your diet and allergies.", to: "/app/nutrition", icon: "meal", img: food, pos: "50% 50%" },
  { title: "AI coach", text: "Ask about a lift, a meal or a bad week. Get a straight answer.", to: "/app/coach", icon: "chat", img: bar, pos: "50% 40%" },
  { title: "Progress", text: "Weight, photos, streaks and a weekly review.", to: "/app/progress", icon: "chart", img: battle, pos: "50% 60%" },
  { title: "Rewards", text: "Earn XP and levels for every session you finish.", to: "/app/rewards", icon: "trophy", fresh: true, img: deadlift, pos: "50% 40%" },
  { title: "Groups", text: "Train with friends, share plans, run challenges, see a leaderboard.", to: "/app/groups", icon: "users", fresh: true, img: groupGym, pos: "50% 40%" },
];
