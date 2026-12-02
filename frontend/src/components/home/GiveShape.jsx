import { Reveal, ParallaxImage, Cta, Icon } from "./parts";
import { shape } from "./content";

const GiveShape = ({ start }) => (
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-24 md:grid-cols-2 md:gap-16 md:px-10 md:pb-32">
        <Reveal>
          <ParallaxImage src={shape} position="50% 30%" className="relative aspect-[4/5] rounded-2xl" range={9} />
        </Reveal>
        <Reveal delay={0.1}>
          <h2 className="font-display text-[clamp(3rem,7vw,5.5rem)] font-black uppercase leading-[0.9]">
            Give shape
            <br />
            to <span className="text-gold">your body</span>
          </h2>
          <p className="mt-6 max-w-md text-lg text-white/75">
            Strength, confidence and good habits come from showing up. FitNow takes the planning off your plate, so
            all that is left is the work.
          </p>
          <ul className="mt-6 space-y-3 text-white/85">
            {[
              "Your health condition shapes the plan.",
              "Home or gym, with the kit you actually have.",
              "Meals that match your diet and allergies.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 text-gold">
                  <Icon name="bolt" />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-9">
            <Cta to={start}>Build my plan →</Cta>
          </div>
        </Reveal>
      </section>
);

export default GiveShape;
