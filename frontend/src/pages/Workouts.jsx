import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Context } from "../context/context";
import { Page, PageHero, PageSkeleton, SignInGate, Generating, Btn, EASE } from "../components/ui";
import PlanNotice from "../components/PlanNotice";
import { isRestDay, parseExercises, uniqueMuscles } from "../lib/plan";
import { WorkoutsSample } from "../components/SamplePreview";
import workout from "../assets/photos/workout.webp";
import { trainingPhoto } from "../lib/photos";

const Workouts = () => {
  const { id, token, url, detailsStatus, workoutStatus, generateWorkout } = useContext(Context);
  const reduce = useReducedMotion();

  // Cached: revisiting shows the last plan at once and re-checks in the background.
  const { data: workouts, isFetched: fetched, isError: loadError, refetch } = useQuery({
    queryKey: ["workouts", id],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => (await axios.get(`${url}/getworkouts/${id}`)).data,
  });


  if (!token) {
    return (
      <SignInGate
        image={workout}
        title="Your week, planned."
        body="Sign in and answer four short pages. Seven days of training are built from your answers."
        preview={<WorkoutsSample />}
      />
    );
  }

  const ready = Array.isArray(workouts) && workouts.length > 0 && workoutStatus !== "generating";

  const loadingPlan = !loadError && !workouts && workoutStatus !== "generating" && workoutStatus !== "failed" && (!fetched || detailsStatus === "loading");

  return (
    <>
      <PageHero
        image={workout}
        compact={ready || loadingPlan}
        stats={ready ? [["Days", workouts.length], ["Training", workouts.filter((w) => !isRestDay(w)).length], ["Rest", workouts.filter(isRestDay).length]] : undefined}
        title="This week"
        sub="Seven days, already planned. All you have to do is show up."
      >
        {ready && (
          <>
            <Btn to="/app/workouts/review">Review my plan with AI</Btn>
            <Btn to="/app/workouts/builder" variant="line">
              Edit or build my own
            </Btn>
          </>
        )}
      </PageHero>
      <Page flush>

      {/* Only one of these shows, and the loading bar only while a plan is really being built */}
      {!ready && workoutStatus === "generating" && (
        <Generating
          title="Building your plan"
          body="Your workouts are being generated from your answers. This page fills in when they are ready."
        />
      )}

      {!ready && workoutStatus === "failed" && (
        <PlanNotice
          title="That did not work"
          body="The AI could not build your week this time. This is usually a busy moment and trying again fixes it."
          actions={[
            { label: "Try again", onClick: generateWorkout },
            { label: "Build my own", to: "/app/workouts/builder", variant: "line" },
          ]}
        />
      )}

      {loadError && (
        <PlanNotice
          title="Could not load your plan"
          body="Check your connection and try again."
          actions={[{ label: "Try again", onClick: () => refetch() }]}
        />
      )}

      {!loadError && !ready && workoutStatus !== "generating" && workoutStatus !== "failed" && (!fetched || detailsStatus === "loading") && (
        <PageSkeleton label="Loading your plan" rows={6} title={false} />
      )}

      {!loadError && !ready && workoutStatus !== "generating" && workoutStatus !== "failed" && fetched && detailsStatus === "missing" && (
        <PlanNotice
          title="Finish your profile first"
          body="Your week is built from your answers: your body, your training and your goal. It takes about two minutes."
          actions={[{ label: "Complete profile", to: "/onboarding/profile" }]}
        />
      )}

      {!loadError && !ready && workoutStatus !== "generating" && workoutStatus !== "failed" && fetched && detailsStatus === "ready" && (
        <PlanNotice
          title="You have no plan yet"
          body="Press the button and AI writes your week from your answers. Or build it yourself and get it reviewed."
          actions={[
            { label: "Generate my workout plan", onClick: generateWorkout },
            { label: "Build my own", to: "/app/workouts/builder", variant: "line" },
          ]}
        />
      )}

      {ready && (
        <section aria-labelledby="week-h">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 id="week-h" className="font-display text-4xl font-black uppercase leading-none">
              Pick a day
            </h2>
            <p className="hidden text-sm text-white/55 sm:block">Open a day to log sets, tick exercises or customize it.</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workouts.map((work, index) => {
              const rest = isRestDay(work);
              const list = rest ? [] : parseExercises(work.exercises);
              const kcal = list.reduce((n, e) => n + (e.kcal || 0), 0);
              const sets = list.reduce((n, e) => n + (e.sets || 0), 0);
              const muscles = uniqueMuscles(list, 3);
              return (
                <motion.li
                  key={work.day}
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: EASE, delay: index * 0.05 }}
                >
                  <Link
                    to={`/app/workouts/${work.day}`}
                    className={`group on-dark relative flex h-full min-h-56 flex-col overflow-hidden rounded-2xl border transition duration-300 hover:-translate-y-1 ${
                      rest ? "border-dashed border-white/15 bg-navy/50 hover:border-white/40" : "border-white/10 bg-navy hover:border-gold"
                    }`}
                  >
                    {!rest && (
                      <span className="relative block h-36 shrink-0 overflow-hidden">
                        <img
                          src={trainingPhoto(work.focus, index)}
                          alt=""
                          width={640}
                          height={144}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy via-navy/30 to-transparent" />
                        <span className="absolute left-5 top-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                          Day {String(work.day).padStart(2, "0")}
                        </span>
                      </span>
                    )}

                    <span className="relative flex flex-1 flex-col p-6">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-2 -top-6 font-display text-[9rem] font-black leading-none text-white/[0.04] transition-colors duration-300 group-hover:text-gold/15"
                    >
                      {work.day}
                    </span>

                    {rest && (
                      <span className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-white/55">
                        <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                        Day {String(work.day).padStart(2, "0")}
                      </span>
                    )}

                    <span className={`relative block ${rest ? "mt-3" : ""} font-display text-4xl font-black uppercase leading-[0.95]`}>{work.focus}</span>

                    {rest ? (
                      <span className="relative mt-3 text-sm text-white/60">Recovery day. Sleep well and eat properly.</span>
                    ) : (
                      <>
                        <span className="relative mt-4 flex flex-wrap gap-1.5">
                          {muscles.map((m) => (
                            <span key={m} className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs font-semibold text-white/75">
                              {m}
                            </span>
                          ))}
                        </span>
                      </>
                    )}

                    <span className="relative mt-auto flex items-end justify-between gap-3 pt-6">
                      {rest ? (
                        <span className="text-sm font-semibold text-white/50">No exercises</span>
                      ) : (
                        <span className="flex gap-5">
                          <span>
                            <span className="block font-display text-3xl font-extrabold leading-none text-gold">{list.length}</span>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">exercises</span>
                          </span>
                          <span>
                            <span className="block font-display text-3xl font-extrabold leading-none">{sets}</span>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">sets</span>
                          </span>
                          {kcal > 0 && (
                            <span>
                              <span className="block font-display text-3xl font-extrabold leading-none">{kcal}</span>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">kcal</span>
                            </span>
                          )}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-2xl text-white/40 transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-300 group-hover:translate-x-1 group-hover:text-gold">
                        →
                      </span>
                    </span>
                    </span>
                  </Link>
                </motion.li>
              );
            })}
          </ol>
        </section>
      )}
      </Page>
    </>
  );
};

export default Workouts;
