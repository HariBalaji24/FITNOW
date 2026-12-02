import { useContext } from "react";
import { Context } from "../context/context";
import Hero from "../components/home/Hero";
import Programs from "../components/home/Programs";
import GiveShape from "../components/home/GiveShape";
import ProgressPanel from "../components/home/ProgressPanel";
import Steps from "../components/home/Steps";
import Close from "../components/home/Close";

const Home = () => {
  const { token } = useContext(Context);
  const start = token ? "/workouts" : "/signin";

  return (
    <main id="main" tabIndex={-1} className="overflow-x-clip bg-page text-white outline-none">
      <Hero start={start} />
      <Programs token={token} />
      <GiveShape start={start} />
      <ProgressPanel token={token} />
      <Steps />
      <Close start={start} token={token} />
    </main>
  );
};

export default Home;
