/* The plan reviewer's rules. Pure functions, no database and no AI.
   Every check below comes from a published guideline or is marked as coaching practice.
   The AI only writes plan-specific advice on top of these findings. It never sets the score. */

export const RUBRIC_VERSION = 3;

export const GROUPS = ["chest", "back", "shoulders", "arms", "legs", "core", "cardio"];
const MAJOR = ["chest", "back", "shoulders", "legs"];

const KEYWORDS = {
  chest: ["chest", "pec"],
  back: ["back", "lat", "trap", "rhomboid", "erector"],
  shoulders: ["shoulder", "delt"],
  arms: ["bicep", "tricep", "forearm", "arm"],
  legs: ["quad", "hamstring", "glute", "calf", "calves", "leg", "thigh", "adductor", "abductor", "hip"],
  core: ["core", "abs", "abdominal", "oblique", "plank"],
  cardio: ["cardio", "conditioning", "endurance", "heart"],
};

/* ── Sources. `kind` tells the reader how strong each one is. ───────────────── */
export const REFS = {
  who2020: {
    title: "WHO guidelines on physical activity and sedentary behaviour (2020)",
    url: "https://pubmed.ncbi.nlm.nih.gov/33239350/",
    kind: "Public-health guideline",
  },
  acsm2009: {
    title: "ACSM position stand: Progression models in resistance training for healthy adults (2009)",
    url: "https://acsm.org/wp-content/uploads/2025/01/Progression-Models-in-Resistance-Training-for-Healthy-Adults.pdf",
    kind: "Position stand",
  },
  acsm2026: {
    title: "ACSM position stand: Resistance training prescription for muscle function, hypertrophy and physical performance (2026)",
    url: "https://acsm.org/resistance-training-guidelines-update-2026/",
    kind: "Position stand, overview of 137 reviews",
  },
  schoenfeld2017: {
    title: "Schoenfeld, Ogborn and Krieger (2017): Dose-response relationship between weekly resistance training volume and increases in muscle mass",
    url: "https://doi.org/10.1080/02640414.2016.1210197",
    kind: "Systematic review and meta-analysis",
  },
  frequency: {
    title: "Resistance training frequency and skeletal muscle hypertrophy: a review of available evidence (2018)",
    url: "https://www.sciencedirect.com/science/article/abs/pii/S1440244018308624",
    kind: "Review",
  },
  apta: {
    title: "Patellofemoral pain: guidelines from the American Physical Therapy Association (AAFP summary, 2020)",
    url: "https://www.aafp.org/afp/2020/1001/p442",
    kind: "Clinical practice guideline",
  },
};

/* The facts the AI is allowed to lean on. Anything else it says is its own judgement. */
export const EVIDENCE_NOTES = [
  "WHO (2020): adults should do muscle-strengthening activities that involve all major muscle groups, on 2 or more days a week.",
  "WHO (2020): aim for 150-300 minutes of moderate aerobic activity a week, or 75-150 minutes of vigorous activity.",
  "ACSM (2009): novice lifters are advised 2-3 training days a week, with loads around 8-12 repetition maximum.",
  "Schoenfeld et al. (2017): more weekly sets per muscle gives more muscle growth, with the largest effects at 10 or more sets a week and the smallest under 5.",
  "Training each muscle twice a week was favoured in an earlier meta-analysis, but later work found no clear frequency effect once total weekly volume is equal.",
  "ACSM (2026): regular participation matters most; hypertrophy was not meaningfully changed by loads from low to high when effort was sufficient.",
  "APTA (2020) for patellofemoral knee pain: exercise therapy works, with an emphasis on hip and core strengthening; squats, lunges and step-downs are among the exercises used.",
  "Push-to-pull ratios and rest-day rules are coaching practice, not firm research findings.",
];

/* ── Parsing the stored plan ─────────────────────────────────────────────────── */
export const groupsIn = (text) => {
  const t = String(text || "").toLowerCase();
  if (/full.?body/.test(t)) return ["legs", "back", "chest", "shoulders", "core"];
  return GROUPS.filter((g) => KEYWORDS[g].some((k) => t.includes(k)));
};

/* "Squat (4x8 - note - ~256 kcal - Legs) Bench (...)" -> [{ name, sets, reps, note, muscles }] */
export function parseExercises(text) {
  const out = [];
  const src = String(text || "").replace(/["{}]/g, "");
  for (const m of src.matchAll(/([^()]+?)\s*\(([^()]*)\)/g)) {
    const name = m[1].replace(/^[\s,]+/, "").trim();
    if (!name) continue;
    const parts = m[2].split(/\s[—-]\s/).map((p) => p.trim());
    const sr = (parts[0] || "").match(/(\d+)\s*x\s*(\d+)/i);
    out.push({
      name,
      sets: sr ? Number(sr[1]) : 3,
      reps: sr ? Number(sr[2]) : 10,
      note: parts[1] || "",
      muscles: parts[3] || parts[parts.length - 1] || "",
      userNote: parts[4] || "", // the person's own note, kept as a fifth part
    });
  }
  return out;
}

export const isRest = (focus, exercises) => /^rest$/i.test(String(focus).trim()) || exercises.length === 0;

const BANDS = { Beginner: [6, 12], Intermediate: [10, 18], Advanced: [12, 22] };
export const bandFor = (experience) => BANDS[experience] || [8, 16];

const CARDIO_NAME = /treadmill|\brun|jog|cycl|\bbike|rowing machine|jump rope|swim|elliptical|stair|\bhiit\b|burpee|sprint|\bwalk/i;

/* ── Numbers worked out from the plan ────────────────────────────────────────── */
export function analyze(days, profile = {}) {
  const sets = Object.fromEntries(GROUPS.map((g) => [g, 0]));
  const trainedOn = Object.fromEntries(GROUPS.map((g) => [g, new Set()]));
  let totalSets = 0;
  let totalExercises = 0;
  let repSum = 0;
  let cardioSets = 0;
  const perDay = [];
  const names = [];

  for (const d of days) {
    if (isRest(d.focus, d.exercises)) {
      perDay.push({ day: d.day, focus: d.focus, rest: true, sets: 0, exercises: 0, minutes: 0 });
      continue;
    }
    let daySets = 0;
    for (const e of d.exercises) {
      daySets += e.sets;
      repSum += e.reps * e.sets;
      names.push(e.name);
      const gs = groupsIn(e.muscles || e.name);
      for (const g of gs) {
        sets[g] += e.sets;
        trainedOn[g].add(d.day);
      }
      if (CARDIO_NAME.test(e.name) || gs.includes("cardio")) cardioSets += e.sets;
    }
    totalSets += daySets;
    totalExercises += d.exercises.length;
    perDay.push({
      day: d.day,
      focus: d.focus,
      rest: false,
      sets: daySets,
      exercises: d.exercises.length,
      minutes: Math.round(daySets * 2.5 + 8), // about 2.5 minutes a set including rest, plus a warm-up
    });
  }

  const trained = perDay.filter((d) => !d.rest);
  let longestRun = 0;
  let run = 0;
  for (const d of perDay) {
    run = d.rest ? 0 : run + 1;
    longestRun = Math.max(longestRun, run);
  }

  return {
    trainingDays: trained.length,
    restDays: perDay.length - trained.length,
    totalSets,
    totalExercises,
    avgReps: totalSets ? Math.round(repSum / totalSets) : 0,
    avgMinutes: trained.length ? Math.round(trained.reduce((s, d) => s + d.minutes, 0) / trained.length) : 0,
    longestRun,
    groups: sets,
    daysPerGroup: Object.fromEntries(GROUPS.map((g) => [g, trainedOn[g].size])),
    cardioSets,
    band: bandFor(profile.experience),
    names,
    perDay,
    targetDays: Number(profile.frequency) || null,
    targetMinutes: Number(profile.duration) || null,
  };
}

/* ── The checks ──────────────────────────────────────────────────────────────── */
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
const list = (arr) => (arr.length <= 1 ? arr.join("") : `${arr.slice(0, -1).join(", ")} and ${arr[arr.length - 1]}`);

const groupScore = (n, [lo, hi]) => (n === 0 ? 0 : n < lo / 2 ? 35 : n < lo ? 65 : n <= hi ? 100 : n <= hi * 1.3 ? 85 : 65);

/* What the person does NOT have. `equipment` may be one answer or several, e.g. "Dumbbells, Pull-up bar".
   Returns a pattern for exercises that need missing kit, or null when nothing can be ruled out. */
const NEEDS = [
  { has: /barbell and rack|barbell/i, need: /barbell|smith/i },
  { has: /dumbbell/i, need: /dumbbell/i },
  { has: /kettlebell|dumbbells and bands/i, need: /kettlebell/i },
  { has: /machines?|cable/i, need: /cable|machine|leg press|pulldown|pec deck|leg curl|leg extension/i },
  { has: /pull-?up bar|bodyweight only|dumbbells and bands/i, need: /pull-?up|chin-?up/i },
];
export const equipmentLimit = (equipment) => {
  const eq = String(equipment || "");
  if (!eq || /full gym/i.test(eq)) return null;
  const missing = NEEDS.filter((n) => !n.has.test(eq)).map((n) => n.need.source);
  return missing.length ? new RegExp(missing.join("|"), "i") : null;
};

const INJURY_LOAD = {
  "Lower back": /deadlift|good morning|barbell row|bent.?over|back extension/i,
  "Upper back": /barbell row|bent.?over|shrug|deadlift|pull-?up|chin-?up/i,
  Shoulder: /overhead|military|upright|dips?\b|bench press|arnold/i,
  Elbow: /curl|skull|dips?\b|pushdown|pull-?up|chin-?up/i,
  Wrist: /push-?up|plank|wheel|front squat|burpee/i,
  "Wrist or elbow": /curl|skull|push-?up|dips?\b|pushdown|plank|wheel/i,
  Neck: /shrug|overhead|military|behind the neck/i,
  Hip: /deep squat|sumo|lunge|leg press|hip thrust|bulgarian|step.?up/i,
  "Ankle or foot": /jump|lunge|calf|skip|burpee|box|step.?up|sprint|run/i,
};

export function evaluate(days, profile = {}) {
  const stats = analyze(days, profile);
  const g = stats.groups;
  const [lo, hi] = stats.band;
  const exp = profile.experience || "";
  const findings = []; // { cat, kind, sev, title, detail, fix, refs, conf }
  const add = (f) => findings.push({ refs: [], conf: "practice", ...f });
  const cat = {};

  /* 1. Consistency ─ WHO, ACSM 2009 */
  {
    let s = 100;
    const td = stats.trainingDays;
    if (td < 2) {
      s = 30;
      add({ cat: "frequency", kind: "issue", sev: "high", conf: "research", refs: ["who2020"], title: "Fewer than two training days",
        detail: `The plan has ${td} training day${td === 1 ? "" : "s"}. The WHO advises muscle-strengthening on 2 or more days a week.`,
        fix: "Add a second strength day so every major muscle group is worked at least twice across the week." });
    } else if (stats.targetDays) {
      const diff = td - stats.targetDays;
      if (diff < 0) {
        s -= Math.min(40, -diff * 15);
        add({ cat: "frequency", kind: "issue", sev: "medium", conf: "profile", title: "Fewer days than you planned for",
          detail: `You asked for ${stats.targetDays} days a week and the plan has ${td}.`,
          fix: `Add ${-diff} more training day${-diff > 1 ? "s" : ""}, or lower your weekly target in your profile.` });
      } else if (diff > 0) {
        s -= Math.min(24, diff * 8);
        add({ cat: "frequency", kind: "issue", sev: "low", conf: "profile", title: "More days than you planned for",
          detail: `You asked for ${stats.targetDays} days a week and the plan has ${td}.`,
          fix: "Merge two light days, or keep the extra day short and easy." });
      } else {
        add({ cat: "frequency", kind: "good", conf: "research", refs: ["who2020"], title: "Right number of training days",
          detail: `${td} training days matches what you asked for, and meets the WHO advice of strength work on 2 or more days.` });
      }
    }
    if (stats.restDays === 0) {
      s -= 25;
      add({ cat: "frequency", kind: "issue", sev: "medium", title: "No rest day",
        detail: "Every day has training. Most programmes keep at least one full rest or light-activity day so you can recover.",
        fix: "Turn one day into a Rest day, or make it a walk or stretching session." });
    } else if (stats.longestRun >= 5) {
      s -= 10;
      add({ cat: "frequency", kind: "issue", sev: "low", title: "Long run of training days",
        detail: `${stats.longestRun} training days in a row before a break.`, fix: "Move a rest day into the middle of the run." });
    } else {
      add({ cat: "frequency", kind: "good", title: "Recovery is built in",
        detail: `${stats.restDays} rest day${stats.restDays > 1 ? "s" : ""}, with no more than ${stats.longestRun} training days in a row.` });
    }
    if (/beginner/i.test(exp) && td >= 5) {
      s -= 10;
      add({ cat: "frequency", kind: "issue", sev: "low", conf: "research", refs: ["acsm2009"], title: "Many days for a beginner",
        detail: `ACSM suggests 2-3 training days a week when starting out. This plan has ${td}.`,
        fix: "Start with 3 days and add more once the sessions feel easy." });
    }
    cat.frequency = { label: "Consistency", weight: 0.2, score: clamp(s),
      note: `${td} training day${td === 1 ? "" : "s"}, ${stats.restDays} rest` };
  }

  /* 2. Volume ─ Schoenfeld 2017, ACSM 2009 */
  {
    const weights = { chest: 1, back: 1, shoulders: 1, legs: 1, arms: 0.5, core: 0.5 };
    let sum = 0;
    let wsum = 0;
    const low = [];
    const high = [];
    for (const [grp, w] of Object.entries(weights)) {
      const band = w === 1 ? [lo, hi] : [Math.round(lo * 0.6), Math.round(hi * 0.8)];
      const n = g[grp];
      sum += groupScore(n, band) * w;
      wsum += w;
      if (n > 0 && n < band[0]) low.push([grp, n, band]);
      if (n > band[1] * 1.3) high.push([grp, n, band]);
    }
    for (const [grp, n, band] of low.filter(([k]) => MAJOR.includes(k))) {
      add({ cat: "volume", kind: "issue", sev: n < band[0] / 2 ? "medium" : "low", conf: "research", refs: ["schoenfeld2017"],
        title: `Low weekly volume for ${grp}`,
        detail: `${n} sets a week. For your level, about ${band[0]}-${band[1]} sets works well; growth rises as weekly sets rise, with the biggest gains at 10 or more.`,
        fix: `Add ${band[0] - n} or more sets for ${grp} across the week.` });
    }
    for (const [grp, n, band] of high) {
      add({ cat: "volume", kind: "issue", sev: "low", title: `Very high volume for ${grp}`,
        detail: `${n} sets a week is well above the ${band[0]}-${band[1]} range. There is little evidence that more helps, and recovery gets harder.`,
        fix: `Trim ${grp} to around ${band[1]} sets and spend the time elsewhere.` });
    }
    if (low.filter(([k]) => MAJOR.includes(k)).length === 0 && high.length === 0 && MAJOR.every((k) => g[k] > 0)) {
      add({ cat: "volume", kind: "good", conf: "research", refs: ["schoenfeld2017"], title: "Weekly volume is in a productive range",
        detail: `Every major muscle group gets about ${lo}-${hi} sets a week, which is where growth is best supported.` });
    }
    cat.volume = { label: "Volume", weight: 0.25, score: clamp(sum / wsum),
      note: `${stats.totalSets} sets a week, target ${lo}-${hi} per major muscle` };
  }

  /* 3. Balance ─ WHO for coverage, coaching practice for ratios */
  {
    let s = 100;
    const missing = MAJOR.filter((k) => g[k] === 0);
    if (missing.length) {
      s -= missing.length * 22;
      add({ cat: "balance", kind: "issue", sev: "high", conf: "research", refs: ["who2020"], title: "Muscle groups left out",
        detail: `Nothing in the week trains ${list(missing)}. The WHO advises strengthening all major muscle groups.`,
        fix: `Add two or three exercises for ${list(missing)}.` });
    } else {
      add({ cat: "balance", kind: "good", conf: "research", refs: ["who2020"], title: "All major muscle groups covered",
        detail: "Chest, back, shoulders and legs are all trained, in line with the WHO advice." });
    }
    if (g.core === 0) s -= 8;
    const push = g.chest + g.shoulders;
    const pull = g.back;
    if (push > 0 && pull > 0 && push > pull * 1.5) {
      s -= 14;
      add({ cat: "balance", kind: "issue", sev: "medium", title: "Pushing outweighs pulling",
        detail: `${push} pressing sets against ${pull} pulling sets. Coaches usually aim for pulling to match or exceed pushing, which helps shoulder balance. This is practice-based, not a firm research finding.`,
        fix: "Add rows or pull-downs until pull sets roughly match push sets." });
    } else if (push > 0 && pull > push * 2.5) {
      s -= 8;
      add({ cat: "balance", kind: "issue", sev: "low", title: "Pulling far outweighs pushing", detail: `${pull} pulling sets against ${push} pressing sets.`, fix: "Add a press or push-up variation." });
    }
    const upper = g.chest + g.back + g.shoulders + g.arms;
    if (g.legs > 0 && upper > 0 && g.legs / (g.legs + upper) < 0.25) {
      s -= 12;
      add({ cat: "balance", kind: "issue", sev: "medium", title: "Lower body gets little work",
        detail: `Legs are ${Math.round((g.legs / (g.legs + upper)) * 100)}% of your weekly sets. The legs are the biggest muscles in the body.`,
        fix: "Add a squat or lunge variation and a hip hinge such as a Romanian deadlift." });
    }
    cat.balance = { label: "Balance", weight: 0.15, score: clamp(s),
      note: missing.length ? `Missing: ${list(missing)}` : `Push ${push} : pull ${pull} sets` };
  }

  /* 4. Suitability ─ equipment, injury, health. APTA for knee pain. */
  {
    let s = 100;
    const limit = equipmentLimit(profile.equipment);
    if (limit) {
      const bad = [...new Set(stats.names.filter((n) => limit.test(n)))];
      if (bad.length) {
        s -= 30;
        add({ cat: "suitability", kind: "issue", sev: "high", conf: "profile", title: "Needs equipment you do not have",
          detail: `You said you train with "${profile.equipment}", but the plan includes ${list(bad.slice(0, 4))}.`,
          fix: `Swap ${list(bad.slice(0, 3))} for versions you can do with the kit you listed, or add that equipment to your profile.` });
      } else {
        add({ cat: "suitability", kind: "good", conf: "profile", title: "Fits your equipment", detail: `Every exercise can be done with: ${profile.equipment}.` });
      }
    }
    const areas = String(profile.injury || "").split(",").map((x) => x.trim()).filter((x) => x && !/^none$/i.test(x));
    const inj = areas.join(", ");
    for (const area of areas) {
      if (/knee/i.test(area)) {
        const hip = stats.names.some((n) => /hip thrust|glute|bridge|clam|abduct|romanian|rdl|step.?up|good morning/i.test(n));
        if (!hip) {
          s -= 15;
          add({ cat: "suitability", kind: "issue", sev: "medium", conf: "research", refs: ["apta"], title: "No hip work with a knee to protect",
            detail: "Guidelines for knee pain favour exercise therapy that includes hip and core strengthening, not only the quads.",
            fix: "Add a Hip Thrust, glute bridge or banded side step. Keep knee pain low while you train, and reduce load or depth if it rises." });
        } else {
          add({ cat: "suitability", kind: "good", conf: "research", refs: ["apta"], title: "Hip work included for your knee",
            detail: "The plan includes hip and glute work, which guidelines for knee pain recommend alongside leg strengthening." });
        }
      } else if (INJURY_LOAD[area]) {
        const hits = [...new Set(stats.names.filter((n) => INJURY_LOAD[area].test(n)))];
        if (hits.length) {
          s -= 5;
          add({ cat: "suitability", kind: "issue", sev: "low", conf: "profile", title: `Check these against your ${area.toLowerCase()}`,
            detail: `${list(hits.slice(0, 4))} can load that area. This is a prompt to check, not a ban.`,
            fix: "Do them lighter first. If anything hurts, swap it for a gentler variation or ask a physio." });
        }
      }
    }
    if (profile.condition && !/^none$/i.test(profile.condition)) {
      add({ cat: "suitability", kind: "issue", sev: "low", conf: "profile", title: `Check with a professional about ${profile.condition}`,
        detail: "A review of a plan cannot account for a medical condition.", fix: "Show this plan to your doctor or physio before you start." });
    }
    cat.suitability = { label: "Suitability", weight: 0.2, score: clamp(s),
      note: [profile.equipment, inj ? `${inj} flagged` : null].filter(Boolean).join(", ") || "No limits recorded" };
  }

  /* 5. Time fit */
  {
    let s = 85;
    if (stats.targetMinutes && stats.avgMinutes) {
      const r = stats.avgMinutes / stats.targetMinutes;
      s = r >= 0.75 && r <= 1.25 ? 100 : r >= 0.5 && r <= 1.5 ? 75 : 50;
      if (r > 1.25) {
        add({ cat: "time", kind: "issue", sev: r > 1.5 ? "medium" : "low", conf: "profile", title: "Sessions run long",
          detail: `About ${stats.avgMinutes} minutes a session against your ${stats.targetMinutes}-minute goal (estimated at about 2.5 minutes a set plus a warm-up).`,
          fix: "Drop a set or an exercise from the longest days." });
      } else if (r < 0.75) {
        add({ cat: "time", kind: "issue", sev: "low", conf: "profile", title: "Sessions are short",
          detail: `About ${stats.avgMinutes} minutes a session against your ${stats.targetMinutes}-minute goal.`, fix: "Add a set to the main lifts, or an accessory exercise." });
      } else {
        add({ cat: "time", kind: "good", conf: "profile", title: "Sessions fit your time",
          detail: `About ${stats.avgMinutes} minutes a session, close to your ${stats.targetMinutes}-minute goal.` });
      }
    }
    /* A day cut to a couple of exercises must never look better than a full one. An average can hide
       that (a long day and a stub day average out), so each training day is checked on its own. */
    const thin = stats.perDay.filter((d) => !d.rest && (d.exercises < 3 || (stats.targetMinutes && d.minutes < stats.targetMinutes * 0.5)));
    if (thin.length) {
      s = Math.min(s - thin.length * 15, 60);
      add({ cat: "time", kind: "issue", sev: "medium", conf: "practice", title: "A training day is too thin",
        detail: `Day ${thin.map((d) => d.day).join(", ")} ${thin.length > 1 ? "have" : "has"} only ${thin.map((d) => `${d.exercises} exercise${d.exercises === 1 ? "" : "s"}`).join(", ")}${stats.targetMinutes ? `, about ${Math.min(...thin.map((d) => d.minutes))} minutes against your ${stats.targetMinutes}-minute goal` : ""}.`,
        fix: "Build the day back up to 4 or more exercises instead of trimming it further, and take any extra volume out of a longer day." });
    }
    cat.time = { label: "Time fit", weight: 0.1, score: clamp(s), note: `About ${stats.avgMinutes} min a session` };
  }

  /* 6. Goal match */
  {
    let s = 100;
    const goal = profile.goal || "";
    if (/fat/i.test(goal)) {
      if (stats.cardioSets === 0) {
        s -= 30;
        add({ cat: "goal", kind: "issue", sev: "medium", conf: "research", refs: ["who2020"], title: "No cardio for a fat-loss goal",
          detail: "The WHO advises 150-300 minutes of moderate aerobic activity a week for health. The plan has no cardio.",
          fix: "Add two 20-30 minute cardio sessions, for example brisk walking, cycling or a rowing machine." });
      } else {
        add({ cat: "goal", kind: "good", conf: "research", refs: ["who2020"], title: "Cardio included for fat loss", detail: "The plan includes cardio alongside strength work, in line with the WHO advice." });
      }
    } else if (/muscle/i.test(goal)) {
      if (stats.avgReps >= 5 && stats.avgReps <= 30) {
        add({ cat: "goal", kind: "good", conf: "research", refs: ["acsm2026"], title: "Rep ranges suit muscle gain",
          detail: `An average of about ${stats.avgReps} reps a set. Muscle gain is similar across light and heavy loads when sets are taken close to failure.` });
      } else {
        s -= 20;
        add({ cat: "goal", kind: "issue", sev: "low", conf: "research", refs: ["acsm2026"], title: "Rep range is unusual for muscle gain",
          detail: `An average of about ${stats.avgReps} reps a set.`, fix: "Work mostly in the 6-15 rep range, finishing each set a few reps short of failure." });
      }
    } else if (/strength/i.test(goal)) {
      if (stats.avgReps > 12) {
        s -= 20;
        add({ cat: "goal", kind: "issue", sev: "low", conf: "research", refs: ["acsm2009"], title: "Rep ranges are high for strength",
          detail: `An average of about ${stats.avgReps} reps a set. ACSM advises heavier loads for strength.`,
          fix: "Do your main lifts for 3-6 reps with longer rests, and keep higher reps for accessories." });
      } else {
        add({ cat: "goal", kind: "good", conf: "research", refs: ["acsm2009"], title: "Rep ranges suit strength", detail: `An average of about ${stats.avgReps} reps a set.` });
      }
    } else if (/maintain/i.test(goal) && stats.trainingDays >= 2) {
      add({ cat: "goal", kind: "good", conf: "research", refs: ["acsm2026"], title: "Enough to maintain", detail: "Regular training on 2 or more days is what matters most for staying fit." });
    }
    cat.goal = { label: "Goal match", weight: 0.1, score: clamp(s), note: goal || "No goal recorded" };
  }

  const wsum = Object.values(cat).reduce((a, c) => a + c.weight, 0);
  const score = clamp(Object.values(cat).reduce((a, c) => a + c.score * c.weight, 0) / wsum);
  const grade = score >= 85 ? "Excellent" : score >= 70 ? "Solid" : score >= 55 ? "Needs work" : "Needs a rebuild";

  const order = { high: 0, medium: 1, low: 2 };
  const issues = findings.filter((f) => f.kind === "issue").sort((a, b) => order[a.sev] - order[b.sev]);
  const good = findings.filter((f) => f.kind === "good");
  const used = [...new Set(findings.flatMap((f) => f.refs))];

  return { stats, score, grade, categories: cat, issues, good, refs: used };
}

/* Final shape sent to the app. The AI narrative is added by the controller. */
export function shapeReview(ev, narrative, source) {
  const strip = ({ title, detail, sev, refs, conf, fix }) => ({ title, detail, severity: sev, refs, confidence: conf, fix });
  const suggestions =
    narrative?.suggestions?.length
      ? narrative.suggestions
      : ev.issues.filter((i) => i.fix).slice(0, 6).map((i) => ({ title: i.title, detail: i.fix }));
  const verdict =
    narrative?.verdict ||
    (ev.score >= 85
      ? "A well-built plan. Only small refinements left."
      : ev.score >= 70
        ? "A solid plan with a few gaps worth fixing."
        : ev.score >= 55
          ? "A workable start, but several things need changing."
          : "This plan needs rebuilding before it will work well.");
  return {
    version: RUBRIC_VERSION,
    score: ev.score,
    grade: ev.grade,
    verdict,
    summary: narrative?.summary || "",
    categories: Object.entries(ev.categories).map(([id, c]) => ({ id, label: c.label, score: c.score, note: c.note, weight: c.weight })),
    good: ev.good.map((g) => ({ title: g.title, detail: g.detail, refs: g.refs, confidence: g.conf })),
    issues: ev.issues.map(strip),
    suggestions,
    refs: ev.refs.map((id) => ({ id, ...REFS[id] })),
    source,
  };
}
