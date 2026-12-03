import { useCallback, useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate, Btn } from "../components/ui";
import Scorecard from "../components/review/Scorecard";
import Findings from "../components/review/Findings";
import WeekStats from "../components/review/WeekStats";
import Sources from "../components/review/Sources";
import shape from "../assets/photos/shape.webp";

const REVIEW_VERSION = 3;

const Review = () => {
  const { token, url } = useContext(Context);
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | working | ready | noplan | error
  const started = useRef(false);

  const run = useCallback(async () => {
    setState("working");
    try {
      const r = await axios.post(`${url}/plan/review`, {}, { headers: { Authorization: `Bearer ${token}` }, timeout: 240000 });
      setData(r.data);
      setState("ready");
    } catch (err) {
      setState(err.response?.status === 404 ? "noplan" : "error");
    }
  }, [token, url]);

  /* Show the saved review if it is current, otherwise make a new one. */
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    axios
      .get(`${url}/plan/review`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        if (r.data.review && r.data.review.version === REVIEW_VERSION) {
          setData(r.data);
          setState("ready");
        } else run();
      })
      .catch(() => setState("error"));
  }, [token, url, run]);

  if (!token) return <SignInGate image={shape} title="Plan review." body="Sign in to have your workout plan reviewed." />;

  if (state === "loading" || state === "working") {
    return (
      <>
        <PageHero image={shape} position="50% 30%" title="Reviewing your plan" sub="Checking your week against training guidelines, then our AI coach writes your advice." />
        <Page flush>
          <div className="max-w-md" role="status">
            <p className="text-white/70">This can take up to a minute.</p>
            <div className="mt-6 h-1.5 w-full overflow-hidden bg-white/15">
              <div className="fn-sweep h-full w-2/5 bg-gold" />
            </div>
          </div>
        </Page>
      </>
    );
  }

  if (state === "noplan") {
    return (
      <Page>
        <h1 className="font-display text-5xl font-black uppercase">No plan to review</h1>
        <p className="mt-3 max-w-md text-white/70">Make a workout plan first, then come back for the review.</p>
        <div className="mt-6">
          <Btn to="/workouts/build">Build my plan</Btn>
        </div>
      </Page>
    );
  }

  if (state === "error" || !data) {
    return (
      <Page>
        <h1 className="font-display text-5xl font-black uppercase">Review failed</h1>
        <p className="mt-3 max-w-md text-white/70">We could not finish the review. Your plan is saved. Try again in a moment.</p>
        <div className="mt-6 flex gap-3">
          <Btn onClick={run}>Try again</Btn>
          <Btn to="/workouts" variant="line">
            View workouts
          </Btn>
        </div>
      </Page>
    );
  }

  const { review, stats } = data;
  const order = Object.fromEntries((review.refs || []).map((r, i) => [r.id, i + 1]));
  const card = "w-full min-w-0 break-words rounded-2xl border border-white/10 bg-navy p-6";

  return (
    <>
      <PageHero image={shape} position="50% 30%" title="Your plan review" sub={review.verdict} />
      <Page flush>
        <Scorecard review={review} card={card} onRerun={run} />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Findings review={review} order={order} card={card} />
          <WeekStats stats={stats} card={card} />
        </div>

        <Sources review={review} />
      </Page>
    </>
  );
};

export default Review;
