import { z } from "zod";

import press from "../assets/photos/press.webp";
import pullup from "../assets/photos/pullup.webp";
import battle from "../assets/photos/battle.webp";
import bar from "../assets/photos/bar.webp";
import food from "../assets/photos/food.webp";

const str = (msg) => z.string().min(1, msg);
const num = (msg) => z.number().min(1, msg);

/* One screen per page. `why` tells the person what the answers are used for. */
export const pages = [
  {
    title: "About you",
    why: "Your age and gender set the starting load and the calorie target.",
    line: ["Honest answers", "build the best plan."],
    image: press,
    schema: z.object({ firstname: str("First name"), secondname: str("Last name"), age: num("Age"), gender: str("Gender") }),
    fields: [
      { name: "firstname", label: "First name", type: "text", half: true },
      { name: "secondname", label: "Last name", type: "text", half: true },
      { name: "age", label: "Age", type: "number", unit: "years" },
      { name: "gender", label: "Gender", choices: ["Male", "Female", "Other"] },
    ],
  },
  {
    title: "Your body",
    why: "Height and weight give your BMI. Injuries and conditions keep the plan safe.",
    line: ["Start from", "where you are."],
    image: pullup,
    schema: z.object({
      height: num("Height"),
      weight: num("Weight"),
      targetweight: num("Goal weight"),
      condition: str("Health condition"),
      injury: str("Injuries"),
    }),
    fields: [
      { name: "height", label: "Height", type: "number", unit: "cm", half: true },
      { name: "weight", label: "Weight", type: "number", unit: "kg", half: true },
      { name: "targetweight", label: "Goal weight", type: "number", unit: "kg" },
      {
        name: "condition",
        label: "Health conditions (pick all that apply)",
        multi: true,
        choices: [
          "None",
          "Diabetes",
          "PCOS",
          "Thyroid",
          "Hypertension",
          "High cholesterol",
          "Asthma",
          "Heart Disease",
          "Arthritis",
          "Osteoporosis",
          "Pregnant or postpartum",
        ],
      },
      {
        name: "injury",
        label: "Injuries or sore areas to protect (pick all that apply)",
        multi: true,
        choices: ["None", "Neck", "Shoulder", "Elbow", "Wrist", "Upper back", "Lower back", "Hip", "Knee", "Ankle or foot"],
      },
    ],
  },
  {
    title: "Your training",
    why: "We pick exercises that match your level and the kit you can reach.",
    line: ["Train with", "what you have."],
    image: battle,
    schema: z.object({
      experience: str("Experience"),
      location: str("Where you train"),
      equipment: str("Equipment"),
      frequency: num("Days per week"),
      duration: num("Session length"),
    }),
    fields: [
      { name: "experience", label: "Training experience", choices: ["Beginner", "Intermediate", "Advanced"] },
      { name: "location", label: "Where you train", choices: ["Gym", "Home", "Outdoors or park", "Both"] },
      {
        name: "equipment",
        label: "Equipment you can use (pick all that apply)",
        multi: true,
        choices: [
          "Full gym",
          "Barbell and rack",
          "Dumbbells",
          "Kettlebells",
          "Resistance bands",
          "Pull-up bar",
          "Bench",
          "Machines and cables",
          "Cardio machine",
          "Bodyweight only",
        ],
      },
      { name: "frequency", label: "Days per week", choices: [2, 3, 4, 5, 6] },
      { name: "duration", label: "Minutes per session", choices: [20, 30, 45, 60, 75, 90, 120] },
    ],
  },
  {
    title: "Your goal",
    why: "The goal decides the exercise mix. Your daily activity adjusts how hard we push.",
    line: ["One goal.", "Seven days a week."],
    image: bar,
    schema: z.object({ goal: str("Goal"), activity: str("Daily activity") }),
    fields: [
      { name: "goal", label: "What are you training for?", choices: [
          "Fat Loss",
          "Muscle Gain",
          "Body Recomposition",
          "Maintain Weight",
          "Strength & Endurance",
          "General Fitness",
          "Flexibility & Mobility",
          "Sports Performance",
        ],
      },
      { name: "activity", label: "A normal day for you", choices: ["Mostly sitting", "Lightly active", "On my feet", "Physical job"] },
    ],
  },
  {
    title: "Your food",
    why: "Your meal plan follows your diet, your cuisine and your allergies.",
    line: ["Eat to", "fuel the work."],
    image: food,
    schema: z.object({ diet: str("Diet type"), meal: str("Cuisine"), allergy: str("Allergies") }),
    fields: [
      { name: "diet", label: "Diet type", choices: ["Vegetarian", "Non-Vegetarian", "Vegan", "Eggetarian", "Pescatarian", "Jain", "Keto or low-carb"] },
      {
        name: "meal",
        label: "Cuisine",
        choices: [
          "South Indian",
          "North Indian",
          "East Indian",
          "West Indian",
          "Indian Mixed",
          "Continental",
          "Mediterranean",
          "Asian",
          "Middle Eastern",
          "Italian",
          "Mexican",
          "American",
        ],
      },
      {
        name: "allergy",
        label: "Allergies and foods to avoid (pick all that apply)",
        multi: true,
        choices: [
          "None",
          "Lactose Intolerant",
          "Gluten-Free",
          "Tree nuts",
          "Peanuts",
          "Eggs",
          "Soy",
          "Fish",
          "Shellfish",
          "Sesame",
          "Mustard",
          "Garlic or onion",
        ],
      },
    ],
  },
];

export const numeric = ["height", "weight", "targetweight", "age", "frequency", "duration"];

export const bmiLabel = (b) => (b < 18.5 ? "Underweight" : b < 25 ? "Healthy range" : b < 30 ? "Overweight" : "Obese range");


/* Multi-select answers are stored as one comma-separated string, e.g. "Knee, Lower back". */
export const toList = (v) =>
  String(v ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/* "None" cannot be combined with anything else: picking it clears the rest, and picking
   anything else clears "None". */
export const toggleChoice = (current, choice) => {
  const list = toList(current);
  if (choice === "None") return list.includes("None") ? "" : "None";
  const next = list.includes(choice) ? list.filter((x) => x !== choice) : [...list.filter((x) => x !== "None"), choice];
  return next.join(", ");
};
