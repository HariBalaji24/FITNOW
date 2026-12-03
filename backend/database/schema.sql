-- FitNow schema for Neon (PostgreSQL). Safe to run more than once.

CREATE TABLE IF NOT EXISTS userdetails (
  user_id   SERIAL PRIMARY KEY,
  name      TEXT,
  email     TEXT UNIQUE NOT NULL,
  password  TEXT
);

CREATE TABLE IF NOT EXISTS personalinfo (
  user_id    INTEGER PRIMARY KEY REFERENCES userdetails(user_id) ON DELETE CASCADE,
  firstname  TEXT,
  secondname TEXT,
  age        INTEGER,
  gender     TEXT,
  height     DOUBLE PRECISION,
  weight     DOUBLE PRECISION,
  bmi        DOUBLE PRECISION,
  condition  TEXT,
  location   TEXT,
  frequency  TEXT,
  duration   TEXT,
  goal       TEXT,
  diet       TEXT,
  meal       TEXT,
  allergy    TEXT,
  experience TEXT,
  equipment  TEXT,
  injury     TEXT,
  activity   TEXT,
  targetweight DOUBLE PRECISION
);

-- For databases created before these columns existed
ALTER TABLE personalinfo ADD COLUMN IF NOT EXISTS experience TEXT;
ALTER TABLE personalinfo ADD COLUMN IF NOT EXISTS equipment TEXT;
ALTER TABLE personalinfo ADD COLUMN IF NOT EXISTS injury TEXT;
ALTER TABLE personalinfo ADD COLUMN IF NOT EXISTS activity TEXT;
ALTER TABLE personalinfo ADD COLUMN IF NOT EXISTS targetweight DOUBLE PRECISION;

CREATE TABLE IF NOT EXISTS workouts (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  day       INTEGER NOT NULL,
  focus     TEXT,
  exercises TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workoutdone (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  day          INTEGER NOT NULL,
  exercise     INTEGER NOT NULL,
  exercisename TEXT,
  isdone       BOOLEAN NOT NULL DEFAULT FALSE,
  done_on      DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date),
  createdat    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updatedat    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ticks are per calendar day, so a plan day can be done again next week.
-- For databases created before done_on existed: backfill it from when the tick was saved.
ALTER TABLE workoutdone ADD COLUMN IF NOT EXISTS done_on DATE;
UPDATE workoutdone SET done_on = (updatedat AT TIME ZONE 'Asia/Kolkata')::date WHERE done_on IS NULL;
ALTER TABLE workoutdone ALTER COLUMN done_on SET DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date);
ALTER TABLE workoutdone ALTER COLUMN done_on SET NOT NULL;
ALTER TABLE workoutdone DROP CONSTRAINT IF EXISTS workoutdone_user_id_day_exercise_key;
CREATE UNIQUE INDEX IF NOT EXISTS workoutdone_per_day ON workoutdone (user_id, day, exercise, done_on);

-- One row per user and plan day. Removes duplicates left by plans that were generated twice.
DELETE FROM workouts a USING workouts b WHERE a.user_id = b.user_id AND a.day = b.day AND a.id > b.id;
CREATE UNIQUE INDEX IF NOT EXISTS workouts_user_day ON workouts (user_id, day);

CREATE TABLE IF NOT EXISTS diet (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  dayname       TEXT,
  breakfast     TEXT,
  snack1        TEXT,
  lunch         TEXT,
  snack2        TEXT,
  dinner        TEXT,
  totalcalories TEXT
);

-- One row per user and weekday. Older rows could hold "**Monday**", which broke the day order.
UPDATE diet SET dayname = initcap(btrim(replace(dayname, '*', ''))) WHERE dayname LIKE '%*%' OR dayname <> initcap(btrim(dayname));
DELETE FROM diet a USING diet b WHERE a.user_id = b.user_id AND a.dayname = b.dayname AND a.id > b.id;
CREATE UNIQUE INDEX IF NOT EXISTS diet_user_day ON diet (user_id, dayname);

CREATE TABLE IF NOT EXISTS aicoach (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  sender    TEXT,
  message   TEXT,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Habits: goals, reminders, set logs, body metrics, photos ──

CREATE TABLE IF NOT EXISTS user_prefs (
  user_id          INTEGER PRIMARY KEY REFERENCES userdetails(user_id) ON DELETE CASCADE,
  weekly_goal      INTEGER,
  reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_time    TEXT NOT NULL DEFAULT '18:00',
  email_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
  last_emailed     DATE
);

ALTER TABLE user_prefs ADD COLUMN IF NOT EXISTS reminder_tz TEXT NOT NULL DEFAULT 'Asia/Kolkata';

CREATE TABLE IF NOT EXISTS set_logs (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  exercise  TEXT NOT NULL,
  day       INTEGER,
  set_no    INTEGER NOT NULL,
  reps      INTEGER NOT NULL,
  weight    DOUBLE PRECISION NOT NULL DEFAULT 0,
  logged_on DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date),
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS set_logs_lookup ON set_logs (user_id, exercise, logged_on);

CREATE TABLE IF NOT EXISTS body_metrics (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  logged_on DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date),
  weight    DOUBLE PRECISION,
  waist     DOUBLE PRECISION,
  chest     DOUBLE PRECISION,
  hips      DOUBLE PRECISION,
  UNIQUE (user_id, logged_on)
);

CREATE TABLE IF NOT EXISTS progress_photos (
  id       SERIAL PRIMARY KEY,
  user_id  INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  taken_on DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::date),
  note     TEXT,
  image    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS progress_photos_user ON progress_photos (user_id, taken_on DESC);

-- Groups: people who follow each other workout progress
CREATE TABLE IF NOT EXISTS groups (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  owner_id    INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  invite_code TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id       INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id        INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  role           TEXT NOT NULL DEFAULT 'member',
  share_progress BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS group_members_user_idx ON group_members (user_id);

-- AI review of a workout plan (one per user, replaced each time it is re-run)
CREATE TABLE IF NOT EXISTS plan_reviews (
  user_id    INTEGER PRIMARY KEY REFERENCES userdetails(user_id) ON DELETE CASCADE,
  review     JSONB NOT NULL,
  stats      JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── AI result cache: the validated answer for a given prompt, so an identical request skips the AI call ──
CREATE TABLE IF NOT EXISTS ai_cache (
  cache_key  TEXT PRIMARY KEY,          -- sha256 of kind + prompt (the prompt holds every input)
  kind       TEXT NOT NULL,             -- 'workout' | 'diet'
  result     JSONB NOT NULL,            -- the parsed rows, already validated
  model      TEXT,
  hits       INTEGER NOT NULL DEFAULT 0,
  createdat  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── AI coach actions: a change the coach proposes, which only happens after the person confirms ──
CREATE TABLE IF NOT EXISTS coach_actions (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  payload    JSONB NOT NULL,   -- what will be written
  preview    JSONB NOT NULL,   -- title, summary and before/after lines shown on the card
  before     JSONB NOT NULL,   -- rows as they were, to detect a stale proposal and to undo
  after      JSONB,            -- rows as written, to make sure undo only runs on untouched rows
  status     TEXT NOT NULL DEFAULT 'proposed',  -- proposed | applied | undone | dismissed
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  applied_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS coach_actions_user ON coach_actions (user_id, id DESC);
ALTER TABLE aicoach ADD COLUMN IF NOT EXISTS action_id INTEGER;

-- ── AI coach memory: a short summary of each person, built by code and sent to the AI instead of the raw rows ──
CREATE TABLE IF NOT EXISTS coach_memory (
  user_id    INTEGER PRIMARY KEY REFERENCES userdetails(user_id) ON DELETE CASCADE,
  memory     TEXT NOT NULL,
  version    INTEGER NOT NULL DEFAULT 1,
  stale      BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Meal assistant: a validated food catalogue plus each person's real food constraints ──
CREATE TABLE IF NOT EXISTS food_items (
  id                    SERIAL PRIMARY KEY,
  name                  TEXT NOT NULL UNIQUE,
  category              TEXT NOT NULL,          -- staple | breakfast | curry | veg | dairy | egg | fruit | snack | protein | drink
  serving_name          TEXT NOT NULL,          -- piece | katori | cup | glass | plate | handful | tbsp | slice
  serving_grams         DOUBLE PRECISION NOT NULL,
  calories              DOUBLE PRECISION NOT NULL,   -- per one serving; estimates, not lab values
  protein               DOUBLE PRECISION NOT NULL,
  carbohydrates         DOUBLE PRECISION NOT NULL,
  fat                   DOUBLE PRECISION NOT NULL,
  estimated_min_price   DOUBLE PRECISION NOT NULL,   -- rupees per serving, a range because prices vary
  estimated_max_price   DOUBLE PRECISION NOT NULL,
  requires_cooking      BOOLEAN NOT NULL DEFAULT FALSE,
  required_equipment    TEXT[] NOT NULL DEFAULT '{}', -- any ONE of these is enough; empty means none needed
  requires_refrigeration BOOLEAN NOT NULL DEFAULT FALSE,
  shelf_life_days       INTEGER,
  diet_type             TEXT NOT NULL DEFAULT 'vegetarian',  -- vegan | vegetarian | eggetarian | non_vegetarian
  common_allergens      TEXT[] NOT NULL DEFAULT '{}',
  region                TEXT NOT NULL DEFAULT 'pan_indian',  -- south | north | pan_indian
  hostel_friendly       BOOLEAN NOT NULL DEFAULT FALSE,      -- cheap, little or no cooking: the "survival foods"
  mess_item             BOOLEAN NOT NULL DEFAULT FALSE       -- typically served by a mess or canteen
);

CREATE TABLE IF NOT EXISTS diet_preferences (
  user_id               INTEGER PRIMARY KEY REFERENCES userdetails(user_id) ON DELETE CASCADE,
  meal_source           TEXT NOT NULL DEFAULT 'home',  -- hostel_mess | canteen | home | restaurant | mixed
  daily_budget          DOUBLE PRECISION,
  additional_budget     DOUBLE PRECISION,              -- rupees a day on top of food already included in fees
  use_included_food     BOOLEAN NOT NULL DEFAULT FALSE,-- "use mostly food already included in my hostel fees"
  cooking_access        TEXT[] NOT NULL DEFAULT '{}',  -- none | kettle | induction | microwave | kitchen
  refrigerator_available BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_region      TEXT,
  diet_type             TEXT NOT NULL DEFAULT 'vegetarian',
  allergies             TEXT[] NOT NULL DEFAULT '{}',
  disliked_foods        TEXT[] NOT NULL DEFAULT '{}',
  buyable_foods         INTEGER[] NOT NULL DEFAULT '{}', -- food_items the person says they can regularly buy
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hostel_menu_items (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  day_of_week      TEXT NOT NULL,                  -- monday .. sunday
  meal_type        TEXT NOT NULL,                  -- breakfast | lunch | snack | dinner
  food_item_id     INTEGER NOT NULL REFERENCES food_items(id) ON DELETE CASCADE,
  availability     TEXT NOT NULL DEFAULT 'available', -- available | unavailable ("mess doesn't have this")
  included_in_fees BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (user_id, day_of_week, meal_type, food_item_id)
);
CREATE INDEX IF NOT EXISTS hostel_menu_user ON hostel_menu_items (user_id, day_of_week);

-- What the person is actually going to eat today, one row per meal
CREATE TABLE IF NOT EXISTS diet_meals (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  meal_date   DATE NOT NULL,
  meal_type   TEXT NOT NULL,
  items       JSONB NOT NULL DEFAULT '[]',         -- [{foodId, name, qty, label, kcal, protein, cost:[min,max], source}]
  calories    DOUBLE PRECISION NOT NULL DEFAULT 0,
  protein     DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_min    DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_max    DOUBLE PRECISION NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'pending',     -- pending | eaten | swapped | skipped | other
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, meal_date, meal_type)
);

-- A price the person corrected ("how much does this cost near you?"); it beats the catalogue range
CREATE TABLE IF NOT EXISTS user_food_prices (
  user_id      INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  food_item_id INTEGER NOT NULL REFERENCES food_items(id) ON DELETE CASCADE,
  price        DOUBLE PRECISION NOT NULL,          -- rupees per serving
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, food_item_id)
);

-- "I ate something else"
CREATE TABLE IF NOT EXISTS meal_logs (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  meal_id     INTEGER REFERENCES diet_meals(id) ON DELETE SET NULL,
  description TEXT,
  items       JSONB NOT NULL DEFAULT '[]',
  calories    DOUBLE PRECISION,
  protein     DOUBLE PRECISION,
  cost        DOUBLE PRECISION,
  logged_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS meal_logs_user ON meal_logs (user_id, logged_at DESC);

-- ── Today page: a change that applies to ONE date only (10 minutes, sore, at home...). The weekly plan is never edited. ──
CREATE TABLE IF NOT EXISTS today_adjust (
  user_id    INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  on_date    DATE NOT NULL,
  kind       TEXT NOT NULL,        -- short | sore | home | equipment | recovery
  label      TEXT NOT NULL,
  focus      TEXT NOT NULL,
  exercises  TEXT NOT NULL,        -- same text format as workouts.exercises
  minutes    INTEGER,
  summary    TEXT,
  changes    JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, on_date)
);

-- ── Groups, part 2: mute, challenges, reactions, shared workouts, group plans, weekly recap ──
ALTER TABLE group_members ADD COLUMN IF NOT EXISTS muted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE group_members ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS group_challenges (
  id          SERIAL PRIMARY KEY,
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  created_by  INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  mode        TEXT NOT NULL,            -- total: all training days add up | each: everyone reaches it
  target      INTEGER NOT NULL,
  starts_on   DATE NOT NULL,
  ends_on     DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',   -- active | won | ended
  finished_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS group_challenges_group ON group_challenges (group_id, created_at DESC);

-- Bonus XP, written once when a challenge is won. getStreak adds these to a person's XP.
CREATE TABLE IF NOT EXISTS challenge_awards (
  challenge_id INTEGER NOT NULL REFERENCES group_challenges(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  xp           INTEGER NOT NULL,
  awarded_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (challenge_id, user_id)
);
CREATE INDEX IF NOT EXISTS challenge_awards_user ON challenge_awards (user_id);

-- A reaction goes on one person's training day, not on a single tick.
CREATE TABLE IF NOT EXISTS group_reactions (
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  target_user INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  on_date     DATE NOT NULL,
  user_id     INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  emoji       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, target_user, on_date, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS group_shared (
  id         SERIAL PRIMARY KEY,
  group_id   INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  focus      TEXT NOT NULL,
  exercises  TEXT NOT NULL,             -- same text format as workouts.exercises
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS group_shared_group ON group_shared (group_id, created_at DESC);

-- One shared weekly programme per group, set by the owner.
CREATE TABLE IF NOT EXISTS group_plans (
  group_id INTEGER PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  title    TEXT NOT NULL,
  days     JSONB NOT NULL,              -- [{ day, focus, exercises }] x 7
  set_by   INTEGER REFERENCES userdetails(user_id) ON DELETE SET NULL,
  set_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Following a group plan copies it into the person's own plan. This keeps what was there, so it can be restored.
CREATE TABLE IF NOT EXISTS group_plan_follows (
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES userdetails(user_id) ON DELETE CASCADE,
  previous    JSONB NOT NULL,
  followed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_summaries (
  group_id   INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  body       TEXT NOT NULL,
  suggestion JSONB,
  source     TEXT NOT NULL,             -- ai | facts
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, week_start)
);
