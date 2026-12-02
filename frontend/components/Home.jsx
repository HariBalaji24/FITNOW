import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { Context } from "../context/context";
import Hero from "./home/Hero";
import Programs from "./home/Programs";
import GiveShape from "./home/GiveShape";
import ProgressPanel from "./home/ProgressPanel";
import Steps from "./home/Steps";
import Close from "./home/Close";

const Home = () => {
  const { token } = useContext(Context);
  // Signed-in people land on Today. The marketing page is for visitors.
  if (token) return <Navigate to="/today" replace />;
  const start = "/signin";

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
