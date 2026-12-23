import { Link } from "react-router-dom";
import { ArrowRight, Calendar, MapPin, Shuffle } from "lucide-react";
import { SHOW_ATHLETE_PHOTOS } from "../lib/site.js";
import { formatWhen, isAcceptingTeams, splitTitle } from "../utils/format.js";
import Logo from "./Logo.jsx";
import ShareButton from "./ShareButton.jsx";

const BUTTON =
  "dh-btn rounded-[10px] !font-bold px-4 min-h-[50px] md:px-6 md:min-h-[56px] md:text-base";

export default function Hero({ tournament: t, shuffleOpen }) {
  const [first, second] = splitTitle(
    t?.name || "Diamond Hitters Volleyball Tournaments",
  );

  return (
    <section className="relative isolate overflow-hidden bg-[#00265D] text-white">
      {SHOW_ATHLETE_PHOTOS && (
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
        className={`dh-page !px-5 sm:!px-6 pb-[26px] md:pt-[38px] md:pb-[52px] ${SHOW_ATHLETE_PHOTOS ? "pt-[164px]" : "pt-10"}`}
      >
        <div className="flex items-center gap-[9px] md:gap-3 text-[11px] leading-4 md:text-[13px] md:leading-5 font-bold uppercase tracking-[0.15em]">
          <Logo size={36} className="w-[27px] h-[27px] md:w-9 md:h-9" />
          {!t
            ? "Community volleyball"
            : t.status === "ONGOING"
              ? "Happening now"
              : "Upcoming tournament"}
        </div>
        <h1 className="dh-heading !font-black mt-2.5 md:mt-4 text-[clamp(34px,12vw,54px)] leading-[1.06] md:text-[clamp(40px,5.4vw,76px)] md:max-w-[min(46vw,640px)] break-words">
          {first}
          <br />
          <span className="text-gold">{second}</span>
        </h1>
        {t && (
          <div className="md:max-w-[min(46vw,640px)] mt-[17px] md:mt-[26px] flex flex-col md:flex-row md:flex-wrap md:items-center gap-1.5 md:gap-x-6 text-[15px] leading-[21px] md:text-[17px] md:leading-6 font-semibold">
            <span className="flex items-center gap-[9px]">
              <Calendar className="w-[18px] h-[18px] md:w-[21px] md:h-[21px] shrink-0 text-gold" />{" "}
              {formatWhen(t)}
            </span>
            <span
              aria-hidden="true"
              className="hidden md:block w-px h-5 bg-white/40"
            />
            <span className="flex items-center gap-[9px]">
              <MapPin className="w-[18px] h-[18px] md:w-[21px] md:h-[21px] shrink-0 text-gold" />{" "}
              {t.venue || "Venue to be announced"}
            </span>
          </div>
        )}
        <div className="mt-[22px] md:mt-[34px] flex flex-col md:flex-row gap-3 md:gap-4">
          {t && !isAcceptingTeams(t) ? (
            <Link
              to={`/brackets?tournament=${t.id}`}
              className={`${BUTTON} bg-gold text-ink hover:bg-yellow-300 md:gap-[22px]`}
            >
              View Live Brackets <ArrowRight size={21} />
            </Link>
          ) : (
            <Link
              to={t ? `/register?tournament=${t.id}` : "/register"}
              className={`${BUTTON} bg-gold text-ink hover:bg-yellow-300 md:gap-[22px]`}
            >
              Register Your Team <ArrowRight size={21} />
            </Link>
          )}
          {t && (
            <ShareButton
              title={t.name}
              text={`${t.name}, ${formatWhen(t)}`}
              path={`/${isAcceptingTeams(t) ? "register" : "brackets"}?tournament=${t.id}`}
              className={`${BUTTON} gap-3 border-[1.5px] border-white/90 bg-white/10 hover:bg-white/20`}
            />
          )}
          {shuffleOpen && (
            <Link
              to="/shuffle"
              className={`${BUTTON} gap-3 border-[1.5px] border-white/90 bg-white/10 hover:bg-white/20`}
            >
              <Shuffle size={21} /> Join Shuffle Game
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
