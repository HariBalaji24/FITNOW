import React, { useState, useContext } from "react";
import axios from "axios";
import { useGoogleLogin } from "@react-oauth/google";
import { useNavigate, Link } from "react-router-dom";
import { Context } from "../context/context";
import deadlift from "../assets/photos/deadlift.webp";
import { Rise } from "../components/ui";
import Logo from "../components/Logo";
import toast from "react-hot-toast";

const Login = () => {
  const { setId, url, setlogged} = useContext(Context);
  const [isSignup, setIsSignup] = useState(true);
  const [user, setuser] = useState({ name: "", email: "", password: "" });
  const navigate = useNavigate();

  const responsegoogle = async (authResult) => {
    try {
      if (authResult.code) {
        const response = await axios.get(
          `${url}/google?code=${authResult.code}`
        );
        const { token, userid, hasProfile } = response.data;
        localStorage.setItem("auth-token", token);
        setId(userid);
        setlogged(true);
        navigate(hasProfile ? "/today" : "/details");
      } else if (authResult.error) {
        toast.error("Google sign-in was cancelled");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Google sign-in failed. Try again.");
      console.error(error);
    }
  };

  const googlelogin = useGoogleLogin({
    onSuccess: responsegoogle,
    onError: responsegoogle,
    flow: "auth-code",
  });

  const handlesubmit = async (e) => {
     e.preventDefault();
    if (!user.email.trim() || !user.password) {
      toast.error("Enter your email and password");
      return;
    }
    if (isSignup && user.password.length < 6) {
      toast.error("Use a password of at least 6 characters");
      return;
    }
   
    const reditecturl = `${url}/${isSignup ? "signin" : "login"}`;
    const payload = {
      email: user.email.trim().toLowerCase(),
      password: user.password,
      ...(isSignup && { name: user.name }),
    };

    try {
      const response = await axios.post(reditecturl, payload, {
        headers: { "Content-Type": "application/json" },
      });
      const data = response.data
      if (data.success && data.token) {
        localStorage.setItem("auth-token",data.token)
        setId(data.userid)
        toast.success(`${data.message}`,{
          position: "top-center",
          duration:1000,
          icon:"✅"
        })
        console.log(data.signin)
        // A new account, or an old one that never finished the questions, goes to the profile form
        setTimeout(() => navigate(data.hasProfile ? "/today" : "/details"), 1000)
      }
      else{
        toast.error(`${data.message}`,{
          position: "top-center",
          duration:1000,
          icon:"❌"
        })
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong. Try again" , {
        position: "top-center",
        duration: 1000,
        style: { fontSize: "16px" },
        icon: "❌",
      });
      console.log(error)
    }
  };
  
  return (
    <main className="grid min-h-screen md:grid-cols-[1.05fr_1fr]">
      <div className="on-dark relative hidden overflow-hidden bg-navy md:block">
        <img src={deadlift} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/" className="inline-block">
            <Logo size="text-4xl" />
          </Link>
          <p className="font-display text-[clamp(3.5rem,6vw,6rem)] font-black uppercase leading-[0.88]">
            Plan it.
            <br />
            <span className="text-gold">Lift it.</span>
          </p>
        </div>
      </div>

      <div className="flex items-center px-5 py-16 md:px-14">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="inline-block">
            <Logo size="text-4xl" />
          </Link>

          <Rise as="h1" className="font-display text-6xl font-black uppercase leading-[0.9]">
            {isSignup ? "Create your account" : "Welcome back"}
          </Rise>

          <form className="mt-10 space-y-6" onSubmit={handlesubmit}>
            {isSignup && (
              <input
                type="text"
                placeholder="Full name"
                aria-label="Full name"
                autoComplete="name"
                value={user.name}
                onChange={(e) => setuser({ ...user, name: e.target.value })}
                className="fn-field"
              />
            )}

            <input
              type="email"
              placeholder="Email"
              aria-label="Email"
              autoComplete="email"
              value={user.email}
              onChange={(e) => setuser({ ...user, email: e.target.value })}
              className="fn-field"
            />

            <input
              type="password"
              placeholder="Password"
              aria-label="Password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={user.password}
              onChange={(e) => setuser({ ...user, password: e.target.value })}
              className="fn-field"
            />

            <button
              type="submit"
              className="w-full bg-gold py-4 rounded-md text-sm font-bold uppercase tracking-wider text-ink transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
            >
              {isSignup ? "Sign up" : "Log in"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-4 text-sm text-white/55">
            <span className="h-px flex-1 bg-white/20" />
            or
            <span className="h-px flex-1 bg-white/20" />
          </div>

          <button
            type="button"
            onClick={googlelogin}
            className="flex w-full items-center justify-center gap-3 rounded-md border border-white/30 py-3.5 font-semibold transition-colors hover:border-gold hover:text-gold"
          >
            <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="" className="w-5" />
            Continue with Google
          </button>

          <p className="mt-8 text-white/75">
            {isSignup ? "Already have an account?" : "New here?"}
            <button
              type="button"
              onClick={() => setIsSignup(!isSignup)}
              className="ml-2 border-b-2 border-gold font-semibold text-white transition-colors hover:text-gold"
            >
              {isSignup ? "Log in" : "Sign up"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
};

export default Login;
