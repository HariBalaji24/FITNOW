import { useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { ROUTES } from "../lib/routes";
import { Page, PageHero, SignInGate, Btn, Rise, PanelSkeleton } from "../components/ui";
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
      navigate(ROUTES.group(r.data.id));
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
      navigate(ROUTES.group(r.data.id));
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

  const card = "rounded-2xl border border-white/10 bg-navy p-5";
  const h = "font-display text-2xl font-extrabold uppercase leading-none";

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
        <div className="grid gap-4 md:grid-cols-2">
          <Rise as="form" onSubmit={create} className={card}>
            <h2 className={h}>Create a group</h2>
            <p className="mt-1.5 text-xs text-white/60">You get a code to share with friends.</p>
            <label htmlFor="group-name" className="sr-only">Group name</label>
            <div className="mt-4 flex gap-2">
              <input
                id="group-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="Morning lifters…"
                name="group-name"
                autoComplete="off"
                className="fn-field !mt-0 min-w-0 flex-1"
              />
              <Btn type="submit" disabled={busy || name.trim().length < 2}>
                Create
              </Btn>
            </div>
          </Rise>

          <Rise as="form" onSubmit={join} delay={0.08} className={card}>
            <h2 className={h}>Join with a code</h2>
            <p className="mt-1.5 text-xs text-white/60">
              {linkCode ? "You opened an invite link. Check the code and join." : "Ask the group owner for the 6-character code."}
            </p>
            <label htmlFor="group-code" className="sr-only">Invite code</label>
            <div className="mt-4 flex gap-2">
              <input
                id="group-code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                  setJoinError("");
                }}
                placeholder="K7QX2M…"
                name="invite-code"
                spellCheck={false}
                autoCapitalize="characters"
                autoComplete="off"
                aria-invalid={!!joinError}
                aria-describedby={joinError ? "join-error" : undefined}
                className="fn-field !mt-0 min-w-0 flex-1 font-display text-xl font-extrabold uppercase tracking-[0.25em]"
              />
              <Btn type="submit" disabled={busy || code.length !== 6}>
                Join
              </Btn>
            </div>
            {joinError && (
              <p id="join-error" role="alert" className="mt-2 text-xs font-semibold text-orange-400">
                {joinError}
              </p>
            )}
          </Rise>
        </div>

        <div className="mb-3 mt-8 flex items-baseline justify-between">
          <h2 className="font-display text-3xl font-black uppercase">Your groups</h2>
          {groups?.length > 0 && <span className="text-xs font-semibold uppercase tracking-wider text-white/50">{groups.length} total</span>}
        </div>
        {groups === null ? (
          <PanelSkeleton label="Loading groups" rows={2} />
        ) : groups.length === 0 ? (
          <div>
            <ul className="grid grid-cols-3 gap-2" aria-hidden="true">
              {GROUP_PHOTOS.map((src, n) => (
                <li key={n} className="overflow-hidden rounded-xl border border-white/10">
                  <img src={src} alt="" width={426} height={284} loading="lazy" className="h-28 w-full object-cover sm:h-36" />
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-white/70">No groups yet. Create one above or join with a code.</p>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {groups.map((g) => (
              <li key={g.id}>
                
                <Link
                  to={ROUTES.group(g.id)}
                  className={`group on-dark flex items-center gap-4 rounded-2xl border border-white/10 bg-navy p-2.5 pr-4 transition-[transform,border-color,background-color,color,box-shadow,opacity] duration-300 hover:-translate-y-0.5 hover:border-gold/60 ${g.muted ? "opacity-70" : ""}`}
                >
                  <img src={groupPhoto(g.id)} alt="" width={96} height={96} loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-24 sm:w-24" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-2xl font-extrabold uppercase leading-tight">{g.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60">
                      <span>
                        {g.members} {g.members === 1 ? "member" : "members"}
                        {g.role === "owner" ? " · Owner" : ""}
                      </span>
                      {g.fresh > 0 && (
                        <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">
                          {g.fresh} new
                        </span>
                      )}
                      {g.muted && <span className="rounded-full border border-white/25 px-2 py-0.5 text-[11px] font-semibold">Muted</span>}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-xl text-gold transition-transform group-hover:translate-x-1">→</span>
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
