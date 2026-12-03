import { useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { Page, PageHero, SignInGate, Btn, Rise } from "../components/ui";
import dumbbell from "../assets/photos/dumbbell.webp";
import { groupPhoto, GROUP_PHOTOS } from "../lib/photos";

const PENDING_KEY = "fn-join-code";

const Groups = () => {
  const { token, url } = useContext(Context);
  const navigate = useNavigate();
  const { code: linkCode } = useParams();

  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState("");

  const auth = { headers: { Authorization: `Bearer ${token}` } };

  /* A shared link /join/CODE is remembered so it survives a sign-in. */
  useEffect(() => {
    if (linkCode) sessionStorage.setItem(PENDING_KEY, linkCode.toUpperCase());
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (pending) setCode(pending);
  }, [linkCode]);

  const { data: groups = null } = useQuery({
    queryKey: ["groups"],
    enabled: !!token,
    staleTime: 0,
    queryFn: async () => {
      try {
        return (await axios.get(`${url}/groups`)).data;
      } catch {
        return [];
      }
    },
  });

  if (!token) {
    return (
      <SignInGate
        image={dumbbell}
        title="Train together."
        body="Sign in to make a group or join one with a code. Everyone sees each other's finished workouts."
      />
    );
  }

  const create = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const r = await axios.post(`${url}/groups`, { name }, auth);
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success("Group created");
      navigate(`/groups/${r.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not create the group");
    } finally {
      setBusy(false);
    }
  };

  const join = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setJoinError("");
    try {
      const r = await axios.post(`${url}/groups/join`, { code }, auth);
      sessionStorage.removeItem(PENDING_KEY);
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success(r.data.already ? "You are already in this group" : "You joined the group");
      navigate(`/groups/${r.data.id}`);
    } catch (err) {
      setJoinError(
        err.response?.status === 404
          ? "No group has that invite code. Check it with the group owner and try again."
          : err.response?.data?.message || "Could not join the group. Try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const card = "rounded-2xl border border-white/10 bg-navy p-6";

  return (
    <>
      <PageHero
        image={dumbbell}
        compact={groups === null || groups.length > 0}
        stats={groups?.length ? [["Groups", groups.length], ["Friends", groups.reduce((n, g) => n + Math.max(0, g.members - 1), 0)]] : undefined}
        title="Train together"
        sub="Make a group, share the code, and see each other's workouts. It is harder to skip a day when your friends can see."
      />
      <Page flush>
        <div className="grid gap-5 md:grid-cols-2">
          <Rise as="form" onSubmit={create} className={card}>
            <h2 className="font-display text-3xl font-extrabold uppercase">Create a group</h2>
            <p className="mt-2 text-sm text-white/65">You get a code to share with friends.</p>
            <label htmlFor="group-name" className="mt-5 block text-sm font-semibold text-white/60">
              Group name
            </label>
            <input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Morning lifters"
              className="fn-field"
            />
            <Btn type="submit" className="mt-6" disabled={busy || name.trim().length < 2}>
              Create group
            </Btn>
          </Rise>

          <Rise as="form" onSubmit={join} delay={0.08} className={card}>
            <h2 className="font-display text-3xl font-extrabold uppercase">Join with a code</h2>
            <p className="mt-2 text-sm text-white/65">
              {linkCode ? "You opened an invite link. Check the code and join." : "Ask the group owner for the 6-character code."}
            </p>
            <label htmlFor="group-code" className="mt-5 block text-sm font-semibold text-white/60">
              Invite code
            </label>
            <input
              id="group-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                setJoinError("");
              }}
              placeholder="K7QX2M"
              autoComplete="off"
              aria-invalid={!!joinError}
              aria-describedby={joinError ? "join-error" : undefined}
              className="fn-field font-display text-3xl font-extrabold uppercase tracking-[0.3em]"
            />
            {joinError && (
              <p id="join-error" role="alert" className="mt-3 text-sm font-semibold text-orange-400">
                {joinError}
              </p>
            )}
            <Btn type="submit" className="mt-6" disabled={busy || code.length !== 6}>
              Join group
            </Btn>
          </Rise>
        </div>

        <h2 className="mb-5 mt-16 font-display text-4xl font-black uppercase">Your groups</h2>
        {groups === null ? (
          <p className="text-white/60" role="status">
            Loading groups
          </p>
        ) : groups.length === 0 ? (
          <div>
            <ul className="grid gap-3 sm:grid-cols-3" aria-hidden="true">
              {GROUP_PHOTOS.map((src, n) => (
                <li key={n} className="overflow-hidden rounded-2xl border border-white/10">
                  <img src={src} alt="" loading="lazy" className="h-44 w-full object-cover sm:h-56" />
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-md text-white/70">You are not in a group yet. Create one above, or join with a code.</p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  to={`/groups/${g.id}`}
                  className="group on-dark block overflow-hidden rounded-2xl border border-white/10 bg-navy transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/60"
                >
                  <span className="relative block h-36 overflow-hidden">
                    <img src={groupPhoto(g.id)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
                    <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy to-transparent" />
                  </span>
                  <span className={`block p-6 pt-4 ${g.muted ? "opacity-70" : ""}`}>
                  <p className="font-display text-3xl font-extrabold uppercase leading-tight">{g.name}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/60">
                    <span>
                      {g.members} {g.members === 1 ? "member" : "members"}
                      {g.role === "owner" ? " · You own this group" : ""}
                    </span>
                    {g.fresh > 0 && (
                      <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink">
                        {g.fresh} new {g.fresh === 1 ? "workout" : "workouts"}
                      </span>
                    )}
                    {g.muted && <span className="rounded-full border border-white/25 px-2 py-0.5 text-xs font-semibold">Muted</span>}
                  </p>
                  <span className="mt-5 inline-block text-xs font-bold uppercase tracking-wider text-gold">Open →</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Page>
    </>
  );
};

export default Groups;
