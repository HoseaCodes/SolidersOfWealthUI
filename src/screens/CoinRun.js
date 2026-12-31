import { useCallback, useEffect, useRef, useState } from "react";
import {
  FaArrowDown, FaArrowUp, FaBolt, FaBrain, FaBullhorn, FaBullseye, FaChartBar, FaChartLine, FaClock,
  FaCoins, FaCreditCard, FaDoorOpen, FaExclamationTriangle, FaFileInvoiceDollar, FaHeart, FaMedal,
  FaPalette, FaPlay, FaRunning, FaShareAlt, FaShieldAlt, FaTimes, FaVoteYea, FaWater,
} from "react-icons/fa";
import { db } from "../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import "./CoinRun.css";

// ─── DATA ──────────────────────────────────────────────────────────────────
const GAMES = [
  {
    id: "battlefield",
    name: "The Economic Battlefield",
    src: "/sow-demo/index.html?autostart",
    poster: "/images/battlefield-gameplay.webp",
    meta: ["3D strategy", "205 MB download"],
    desc: "Command capital, control territory and shape the balance of power across nine financial districts.",
  },
  {
    id: "coin-run",
    name: "Coin Run",
    src: "/game/index.html",
    poster: "/images/coin-run-gameplay.webp",
    meta: ["Endless runner", "3-minute runs", "Keyboard"],
    desc: "Collect assets, dodge debt and navigate market crashes. Your survival is measured in net worth.",
    fixedSize: true, // Its canvas is always 960×540, so the player scales the frame instead.
  },
];

const TICKER_ITEMS = [
  { sym: "CASH", val: "+$2,450", up: true },
  { sym: "DEBT", val: "-$800", up: false },
  { sym: "ASSETS", val: "+$12,000", up: true },
  { sym: "NET WORTH", val: "+$13,650", up: true },
  { sym: "INFLATION", val: "WAVE INCOMING", up: false },
  { sym: "MARKET", val: "BOOM ACTIVE", up: true },
  { sym: "PIONEER SEASON", val: "LIVE", up: true },
];

const NAV_LINKS = [
  { href: "#play-demo", label: "Games" },
  { href: "#gameplay", label: "Gameplay" },
  { href: "#leaderboard", label: "Leaderboard" },
  { href: "#community", label: "Community" },
];

const LOOP_STEPS = [
  { Icon: FaRunning, label: "Run", sub: "Run fast" },
  { Icon: FaCoins, label: "Collect", sub: "Cash & assets" },
  { Icon: FaBolt, label: "Market Event", sub: "Choose your gate" },
  { Icon: FaChartBar, label: "Score", sub: "Net worth tallied" },
  { Icon: FaShareAlt, label: "Share", sub: "Join the War Room" },
];

const MECHANICS = [
  { Icon: FaCoins, name: "Cash Coin", tone: "gold", desc: "Your most common pickup. Builds the liquid portion of your net worth. Stack them fast.", formula: "NET WORTH += CASH" },
  { Icon: FaChartLine, name: "Asset Block", tone: "blue", desc: "Blue collectibles representing real holdings — land, equity, yield-bearing instruments.", formula: "NET WORTH += ASSETS" },
  { Icon: FaCreditCard, name: "Debt Token", tone: "red", desc: "Red pickups that drag your net worth down. Avoid or face the compound consequences.", formula: "NET WORTH -= DEBT" },
  { Icon: FaFileInvoiceDollar, name: "Bill Obstacle", tone: "red", desc: "Unexpected expenses hit your health directly. You have 3 lives — don't waste them on bills.", formula: "HP -= 1" },
  { Icon: FaWater, name: "Inflation Wave", tone: "orange", desc: "The economy speeds up. Pickups spawn faster, but so do obstacles. Adapt or fall behind.", formula: "SPEED += MODIFIER" },
  { Icon: FaDoorOpen, name: "Market Gate", tone: "purple", desc: "Choose BOOM for high risk / high reward. Choose CRASH for defensive play. Both paths matter.", formula: "→ BOOM / CRASH" },
];

const EVENTS = [
  {
    label: "Bull Run Activated", title: "Boom", tone: "green",
    effects: [
      { Icon: FaArrowUp, text: "Increased reward spawn rate — assets and cash flood the lane" },
      { Icon: FaExclamationTriangle, text: "Elevated obstacle frequency — the market punishes the careless" },
      { Icon: FaBolt, text: "High ceiling, high variance — for the aggressive wealth builder" },
      { Icon: FaBullseye, text: "Best path for leaderboard runs when executing cleanly" },
    ],
  },
  {
    label: "Bear Market Incoming", title: "Crash", tone: "red",
    effects: [
      { Icon: FaArrowDown, text: "Reduced reward spawn rate — the market contracts sharply" },
      { Icon: FaShieldAlt, text: "Fewer obstacles — room to breathe and survive longer" },
      { Icon: FaClock, text: "Preservation play — protect health, outlast the downturn" },
      { Icon: FaBrain, text: "Strategic choice when health is low or speed is too high" },
    ],
  },
];

const LEADERBOARD = [
  { rank: 1, name: "WealthWarrior", badge: "Market Titan", event: "BOOM", score: "$148,220" },
  { rank: 2, name: "CashCommander", event: "BOOM", score: "$131,750" },
  { rank: 3, name: "AssetAlpha", event: "CRASH", score: "$112,400" },
  { rank: 4, name: "MarketSurvivor", event: "BOOM", score: "$98,100" },
  { rank: 5, name: "NetWorthNova", event: "CRASH", score: "$84,650" },
];

const VOTE_OPTIONS = [
  { title: "Liquidity Freeze", share: 62, desc: "All players lose 10% cash flow for 1 round. Hoarded cash becomes a liability." },
  { title: "Asset Seizure", share: 38, desc: "Debt doubles in effect for 10 seconds. High-asset players feel the pinch hardest." },
];

const FOUNDER_PERKS = [
  { Icon: FaMedal, text: "Founder badge in-game" },
  { Icon: FaVoteYea, text: "Vote on future content" },
  { Icon: FaBullhorn, text: "Weekly top 50 featured" },
  { Icon: FaPalette, text: "Submit market events" },
];

const FOOTER_LINKS = [
  { title: "Play", items: [{ label: "Play Now", href: "#play-demo" }, { label: "Leaderboard", href: "#leaderboard" }, { label: "Market Events", href: "#events" }] },
  { title: "Community", items: [{ label: "Join the War Room", href: "#play" }, { label: "Vote on Features", href: "#community" }] },
  { title: "Studio", items: [{ label: "Asperia Games", href: "https://asperiagames.com/" }, { label: "Ambitious Concepts LLC", href: "https://ambitiousconcept.com/" }] },
];

const EVENT_TONES = { BOOM: "green", CRASH: "red", STABLE: "gold" };
const isEmail = (value) => /^\S+@\S+\.\S+$/.test(value.trim());

// ─── HOOKS ─────────────────────────────────────────────────────────────────
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

function useScrollReveal() {
  useEffect(() => {
    const obs = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("visible");
      obs.unobserve(e.target);
    }), { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".sow-reveal").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
}

function useExampleRun() {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [run, setRun] = useState({ cash: 18200, assets: 9500, debt: 3400, event: "BOOM" });
  useEffect(() => {
    if (still) return undefined;
    const rand = (max) => Math.floor(Math.random() * max);
    const id = setInterval(() => setRun((prev) => {
      const gain = Math.random() < 0.5;
      const events = Object.keys(EVENT_TONES);
      return {
        cash: Math.max(0, prev.cash + (gain ? rand(800) : -rand(200))),
        assets: prev.assets + (gain ? rand(400) : 0),
        debt: prev.debt + (gain ? 0 : rand(300)),
        event: Math.random() < 0.1 ? events[rand(events.length)] : prev.event,
      };
    }), 1200);
    return () => clearInterval(id);
  }, [still]);
  return run;
}

// Time until the weekly reset: next Sunday, 20:00 UTC.
function timeToReset() {
  const now = new Date();
  const next = new Date(now);
  next.setUTCDate(now.getUTCDate() + ((7 - now.getUTCDay()) % 7));
  next.setUTCHours(20, 0, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 7);
  const s = Math.floor((next - now) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${Math.floor(s / 86400)}d ${pad(Math.floor((s % 86400) / 3600))}h ${pad(Math.floor((s % 3600) / 60))}m ${pad(s % 60)}s`;
}

function useCountdown() {
  const [time, setTime] = useState(timeToReset);
  useEffect(() => {
    const id = setInterval(() => setTime(timeToReset()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function useShare() {
  const [status, setStatus] = useState("");
  const share = useCallback(async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Soldiers of Wealth", text: "Build your financial empire in Soldiers of Wealth.", url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied. Paste it anywhere to share.");
      }
    } catch (e) {
      if (e.name !== "AbortError") setStatus(`Couldn't share automatically. Copy this link: ${url}`);
    }
  }, []);
  return { share, status };
}

// ─── SECTIONS ──────────────────────────────────────────────────────────────
function SectionHead({ eyebrow, title, children }) {
  return (
    <header className="sow-head sow-reveal">
      <p className="sow-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {children && <p className="sow-lead">{children}</p>}
    </header>
  );
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <nav className={`sow-nav${scrolled || open ? " solid" : ""}`} aria-label="Main" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <a href="#top" className="sow-brand" aria-label="Soldiers of Wealth, back to top">SOW</a>
      <ul id="sow-nav-links" className={open ? "open" : ""}>
        {NAV_LINKS.map((link) => (
          <li key={link.href}><a href={link.href} onClick={() => setOpen(false)}>{link.label}</a></li>
        ))}
      </ul>
      <a href="#play" className="sow-btn sow-btn-small">Join</a>
      <button type="button" className="sow-menu" aria-expanded={open} aria-controls="sow-nav-links" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
    </nav>
  );
}

function Hero({ canPlay, onPlay }) {
  return (
    <section id="top" className="sow-hero">
      <img className="sow-hero-art" src="/images/hero-battlefield.webp" alt="" width="1600" height="900" fetchpriority="high" />
      <div className="sow-hero-copy">
        <p className="sow-eyebrow">Season 0 · Pioneer Season · Now Live</p>
        <h1>Soldiers <span>of Wealth</span></h1>
        <p className="sow-hero-synopsis">
          Run the economy, or command it. Sprint through market crashes in Coin Run, or wage a strategic campaign on the Economic Battlefield.
        </p>
        <div className="sow-actions">
          {canPlay ? (
            <>
              <button type="button" className="sow-btn" onClick={() => onPlay(GAMES[1])}><FaPlay aria-hidden /> Play Coin Run</button>
              <a href="#play-demo" className="sow-btn sow-btn-ghost">See both games</a>
            </>
          ) : (
            <>
              <a href="#play-demo" className="sow-btn">See the games</a>
              <a href="#play" className="sow-btn sow-btn-ghost">Join the War Room</a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Games({ canPlay, onPlay }) {
  const { share, status } = useShare();
  return (
    <section id="play-demo" className="sow-section sow-games">
      <h2>Play the Demos</h2>
      {!canPlay && (
        <div className="sow-desktop-note">
          <p>The demos need a desktop browser. Send yourself the link to play later.</p>
          <button type="button" className="sow-btn sow-btn-small" onClick={share}><FaShareAlt aria-hidden /> Send link</button>
          <p role="status">{status}</p>
        </div>
      )}
      <div className="sow-game-grid">
        {GAMES.map((game) => (
          <article key={game.id} className={`sow-game${canPlay ? " playable" : ""}`}>
            <div className="sow-poster">
              <img src={game.poster} alt={`${game.name} gameplay`} width="960" height="540" />
              {canPlay && <span className="sow-poster-play" aria-hidden><FaPlay /></span>}
            </div>
            <div className="sow-game-body">
              <h3>
                {canPlay
                  ? <button type="button" aria-label={`Play ${game.name}`} onClick={() => onPlay(game)}>{game.name}</button>
                  : game.name}
              </h3>
              <p className="sow-meta">{game.meta.join(" · ")}</p>
              <p>{game.desc}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Player({ game, onClose }) {
  const dialog = useRef(null);
  const stage = useRef(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / 960));
    observer.observe(stage.current);
    return () => {
      observer.disconnect();
      document.documentElement.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog ref={dialog} className="sow-player" aria-label={game.name} onClose={onClose}>
      <div className="sow-player-bar">
        <p>{game.name}</p>
        <button type="button" onClick={() => dialog.current.close()}><FaTimes aria-hidden /> Close game</button>
      </div>
      <div ref={stage} className="sow-player-stage">
        <iframe
          src={game.src}
          title={`Soldiers of Wealth: ${game.name}`}
          allow="autoplay; fullscreen"
          allowFullScreen
          onLoad={(e) => e.target.focus()}
          style={game.fixedSize ? { width: 960, height: 540, transform: `scale(${scale})` } : undefined}
        />
      </div>
    </dialog>
  );
}

function Ticker() {
  return (
    <div className="sow-ticker" aria-hidden>
      <div>
        {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
          <span key={i}>{item.sym} <b className={item.up ? "tone-green" : "tone-red"}>{item.val}</b></span>
        ))}
      </div>
    </div>
  );
}

function Gameplay() {
  return (
    <section id="gameplay" className="sow-section">
      <SectionHead eyebrow="How to Play Coin Run" title="The Core Loop" />
      <ol className="sow-loop sow-reveal">
        {LOOP_STEPS.map(({ Icon, label, sub }) => (
          <li key={label}><Icon aria-hidden /><strong>{label}</strong><span>{sub}</span></li>
        ))}
      </ol>
      <div className="sow-mechanics sow-reveal">
        {MECHANICS.map(({ Icon, name, tone, desc, formula }) => (
          <article key={name}>
            <h3 className={`tone-${tone}`}><Icon aria-hidden /> {name}</h3>
            <p>{desc}</p>
            <code>{formula}</code>
          </article>
        ))}
      </div>
    </section>
  );
}

function MarketEvents() {
  return (
    <section id="events" className="sow-band">
      <div className="sow-section">
        <SectionHead eyebrow="Market Conditions" title="Choose Your Fate" />
        <div className="sow-events sow-reveal">
          {EVENTS.map((ev) => (
            <article key={ev.title} className={`event-${ev.tone}`}>
              <p className={`sow-eyebrow tone-${ev.tone}`}>{ev.label}</p>
              <h3 className={`tone-${ev.tone}`}>{ev.title}</h3>
              <ul>
                {ev.effects.map(({ Icon, text }) => (
                  <li key={text}><Icon aria-hidden className={`tone-${ev.tone}`} /><span>{text}</span></li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Scoring() {
  const run = useExampleRun();
  const totals = [["Cash", run.cash, "gold"], ["Assets", run.assets, "blue"], ["Debt", run.debt, "red"]];
  return (
    <section id="score" className="sow-section">
      <SectionHead eyebrow="Net Worth Formula" title="How You're Scored" />
      <div className="sow-score sow-reveal">
        <div className="sow-score-top">
          <div>
            <p className="sow-label">Example run · Health</p>
            <p className="sow-hearts" role="img" aria-label="2 of 3 lives left"><FaHeart /><FaHeart /><FaHeart className="lost" /></p>
          </div>
          <p className="sow-formula"><span className="sow-label">Net worth =</span> Cash + Assets − Debt</p>
          <div>
            <p className="sow-label">Active event</p>
            <p className={`sow-event-now tone-${EVENT_TONES[run.event]}`}>{run.event}</p>
          </div>
        </div>
        <dl>
          {totals.map(([label, value, tone]) => (
            <div key={label}><dt className="sow-label">{label}</dt><dd className={`tone-${tone}`}>${value.toLocaleString()}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function ResetTimer() {
  const countdown = useCountdown();
  return <p className="sow-timer" role="timer">{countdown}</p>;
}

function Leaderboard() {
  return (
    <section id="leaderboard" className="sow-band">
      <div className="sow-section">
        <SectionHead eyebrow="Season 0" title="Leaderboard" />
        <div className="sow-season sow-reveal">
          <div><p className="sow-label">Current season</p><p className="sow-season-name">Pioneer Season</p></div>
          <div><p className="sow-label">Weekly reset</p><ResetTimer /></div>
        </div>
        <table className="sow-board sow-reveal">
          <thead>
            <tr><th scope="col">#</th><th scope="col">Player</th><th scope="col" className="path">Event path</th><th scope="col" className="score">Net worth</th></tr>
          </thead>
          <tbody>
            {LEADERBOARD.map((row) => (
              <tr key={row.rank} className={`sow-rank-${row.rank}`}>
                <td className="rank">{row.rank}</td>
                <td className="player">{row.name}{row.badge && <span className="sow-badge">{row.badge}</span>}</td>
                <td className={`path tone-${EVENT_TONES[row.event]}`}>{row.event === "BOOM" ? "▲" : "▼"} {row.event}</td>
                <td className="score">{row.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function VoteWidget() {
  const [email, setEmail] = useState(() => localStorage.getItem("sow_email") || "");
  const [voted, setVoted] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);

  const castVote = async (option) => {
    if (voted !== null || loading) return;
    if (!isEmail(email)) {
      setError("Enter a valid email address to vote.");
      input.current.focus();
      return;
    }
    setLoading(true);
    setError("");
    try {
      await addDoc(collection(db, "votes"), { option, email: email.trim(), timestamp: serverTimestamp() });
      setVoted(option);
    } catch (e) {
      setError("Your vote wasn't saved. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="community" className="sow-section">
      <SectionHead eyebrow="Player-Driven Design" title="Vote on the Next Event">
        Your vote shapes the game. The winning event gets added and you get credited as designer.
      </SectionHead>
      <div className="sow-field sow-reveal">
        <label htmlFor="sow-vote-email">Email (required to vote)</label>
        <input
          id="sow-vote-email" ref={input} type="email" autoComplete="email" placeholder="your@email.com"
          value={email} disabled={voted !== null || loading}
          aria-invalid={Boolean(error)} aria-describedby="sow-vote-status"
          onChange={(e) => { setEmail(e.target.value); setError(""); }}
        />
        <p id="sow-vote-status" role="status" className={error ? "tone-red" : "tone-green"}>
          {error || (loading ? "Sending your vote…" : voted !== null ? `Vote recorded for ${VOTE_OPTIONS[voted].title}.` : "")}
        </p>
      </div>
      <div className="sow-votes sow-reveal">
        {VOTE_OPTIONS.map((opt, i) => (
          <button key={opt.title} type="button" disabled={voted !== null || loading} aria-pressed={voted === i} onClick={() => castVote(i)}>
            <span className="sow-label">Community submission</span>
            <strong>{opt.title}</strong>
            <span>{opt.desc}</span>
            <span className="sow-bar" aria-hidden><i style={{ transform: `scaleX(${opt.share / 100})` }} /></span>
            <span className="sow-vote-foot"><b>{opt.share}%</b><em>{voted === i ? "Your vote" : voted === null ? "Vote for this" : ""}</em></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function ShareCard() {
  const { share, status } = useShare();
  return (
    <section id="share" className="sow-band">
      <div className="sow-section sow-share">
        <SectionHead eyebrow="Share Your Run" title="Your Net Worth Card">
          After each run, share your score to unlock exclusive cosmetics. Flex your net worth. Build the community.
        </SectionHead>
        <div className="sow-card sow-reveal">
          <p className="sow-label">Example card · Pioneer Season</p>
          <p className="sow-card-title">Market Titan</p>
          <p className="sow-label">Final net worth</p>
          <p className="sow-card-score">$84,220</p>
          <dl>
            <div><dt className="sow-label">Cash</dt><dd className="tone-gold">$48K</dd></div>
            <div><dt className="sow-label">Assets</dt><dd className="tone-blue">$52K</dd></div>
            <div><dt className="sow-label">Debt</dt><dd className="tone-red">$16K</dd></div>
          </dl>
          <button type="button" className="sow-btn" onClick={share}><FaShareAlt aria-hidden /> Share the game</button>
          <p role="status">{status || "Cosmetic only. No gameplay gating."}</p>
        </div>
      </div>
    </section>
  );
}

function FounderCTA() {
  const [email, setEmail] = useState(() => localStorage.getItem("sow_email") || "");
  const [status, setStatus] = useState({ text: "Get early access and earn the Pioneer tag.", tone: "" });
  const [loading, setLoading] = useState(false);
  const input = useRef(null);

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setStatus({ text: "Enter a valid email to join the War Room.", tone: "red" });
      input.current.focus();
      return;
    }
    setLoading(true);
    try {
      localStorage.setItem("sow_email", email.trim());
      await addDoc(collection(db, "signups"), { email: email.trim(), timestamp: serverTimestamp() });
      setStatus({ text: "You're enlisted, Commander. Welcome to the War Room.", tone: "green" });
    } catch (err) {
      setStatus({ text: "Your signup wasn't saved. Please try again.", tone: "red" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="play" className="sow-section sow-founder">
      <h2 className="sow-reveal">Join the <span>War Room</span></h2>
      <p className="sow-lead sow-reveal">
        Founders get early access, in-game credits, and permanent recognition in Soldiers of Wealth. This is Season 0 — the Pioneer window won't last.
      </p>
      <ul className="sow-perks sow-reveal">
        {FOUNDER_PERKS.map(({ Icon, text }) => <li key={text}><Icon aria-hidden /> {text}</li>)}
      </ul>
      <form className="sow-signup sow-reveal" onSubmit={handleSignup} noValidate>
        <label htmlFor="sow-signup-email">Email address</label>
        <div>
          <input
            id="sow-signup-email" ref={input} type="email" autoComplete="email" placeholder="commander@email.com"
            value={email} disabled={loading} onChange={(e) => setEmail(e.target.value)}
            aria-invalid={status.tone === "red"} aria-describedby="sow-signup-status"
          />
          <button type="submit" className="sow-btn" disabled={loading}>{loading ? "Enlisting…" : "Enlist"}</button>
        </div>
        <p id="sow-signup-status" role="status" className={status.tone ? `tone-${status.tone}` : ""}>{status.text}</p>
      </form>
    </section>
  );
}

function Footer() {
  return (
    <footer className="sow-footer">
      <div className="sow-footer-cols">
        <div>
          <p className="sow-footer-brand">Soldiers of Wealth</p>
          <p>Season 0 · Pioneer</p>
        </div>
        {FOOTER_LINKS.map((group) => (
          <div key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.items.map(({ label, href }) => (
                <li key={label}><a href={href} {...(href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{label}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="sow-legal">
        <p>© 2025 Ambitious Concepts LLC · All Rights Reserved</p>
        <p>Developed by <a href="https://asperiagames.com/" target="_blank" rel="noreferrer">Asperia Games</a></p>
      </div>
    </footer>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────
export default function CoinRun() {
  const canPlay = useMediaQuery("(min-width: 769px)");
  const [game, setGame] = useState(null);
  const closeGame = useCallback(() => setGame(null), []);
  useScrollReveal();

  return (
    <div className="sow-page">
      <a href="#play-demo" className="sow-skip">Skip to games</a>
      <Nav />
      <main>
        <Hero canPlay={canPlay} onPlay={setGame} />
        <Games canPlay={canPlay} onPlay={setGame} />
        <Ticker />
        <Gameplay />
        <MarketEvents />
        <Scoring />
        <Leaderboard />
        <VoteWidget />
        <ShareCard />
        <FounderCTA />
      </main>
      <Footer />
      {game && <Player game={game} onClose={closeGame} />}
    </div>
  );
}
