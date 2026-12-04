import { lazy, Suspense, useContext } from "react";
import { Context } from "../context/context";
import Hero from "../components/home/Hero";
import Programs, { QuickAccess } from "../components/home/Programs";
import GiveShape from "../components/home/GiveShape";
import ProgressPanel from "../components/home/ProgressPanel";
import Steps from "../components/home/Steps";
import { quick } from "../components/home/content";
import Close from "../components/home/Close";

const Showcase = lazy(() => import("../components/home/Showcase"));

const Home = () => {
  const { token } = useContext(Context);
  const start = token ? "/app/workouts" : "/signup";

  return (
    <main id="main" tabIndex={-1} className="overflow-x-clip text-white outline-none">
      <Hero start={start} />
      <QuickAccess token={token} items={quick} />
      <Programs token={token} />
      <Suspense fallback={null}>
        <Showcase />
      </Suspense>
      <GiveShape start={start} />
      <ProgressPanel token={token} />
      <Steps />
      <Close start={start} token={token} />
    </main>
  );
};

export default Home;
