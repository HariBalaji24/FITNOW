/* Muscle reference: each group (matches MUSCLES in exercises.js) is split into the parts
   people actually train. Used by the Muscles page and by the "which part?" step in the builder. */
const wiki = (title, page) => ({ title, url: `https://en.wikipedia.org/wiki/${page}` });

export const ANATOMY = {
  Chest: [
    {
      id: "upper-chest", name: "Upper chest", muscle: "Pectoralis major (clavicular head)",
      does: "Lifts the arm forward and upward and pulls it across the body. Gives the top of the chest its shape.",
      exercises: [
        ["Incline Dumbbell Press", "Bench at 30 to 45 degrees; lower to the upper chest."],
        ["Incline Barbell Press", "Keep the elbows about 45 degrees from your sides."],
        ["Low-to-High Cable Fly", "Sweep the handles up and together in an arc."],
        ["Incline Push-up", "Hands on the floor, feet raised on a bench."],
      ],
      sources: [wiki("Pectoralis major", "Pectoralis_major")],
    },
    {
      id: "mid-chest", name: "Middle chest", muscle: "Pectoralis major (sternal head)",
      does: "The bulk of the chest. Pushes the arm forward and brings it across the body.",
      exercises: [
        ["Bench Press", "Shoulder blades pinched back, feet planted."],
        ["Dumbbell Bench Press", "Longer range of motion than the barbell."],
        ["Push-up", "Body in one straight line from head to heels."],
        ["Chest Fly", "Slight bend in the elbows; stop when you feel a stretch."],
      ],
      sources: [wiki("Pectoralis major", "Pectoralis_major")],
    },
    {
      id: "lower-chest", name: "Lower chest", muscle: "Pectoralis major (lower sternal fibres)",
      does: "Pulls the arm down and forward, as in a dip or a decline press.",
      exercises: [
        ["Dips", "Lean the torso forward to bias the chest over the triceps."],
        ["Decline Bench Press", "Use a spotter or safeties."],
        ["High-to-Low Cable Fly", "Bring the handles down and together toward the hips."],
        ["Decline Push-up", "Feet on a bench."],
      ],
      sources: [wiki("Pectoralis major", "Pectoralis_major")],
    },
  ],
  Back: [
    {
      id: "lats", name: "Lats", muscle: "Latissimus dorsi",
      does: "Pulls the arm down and back. The wide muscle that gives the back its V shape.",
      exercises: [
        ["Pull-up", "Start from a dead hang and drive the elbows down."],
        ["Lat Pulldown", "Pull the bar to the upper chest; do not swing."],
        ["Dumbbell Row", "Pull the elbow toward the hip."],
        ["Straight-Arm Pulldown", "Arms nearly straight; feel the lats, not the arms."],
      ],
      sources: [wiki("Latissimus dorsi", "Latissimus_dorsi_muscle")],
    },
    {
      id: "mid-back", name: "Mid back", muscle: "Rhomboids and middle trapezius",
      does: "Squeezes the shoulder blades together. Important for posture and for shoulder health.",
      exercises: [
        ["Seated Cable Row", "Squeeze the shoulder blades at the end of each rep."],
        ["Barbell Row", "Hinge at the hips with a flat back."],
        ["Chest-Supported Row", "Removes lower back from the lift."],
        ["Face Pull", "Pull toward the face with the elbows high."],
      ],
      sources: [wiki("Rhomboid muscles", "Rhomboid_muscles"), wiki("Trapezius", "Trapezius")],
    },
    {
      id: "traps", name: "Upper traps", muscle: "Upper trapezius",
      does: "Shrugs and rotates the shoulder blades. Supports the neck and holds heavy loads.",
      exercises: [
        ["Dumbbell Shrug", "Lift straight up; do not roll the shoulders."],
        ["Barbell Shrug", "Pause at the top."],
        ["Farmer's Carry", "Walk tall with a heavy weight in each hand."],
      ],
      sources: [wiki("Trapezius", "Trapezius")],
    },
    {
      id: "lower-back", name: "Lower back", muscle: "Erector spinae",
      does: "Keeps the spine straight and extends the torso. Works hard in every hinge and deadlift.",
      exercises: [
        ["Back Extension", "Rise until the body is straight; do not over-arch."],
        ["Deadlift", "Brace the core and keep the bar close."],
        ["Good Morning", "Light weight, slow, with a flat back."],
        ["Bird Dog", "A gentle, low-load option for beginners."],
      ],
      sources: [wiki("Erector spinae", "Erector_spinae_muscles")],
    },
  ],
  Shoulders: [
    {
      id: "front-delts", name: "Front delts", muscle: "Deltoid (anterior head)",
      does: "Lifts the arm forward and helps in every pressing movement.",
      exercises: [
        ["Overhead Press", "Squeeze the glutes and do not lean back."],
        ["Front Raise", "Lift to shoulder height, light weight."],
        ["Arnold Press", "Rotate the palms as you press."],
        ["Pike Push-up", "A bodyweight overhead press."],
      ],
      sources: [wiki("Deltoid", "Deltoid_muscle")],
    },
    {
      id: "side-delts", name: "Side delts", muscle: "Deltoid (lateral head)",
      does: "Lifts the arm out to the side. Builds shoulder width.",
      exercises: [
        ["Lateral Raise", "Lead with the elbows, stop at shoulder height."],
        ["Cable Lateral Raise", "Constant tension through the whole rep."],
        ["Upright Row", "Wide grip, elbows no higher than the shoulders."],
      ],
      sources: [wiki("Deltoid", "Deltoid_muscle")],
    },
    {
      id: "rear-delts", name: "Rear delts", muscle: "Deltoid (posterior head)",
      does: "Pulls the arm back. Balances all the pressing you do and helps posture.",
      exercises: [
        ["Face Pull", "Rope to the face, elbows high, squeeze at the end."],
        ["Reverse Fly", "Hinge forward and open the arms like wings."],
        ["Rear Delt Cable Fly", "Cross the cables and pull apart."],
        ["Band Pull-Apart", "Easy to do anywhere; high reps."],
      ],
      sources: [wiki("Deltoid", "Deltoid_muscle")],
    },
    {
      id: "rotator-cuff", name: "Rotator cuff", muscle: "Supraspinatus, infraspinatus, teres minor, subscapularis",
      does: "Four small muscles that hold the shoulder joint in place. Training them helps prevent shoulder injuries.",
      exercises: [
        ["External Rotation (cable or band)", "Elbow tucked at the side, very light load."],
        ["Internal Rotation (cable or band)", "Slow and controlled."],
        ["Scaption Raise", "Raise the arms at 30 degrees in front of the body, thumbs up."],
        ["Prone Y Raise", "Lie face down and lift the arms into a Y."],
      ],
      sources: [wiki("Rotator cuff", "Rotator_cuff")],
    },
  ],
  Arms: [
    {
      id: "biceps", name: "Biceps", muscle: "Biceps brachii",
      does: "Bends the elbow and turns the palm upward.",
      exercises: [
        ["Barbell Curl", "Keep the elbows pinned at your sides."],
        ["Incline Dumbbell Curl", "Stretches the long head of the biceps."],
        ["Preacher Curl", "Stops you from swinging the weight."],
        ["Chin-up", "Palms facing you."],
      ],
      sources: [wiki("Biceps", "Biceps")],
    },
    {
      id: "brachialis", name: "Brachialis and brachioradialis", muscle: "Brachialis, brachioradialis",
      does: "Elbow flexors that add thickness to the upper and lower arm, strongest with a neutral or overhand grip.",
      exercises: [
        ["Hammer Curl", "Palms face each other."],
        ["Reverse Curl", "Overhand grip, lighter weight."],
        ["Cross-Body Hammer Curl", "Curl toward the opposite shoulder."],
      ],
      sources: [wiki("Brachialis", "Brachialis_muscle"), wiki("Brachioradialis", "Brachioradialis")],
    },
    {
      id: "triceps", name: "Triceps", muscle: "Triceps brachii",
      does: "Straightens the elbow. About two thirds of your upper arm.",
      exercises: [
        ["Triceps Pushdown", "Elbows stay at your sides."],
        ["Skull Crusher", "Lower the bar to the forehead, slowly."],
        ["Overhead Triceps Extension", "Stretches the long head, the biggest part."],
        ["Close-Grip Bench Press", "Hands just inside shoulder width."],
      ],
      sources: [wiki("Triceps brachii", "Triceps_brachii_muscle")],
    },
    {
      id: "forearms", name: "Forearms", muscle: "Wrist flexors and extensors",
      does: "Control the wrist and grip. A stronger grip lifts heavier everywhere else.",
      exercises: [
        ["Wrist Curl", "Rest the forearms on a bench, move only the wrists."],
        ["Reverse Wrist Curl", "Palms facing down."],
        ["Dead Hang", "Hold a pull-up bar as long as you can."],
      ],
      sources: [wiki("Forearm", "Forearm")],
    },
  ],
  Legs: [
    {
      id: "quads", name: "Quads", muscle: "Quadriceps femoris",
      does: "Straightens the knee and helps lift the thigh. The front of the thigh.",
      exercises: [
        ["Barbell Squat", "Knees track over the toes, chest up."],
        ["Leg Press", "Do not lock out the knees."],
        ["Leg Extension", "Pause at the top."],
        ["Bulgarian Split Squat", "Rear foot on a bench."],
      ],
      sources: [wiki("Quadriceps femoris", "Quadriceps_femoris_muscle")],
    },
    {
      id: "hamstrings", name: "Hamstrings", muscle: "Biceps femoris, semitendinosus, semimembranosus",
      does: "Bends the knee and extends the hip. The back of the thigh.",
      exercises: [
        ["Romanian Deadlift", "Push the hips back, soft knees, flat back."],
        ["Leg Curl", "Control the lowering phase."],
        ["Nordic Curl", "Advanced; lower as slowly as you can."],
        ["Good Morning", "Light weight and slow."],
      ],
      sources: [wiki("Hamstring", "Hamstring")],
    },
    {
      id: "glutes", name: "Glutes", muscle: "Gluteus maximus, medius, minimus",
      does: "Extends and rotates the hip, and keeps the pelvis level when walking and running.",
      exercises: [
        ["Hip Thrust", "Chin tucked, squeeze at the top."],
        ["Glute Bridge", "A gentler version of the hip thrust."],
        ["Walking Lunge", "Long steps put more load on the glutes."],
        ["Cable Kickback", "Do not arch the lower back."],
      ],
      sources: [wiki("Gluteus maximus", "Gluteus_maximus")],
    },
    {
      id: "calves", name: "Calves", muscle: "Gastrocnemius and soleus",
      does: "Point the foot down. Gastrocnemius works best with straight knees, soleus with bent knees.",
      exercises: [
        ["Standing Calf Raise", "Full stretch at the bottom, pause at the top."],
        ["Seated Calf Raise", "Targets the soleus."],
        ["Single-Leg Calf Raise", "Hold a wall for balance."],
      ],
      sources: [wiki("Gastrocnemius", "Gastrocnemius_muscle"), wiki("Soleus", "Soleus_muscle")],
    },
    {
      id: "inner-thigh", name: "Inner thigh", muscle: "Adductor group",
      does: "Pulls the thigh toward the midline and stabilises the knee and hip.",
      exercises: [
        ["Sumo Squat", "Wide stance, toes turned out."],
        ["Adductor Machine", "Light to moderate load, controlled."],
        ["Copenhagen Plank", "Advanced core and adductor hold."],
      ],
      sources: [wiki("Adductor magnus", "Adductor_magnus_muscle")],
    },
  ],
  Core: [
    {
      id: "abs", name: "Abs", muscle: "Rectus abdominis",
      does: "Bends the spine forward and resists arching of the lower back. The six-pack muscle.",
      exercises: [
        ["Cable Crunch", "Curl the ribs toward the hips."],
        ["Hanging Leg Raise", "Do not swing; tilt the pelvis up."],
        ["Ab Wheel Rollout", "Stop before the lower back sags."],
        ["Reverse Crunch", "Lift the hips off the floor."],
      ],
      sources: [wiki("Rectus abdominis", "Rectus_abdominis_muscle")],
    },
    {
      id: "obliques", name: "Obliques", muscle: "Internal and external obliques",
      does: "Rotate and side-bend the trunk and resist unwanted twisting.",
      exercises: [
        ["Russian Twist", "Rotate the ribs, not just the arms."],
        ["Side Plank", "Hips stacked and lifted."],
        ["Pallof Press", "Resist the cable pulling you sideways."],
        ["Woodchopper", "Rotate through the torso."],
      ],
      sources: [wiki("Abdominal external oblique", "Abdominal_external_oblique_muscle"), wiki("Abdominal internal oblique", "Abdominal_internal_oblique_muscle")],
    },
    {
      id: "deep-core", name: "Deep core", muscle: "Transverse abdominis",
      does: "Works like a corset around the trunk and stabilises the spine under load.",
      exercises: [
        ["Plank", "Brace as if about to be punched; hold 20 to 60 seconds."],
        ["Dead Bug", "Keep the lower back flat on the floor."],
        ["Bird Dog", "Move slowly and keep the hips level."],
        ["Stomach Vacuum", "Exhale fully, then pull the navel in."],
      ],
      sources: [wiki("Transverse abdominal muscle", "Transverse_abdominal_muscle")],
    },
  ],
};

export const ANATOMY_GROUPS = Object.keys(ANATOMY);

/* Reading beyond this page. */
export const FURTHER_READING = [
  { title: "Kenhub: muscles of the human body", url: "https://www.kenhub.com/en/library/anatomy/muscles" },
  { title: "Wikipedia: list of muscles of the human body", url: "https://en.wikipedia.org/wiki/List_of_muscles_of_the_human_body" },
  { title: "ACE Fitness exercise library", url: "https://www.acefitness.org/resources/everyone/exercise-library/" },
];

/* Find a part by id: { part, group }. */
export const findPart = (id) => {
  for (const group of ANATOMY_GROUPS) {
    const part = ANATOMY[group].find((p) => p.id === id);
    if (part) return { part, group };
  }
  return null;
};
