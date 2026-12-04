import { Link } from "react-router-dom";
import { Btn } from "../components/ui";
import { ROUTES } from "../lib/routes";

const NotFound = () => (
  <main id="main" tabIndex={-1} className="mx-auto flex min-h-svh w-full max-w-3xl flex-col justify-center px-5 pt-16 outline-none md:px-10">
    <p className="font-display text-[clamp(6rem,22vw,14rem)] font-black leading-[0.8] text-gold">404</p>
    <h1 className="mt-4 font-display text-4xl font-black uppercase md:text-6xl">Page not found</h1>
    <p className="mt-3 text-white/70">The page you are looking for does not exist or has moved.</p>
    <div className="mt-8 flex flex-wrap gap-3">
      <Btn to={ROUTES.today}>Go to Today</Btn>
      <Btn to={ROUTES.home} variant="line">Home</Btn>
    </div>
    <p className="mt-8 text-sm text-white/55">
      Looking for something? Try <Link className="text-gold underline underline-offset-4" to={ROUTES.workouts}>Workouts</Link>,{" "}
      <Link className="text-gold underline underline-offset-4" to={ROUTES.nutrition}>Nutrition</Link> or{" "}
      <Link className="text-gold underline underline-offset-4" to={ROUTES.groups}>Groups</Link>.
    </p>
  </main>
);

export default NotFound;
