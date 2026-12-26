import { useState, useEffect, useRef, useContext } from "react";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { Context } from "../context/context";
import { SignInGate, PhotoFrame } from "../components/ui";
import bar from "../assets/photos/bar.webp";
import ProposalCard from "../components/coach/ProposalCard";

const questions = [
  "I only have 15 minutes today",
  "I missed a workout this week",
  "I am travelling with no equipment",
  "Swap my lunch for something else",
  "Am I ready to lift heavier?",
  "Explain my plan review warnings",
];

const AiCoach = () => {
  const [input, setinput] = useState("");
  const [messages, setmessages] = useState([]);
  const [loading, seloading] = useState(false);
  const { id, url, token } = useContext(Context);
  const queryClient = useQueryClient();
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Follow the conversation as it grows, but leave the page alone on the empty screen.
  useEffect(() => {
    if (messages.length || loading) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  useEffect(() => {
    if (!id) return;

    async function getresponse() {
      try {
        const response = await axios.get(`${url}/getresponse/${id}`);
        const formatted = response.data.map((msg) => ({ [msg.sender]: msg.message, proposal: msg.proposal || null }));
        setmessages(formatted);
      } catch (error) {
        console.log(error);
      }
    }

    getresponse();
  }, [id, url]);

  const sendinput = async (text = input) => {
    if (!text.trim() || loading) return;

    const userInput = text;
    setmessages((prev) => [...prev, { you: userInput }]);
    setinput("");

    try {
      seloading(true);
      const result = await axios.post(`${url}/aicoach`, { input: userInput });
      setmessages((prev) => [...prev, { ai: result.data.message, proposal: result.data.proposal || null }]);
    } catch (err) {
      setmessages((prev) => [...prev, { ai: err.response?.data?.message || "The coach could not answer. Try again in a minute.", failed: true }]);
      console.log(err);
    } finally {
      seloading(false);
    }
  };

  /* A card changed state: show it, and refresh the pages that read the plan or the meals. */
  const onProposal = (pid, status, kind) => {
    setmessages((prev) => prev.map((m) => (m.proposal?.id === pid ? { ...m, proposal: { ...m.proposal, status } } : m)));
    if (kind === "diet") queryClient.invalidateQueries({ queryKey: ["diet"] });
    else if (kind === "workout") {
      queryClient.invalidateQueries({ queryKey: ["workouts"] });
      queryClient.invalidateQueries({ queryKey: ["workoutsDone"] });
    }
  };

  if (!token) {
    return (
      <SignInGate
        image={bar}
        title="Ask the coach."
        body="Sign in to chat about your plan, your form or your food. The coach knows what you entered."
      />
    );
  }

  const empty = messages.length === 0;

  // A suggested question is sent straight away, so one tap gets an answer
  const pick = (text) => sendinput(text);

  /* The same six cards in two places: inline on the empty chat (phone, tablet) and in the side panel (desktop). */
  const suggestions = (cols) => (
    <ul className={`grid gap-2 ${cols}`} aria-label="Suggested questions (tap to ask)">
      {questions.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => pick(q)}
            className="on-dark group flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy px-4 py-2.5 text-left text-sm font-semibold leading-snug transition duration-200 hover:-translate-y-0.5 hover:border-gold"
          >
            {q}
            <span aria-hidden="true" className="text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:text-gold">→</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto grid min-h-svh w-full max-w-6xl gap-x-12 px-5 pt-20 outline-none sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-10 xl:gap-x-16"
    >
      {/* Conversation */}
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold text-ink md:h-14 md:w-14" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
            </svg>
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-black uppercase leading-none md:text-5xl">AI coach</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-white/60 md:text-base">
              <span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true" />
              Knows your plan, today&apos;s workout, sets and meals
            </p>
          </div>
        </header>

        {/* The conversation grows with the page, so there is no inner scrollbar. */}
        <section className={`flex flex-1 flex-col py-6 md:py-8 ${empty ? "justify-center" : ""}`} aria-live="polite" aria-label="Conversation">
          {empty ? (
            <div>
              <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8 lg:grid-cols-1">
                <div>
                  <p className="font-display text-[2.5rem] font-black uppercase leading-[0.9] sm:text-5xl md:text-6xl xl:text-7xl">
                    Ask about a lift,
                    <br />
                    <span className="text-gold">a meal, a bad week.</span>
                  </p>
                  <p className="mt-4 max-w-xl text-sm text-white/65 md:text-lg">
                    Ask for a change and the coach shows what would change before anything is saved. Every change can be undone.
                  </p>
                </div>
                <PhotoFrame src={bar} fit="30svh" className="hidden md:block md:justify-self-end lg:hidden" />
              </div>
              <div className="mt-6 lg:hidden">{suggestions("sm:grid-cols-2")}</div>
            </div>
          ) : (
            <div className="w-full space-y-6 md:space-y-7">
              {messages.map((msg, index) => (
                <div key={index} className="space-y-3">
                  {msg.you && (
                    <div className="flex justify-end">
                      <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gold px-4 py-3 text-base font-medium text-ink md:max-w-[75%] md:px-5 md:py-3.5">
                        {msg.you}
                      </p>
                    </div>
                  )}
                  {msg.ai && (
                    <div className="flex items-start gap-3">
                      <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold text-ink md:h-9 md:w-9" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
                        </svg>
                      </span>
                      <p
                        className={`on-dark min-w-0 max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tl-md border px-4 py-3 text-base leading-relaxed text-white/95 md:max-w-[80%] md:px-5 md:py-3.5 ${
                          msg.failed ? "border-orange-400/40 bg-orange-950/30" : "border-white/10 bg-navy"
                        }`}
                      >
                        {msg.ai}
                      </p>
                    </div>
                  )}
                  {msg.proposal && (
                    <div className="sm:pl-11 md:max-w-3xl">
                      <ProposalCard proposal={msg.proposal} url={url} onChange={onProposal} />
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3" role="status">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/20 text-gold" aria-hidden="true">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
                  </span>
                  <p className="text-white/60">Coach is writing…</p>
                </div>
              )}
            </div>
          )}
          <div ref={endRef} className="scroll-mt-32" />
        </section>

        {/* Pinned to the bottom of the screen while the page scrolls. Clears the home bar on phones. */}
        <div className="sticky bottom-0 z-10 -mx-5 border-t border-white/10 bg-page px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 lg:pb-6 lg:pt-4">
          <form
            className="flex gap-2 rounded-2xl border border-white/15 bg-navy p-2 shadow-2xl focus-within:border-gold"
            onSubmit={(e) => {
              e.preventDefault();
              sendinput();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setinput(e.target.value)}
              placeholder="Ask your coach"
              aria-label="Message to your coach"
              autoComplete="off"
              enterKeyHint="send"
              className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base text-white !outline-none placeholder:text-white/45"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-h-11 rounded-xl bg-gold px-5 text-sm font-bold uppercase tracking-wider text-ink transition-transform hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 sm:px-7"
            >
              Send
            </button>
          </form>
        </div>
      </div>

      {/* Side panel, desktop only: the photo and the suggestions stay in view while the chat scrolls */}
      <aside className="hidden lg:block" aria-label="Ideas">
        <div className="sticky top-20 space-y-5 pb-6">
          <PhotoFrame src={bar} fit="26svh" className="w-full" />
          <p className="font-display text-2xl font-black uppercase leading-[0.95]">
            Try asking <span className="text-gold">about your day.</span>
          </p>
          {suggestions("grid-cols-1")}
        </div>
      </aside>
    </main>
  );
};

export default AiCoach;
