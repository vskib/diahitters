import { Link } from "react-router-dom";
import { SHOW_ATHLETE_PHOTOS } from "../lib/site.js";
import { formatDate, formatWhen } from "../utils/format.js";
import ShareButton from "./ShareButton.jsx";

const BUTTON = "min-h-[50px] md:px-6 md:min-h-[54px] md:text-base";

/** state comes from homeState(). last is the latest finished tournament, and failed means the list didn't load. */
export default function Hero({ tournament: t, state, last, shuffleOpen, failed }) {
  return (
    <section className="relative isolate overflow-hidden bg-arena text-white md:min-h-[520px] md:flex md:items-center">
      {!SHOW_ATHLETE_PHOTOS ? (
        <picture>
          <source media="(min-width: 768px)" srcSet="/images/arena.webp" />
          <img
            src="/images/arena-phone.webp"
            alt=""
            className="absolute -z-10 inset-x-0 top-0 w-full h-auto md:h-full md:object-cover md:object-[70%_50%]"
          />
        </picture>
      ) : (
        <img
          src="/images/hero.jpg"
          alt=""
          className="absolute -z-10 max-w-none h-auto object-cover left-[-0.9%] top-0 w-[111.1%] md:left-[43.06%] md:top-[-6.6%] md:w-[66.53%] md:min-h-[107%]"
        />
      )}
      <div
        aria-hidden="true"
        className="dh-hero-shade absolute inset-0 -z-10"
      />

      <div
        className={`dh-page pb-[26px] md:pt-[38px] md:pb-[52px] ${SHOW_ATHLETE_PHOTOS ? "pt-[164px]" : "pt-[62vw] sm:pt-[340px]"}`}
      >
        <h1 className="dh-heading text-[clamp(34px,12vw,54px)] leading-[1.06] md:text-[clamp(40px,5.4vw,76px)] md:max-w-[min(50vw,680px)] break-words [text-wrap:balance]">
          {t?.name || "Diamond Hitters Volleyball Tournaments"}
        </h1>
        <div className="md:max-w-[min(46vw,560px)] mt-[17px] md:mt-6 text-[17px] leading-6 md:text-xl md:leading-[30px]">
          {t ? (
            <>
              <p className="font-semibold">{formatWhen(t)}</p>
              <p>{t.venue || "Venue to be announced"}</p>
              {state === "live" && <p>Being played now.</p>}
              {state === "next" && <p>Registration is closed.</p>}
              {state === "open" && t.registration_closes && (
                <p>Register by {formatDate(t.registration_closes)}.</p>
              )}
            </>
          ) : (
            !failed && (
              <p>
                No tournament is open right now. The next one will be posted
                here.
              </p>
            )
          )}
        </div>
        <div className="mt-[22px] md:mt-[34px] flex flex-col md:flex-row flex-wrap gap-3 md:gap-4">
          {state === "open" && (
            <Link
              to={`/register?tournament=${t.id}`}
              className={`dh-btn-gold ${BUTTON}`}
            >
              Register your team
            </Link>
          )}
          {state === "live" && (
            <Link
              to={`/brackets?tournament=${t.id}`}
              className={`dh-btn-gold ${BUTTON}`}
            >
              View live brackets
            </Link>
          )}
          {t && (
            <ShareButton
              title={t.name}
              text={`${t.name}, ${formatWhen(t)}`}
              path={
                state === "open"
                  ? `/register?tournament=${t.id}`
                  : state === "live"
                    ? `/brackets?tournament=${t.id}`
                    : "/"
              }
              className={`dh-btn-ghost ${BUTTON}`}
            />
          )}
          {shuffleOpen && (
            <Link
              to="/shuffle"
              className={`${t ? "dh-btn-ghost" : "dh-btn-gold"} ${BUTTON}`}
            >
              Join the Shuffle Game
            </Link>
          )}
          {!t && !failed && (
            <Link
              to={last ? `/brackets?tournament=${last.id}` : "/demo"}
              className={`dh-btn-ghost ${BUTTON}`}
            >
              {last ? "See the last bracket" : "See a demo tournament"}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
