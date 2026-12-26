import { ROUTES } from "./routes";

const KEY = "fn-oauth";

/* Starts Google sign-in by sending the browser to Google. Google returns to /auth/callback/google.
   A random `state` is kept in this tab and must match on return, which blocks forged callbacks. */
export const startGoogleSignIn = (next) => {
  const state = crypto.randomUUID();
  sessionStorage.setItem(KEY, JSON.stringify({ state, next: next || null }));
  const q = new URLSearchParams({
    client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
    redirect_uri: `${window.location.origin}${ROUTES.googleCallback}`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
};

export const readOAuthState = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export const clearOAuthState = () => sessionStorage.removeItem(KEY);
