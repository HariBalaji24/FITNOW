import { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Context } from "../context/context";
import { ROUTES, safeNext } from "../lib/routes";
import { readOAuthState, clearOAuthState } from "../lib/googleAuth";

/* Google sends people back here with ?code=...&state=... (or ?error=...).
   We check the state, trade the code for a session, then send them on. */
const AuthCallback = () => {
  const { setId, url, setlogged } = useContext(Context);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // React StrictMode runs effects twice; a code can only be used once
    ran.current = true;

    const code = params.get("code");
    const state = params.get("state");
    const saved = readOAuthState();
    clearOAuthState();

    if (params.get("error")) {
      setError(params.get("error") === "access_denied" ? "Google sign-in was cancelled." : "Google could not sign you in.");
      return;
    }
    if (!code || !state || !saved || saved.state !== state) {
      setError("This sign-in link is invalid or has expired. Please start again.");
      return;
    }

    axios
      .get(`${url}/google`, { params: { code, redirect_uri: `${window.location.origin}${ROUTES.googleCallback}` } })
      .then(({ data }) => {
        localStorage.setItem("auth-token", data.token);
        setId(data.userid);
        setlogged(true);
        navigate(data.hasProfile ? safeNext(saved.next) : ROUTES.onboardingProfile, { replace: true });
      })
      .catch((err) => {
        const msg = err.response?.data?.message || "Google sign-in failed. Try again.";
        toast.error(msg);
        setError(msg);
      });
    // runs once on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main id="main" className="flex min-h-svh items-center justify-center px-5">
      {error ? (
        <div className="max-w-sm text-center" role="alert">
          <h1 className="font-display text-4xl font-black uppercase">Sign-in failed</h1>
          <p className="mt-3 text-white/70">{error}</p>
          <Link to={ROUTES.login} className="mt-6 inline-block rounded-md bg-gold px-6 py-3 text-sm font-bold uppercase tracking-wider text-ink">
            Back to log in
          </Link>
        </div>
      ) : (
        <div role="status" className="text-center">
          <div className="mx-auto h-1.5 w-48 overflow-hidden bg-white/15">
            <div className="fn-sweep h-full w-2/5 bg-gold" />
          </div>
          <p className="mt-4 font-semibold text-white/70">Signing you in with Google…</p>
        </div>
      )}
    </main>
  );
};

export default AuthCallback;
