/* Real photographs (CC0, see assets/photos/CREDITS.md) used to fill out the plan and group pages. */
import rack from "../assets/photos/rack.webp";
import deadlift from "../assets/photos/deadlift.webp";
import press from "../assets/photos/press.webp";
import pullup from "../assets/photos/pullup.webp";
import dumbbell from "../assets/photos/dumbbell.webp";
import bar from "../assets/photos/bar.webp";
import cage from "../assets/photos/train-cage.webp";
import trainPullup from "../assets/photos/train-pullup.webp";
import dips from "../assets/photos/train-dips.webp";
import chalk from "../assets/photos/train-chalk.webp";
import breakfast from "../assets/photos/meal-breakfast.webp";
import salad from "../assets/photos/meal-salad.webp";
import dinner from "../assets/photos/meal-dinner.webp";
import lunch from "../assets/photos/meal-lunch.webp";
import snack from "../assets/photos/meal-snack.webp";
import smoothie from "../assets/photos/meal-smoothie.webp";
import toast from "../assets/photos/meal-toast.webp";
import run from "../assets/photos/group-run.webp";
import boxing from "../assets/photos/group-boxing.webp";
import gym from "../assets/photos/group-gym.webp";

const TRAIN = [rack, deadlift, press, trainPullup, dips, cage, bar, chalk, dumbbell, pullup];

/* Picks a photo that fits the day's focus ("Legs", "Back and biceps"...), else rotates through the set. */
export const trainingPhoto = (focus = "", index = 0) => {
  const f = focus.toLowerCase();
  if (/leg|squat|glute|quad|lower/.test(f)) return rack;
  if (/dead|hamstring|posterior/.test(f)) return deadlift;
  if (/chest|push|press|bench/.test(f)) return press;
  if (/back|pull|lat/.test(f)) return trainPullup;
  if (/arm|bicep|tricep/.test(f)) return dips;
  if (/shoulder|delt/.test(f)) return dumbbell;
  if (/core|abs|ab /.test(f)) return chalk;
  if (/full|cardio|hiit|conditioning/.test(f)) return cage;
  return TRAIN[index % TRAIN.length];
};

export const MEAL_PHOTOS = { breakfast, snack1: smoothie, lunch, snack2: snack, snack: smoothie, dinner };
/* Banner photos for the Diet page cards. */
export const DIET_PHOTOS = { eat: lunch, cook: dinner, budget: toast, diet: salad, survival: snack, plan: smoothie, progress: breakfast, protein: smoothie };
export const MEAL_ALT = { salad, toast, lunch };
export const GROUP_PHOTOS = [run, boxing, gym];
export const groupPhoto = (id = 0) => GROUP_PHOTOS[Math.abs(Number(id) || 0) % GROUP_PHOTOS.length];