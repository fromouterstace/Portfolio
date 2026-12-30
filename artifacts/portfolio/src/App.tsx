import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowUp,
  Menu,
  X,
  Plus,
  FileText,
  TrendingUp,
  Rocket,
  Trophy,
  Target,
  Percent,
  DollarSign,
  Printer,
} from "lucide-react";
import posthog from "posthog-js";
import Library from "./Library";
import CaseStudies from "./CaseStudies";
import { trackEvent } from "./lib/analytics";
import { files, quotes, resume, urls } from "./data";
const Metrics = lazy(() => import("./Metrics"));
const base = import.meta.env.BASE_URL;
const img = (id: string) => base + "images/" + id + ".webp";
const nav = [
  "Shipped",
  "Datasets",
  "Case Studies",
  "Work",
  "Testimonials",
  "Resume",
];
const roleDescriptors = [
  "Colleague",
  "GTM Geek",
  "Impact Driver",
  "Generalist",
  "Growth Hacker",
  "Data Informed",
  "Closer",
];
const stats = [
  { icon: TrendingUp, value: "$5M+", label: "Growth Hacked Revenue" },
  {
    icon: Rocket,
    value: "$75M+",
    label: "Raised by creators",
    note: "On Indiegogo",
  },
  { icon: Trophy, value: "2x", label: "Annual Revenue Team Leader" },
  {
    icon: Target,
    value: "143%",
    label: "Average quota attainment across six quarters",
    note: "($1M+ annual)",
  },
  { icon: Percent, value: "39%", label: "Individual win rate" },
  { icon: DollarSign, value: "$168K", label: "Average contract value" },
];
function RotatingDescriptors() {
  const initialDescriptors = ["Closer", "Impact Driver", "GTM Geek"];
  const [descriptors, setDescriptors] = useState(initialDescriptors);
  const descriptorsRef = useRef(initialDescriptors);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer = 0;
    const rotateOneDescriptor = () => {
      const previous = descriptorsRef.current;
      const changedIndex = Math.floor(Math.random() * previous.length);
      const available = roleDescriptors.filter(
        (descriptor) => !previous.includes(descriptor),
      );
      const replacement = available[Math.floor(Math.random() * available.length)];
      const current = [...previous];
      current[changedIndex] = replacement;
      descriptorsRef.current = current;
      setDescriptors(current);
      timer = window.setTimeout(
        rotateOneDescriptor,
        5000 + Math.random() * 2000,
      );
    };

    timer = window.setTimeout(
      rotateOneDescriptor,
      5000 + Math.random() * 2000,
    );
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      className="roles"
      aria-label={roleDescriptors.join(", ")}
      aria-live="off"
    >
      {descriptors.map((descriptor, index) => (
        <span className="role-entry" key={index}>
          <span className="role-text" key={descriptor}>
            {descriptor}
          </span>
          <b>.</b>
        </span>
      ))}
    </div>
  );
}
function Sky() {
  return (
    <svg
      className="stars"
      aria-hidden="true"
      viewBox="0 0 1400 850"
      preserveAspectRatio="xMidYMid slice"
    >
      {Array.from({ length: 820 }, (_, i) => (
        <circle
          key={i}
          cx={((Math.sin(i * 243.1) + 1) * 8947) % 1400}
          cy={((Math.cos(i * 19.4) + 1) * 9749) % 850}
          r={0.35 + (i % 12) * 0.072}
          fill="#e4e9ff"
          opacity={0.13 + (i % 7) * 0.09}
        />
      ))}{" "}
    </svg>
  );
}
function Moon() {
  return (
    <div className="portrait">
      <svg viewBox="0 0 600 600" aria-hidden="true">
        <g fill="none" stroke="#eee9df" transform="rotate(-29 300 300)">
          <ellipse cx="300" cy="300" rx="329" ry="103" opacity=".68" />
          <ellipse
            cx="300"
            cy="300"
            rx="312"
            ry="144"
            strokeDasharray="5 7"
            opacity=".52"
          />
        </g>
        <circle
          cx="300"
          cy="300"
          r="217"
          fill="none"
          stroke="#fff"
          opacity=".17"
        />
      </svg>
      <img
        src={img("nigel-moi-moon-translucent")}
        alt="Stacy Bradford and his cat Nigel on the moon"
      />
      <svg viewBox="0 0 600 600" aria-hidden="true">
        <g fill="var(--red)">
          <circle cx="551" cy="99" r="11" />
          <circle cx="66" cy="511" r="6" />
          <circle cx="86" cy="225" r="4" />
        </g>
        {[
          [133, 99, 1],
          [102, 132, 0.42],
          [505, 430, 0.85],
          [464, 479, 0.35],
          [344, 42, 0.45],
          [37, 341, 0.54],
        ].map(([x, y, s]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${s})`}
            fill="#fff8e9"
            d="M0 -23 Q2 -2 17 0 Q2 2 0 23 Q-2 2 -17 0 Q-2 -2 0 -23"
          />
        ))}
        <g transform="rotate(-9 135 536)">
          <text x="105" y="535">
            Nigel
          </text>
          <text x="85" y="557" style={{ fontSize: 20 }}>
            (co-founder)
          </text>
          <path
            d="M158 516q43 -12 38 -73m-9 15 9 -17 10 16"
            stroke="#fff8e9"
            fill="none"
            strokeWidth="2"
          />
        </g>
      </svg>
    </div>
  );
}
function Hero() {
  const [open, set] = useState(false);
  return (
    <div className="sky" id="home">
      <div className="wrap">
        <header
          onKeyDown={(e) => {
            if (e.key === "Escape") set(false);
          }}
        >
          <a className="brand" href="#home" onClick={() => set(false)}>
            <img width="44" src={base + "favicon.svg"} alt="" />
            #FromOuterStace
          </a>
          <nav className={open ? "open" : ""}>
            {nav.map((n) => (
              <a
                key={n}
                href={
                  "#" +
                  (n === "Datasets"
                    ? "data"
                    : n === "Case Studies"
                      ? "cases"
                      : n.toLowerCase())
                }
                onClick={() => {
                  trackEvent("nav_clicked", { section: n.toLowerCase() });
                  set(false);
                }}
                data-testid={"link-" + n}
              >
                {n}
              </a>
            ))}
          </nav>
          <a
            className="btn"
            href="#contact"
            onClick={() => {
              trackEvent("cta_clicked", { cta: "get_in_touch" });
              set(false);
            }}
          >
            Get in touch <ArrowUpRight size={18} />
          </a>
          <button
            className="menu"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </header>
        <div className="hero">
          <div className="intro">
            <h1>
              Stacy
              <br />
              Bradford
              <b />
            </h1>
            <RotatingDescriptors />
            <p>
              A portfolio inspired by <s>moonshots</s> open-source{" "}
              <a
                href="#data"
                onClick={() => trackEvent("cta_clicked", { cta: "datasets" })}
              >
                datasets
              </a>
              <b>.</b>
            </p>
            <div className="actions">
              <a
                className="btn hot"
                href="#shipped"
                onClick={() =>
                  trackEvent("cta_clicked", { cta: "explore_work" })
                }
              >
                Explore my work <ArrowDown size={18} />
              </a>
              <a
                className="btn"
                href="#resume"
                onClick={() =>
                  trackEvent("cta_clicked", { cta: "view_resume" })
                }
              >
                <FileText size={17} />
                View resume
              </a>
            </div>
          </div>
          <Moon />
        </div>
        <div className="stats">
          {stats.map(({ icon: Icon, value, label, note }) => (
            <div className="stat" key={label} data-testid={"stat-" + value}>
              <Icon />
              <strong>
                <a
                  href={value === "$168K" ? "#performance" : "#data"}
                  aria-label={
                    value +
                    (value === "$168K"
                      ? ", performance and impact"
                      : ", check my math")
                  }
                >
                  {value}
                </a>
              </strong>
              {label}
              {note && <p className="stat-note">{note}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Out({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={() =>
        trackEvent("outbound_link_clicked", {
          link: String(children),
          domain: new URL(url).hostname,
        })
      }
    >
      {children}
      <ArrowUpRight size={17} />
    </a>
  );
}
function Project({
  title,
  children,
  media,
}: {
  title: string;
  children: ReactNode;
  media: ReactNode;
}) {
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open)
          trackEvent("project_opened", { project: title });
      }}
    >
      <summary>
        {title}
        <Plus />
      </summary>
      <div className="split project">
        <div>{children}</div>
        <div>{media}</div>
      </div>
    </details>
  );
}
function Shipped() {
  return (
    <section id="shipped" className="wrap">
      <small>01 / Shipped</small>
      <h2>
        Things I’ve built
        <b />
      </h2>
      <p className="lede">
        I spent years selling and listening. Then I started shipping. Built on
        Replit, with the receipts on GitHub.
      </p>

      <article className="split product">
        <div>
          <h3>etch.</h3>
          <p className="tag">The first OS for the natural stone industry.</p>
          <p>
            <strong>The problem.</strong> The natural stone industry was stuck
            in the techstack stone age. Manual data entry, lack of repeatable
            processes, and with the industry being in a techstack desert - the
            problem was complex. My resolve was steadfast.
          </p>
          <p>
            <strong>The build.</strong> An end-to-end modular ERP/CRM with
            automated AI workflows, a standardized product journey, and
            business logic that includes visually semantic identifiers that
            comport an entire industry to one standard.
          </p>
          <p>
            <strong>Under the hood.</strong> Claude Vision, ACE Procurement,
            queriable business reporting, and bring your own payment processor -
            the tools to increase productivity and empower the natural stone
            industry unlike ever before.
          </p>
          <div className="links">
            <Out url="https://etch.rocks">Visit etch</Out>
            <Out url="https://github.com/fromouterstace/etch">etch code</Out>
          </div>
        </div>
        <img
          loading="lazy"
          src={img("etch-home")}
          alt="The etch home page showing its natural stone inventory on a phone and laptop"
        />
      </article>

      <article className="split product">
        <div>
          <h3>Glyph</h3>
          <p className="tag">A sales email insights tool for DIY GTM.</p>
          <p>
            <strong>The problem.</strong> Knowing what happens after one presses
            send isn’t a privilege reserved for marketing — sales need email
            insights tools as well, and top solutions like{" "}
            <a
              href="https://outreach.io"
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                trackEvent("outbound_link_clicked", {
                  link: "Outreach.io",
                  domain: "outreach.io",
                })
              }
            >
              Outreach.io
            </a>{" "}
            are super expensive.
          </p>
          <p>
            <strong>The build.</strong> Applied one’s builder mindset to develop
            a sales email insight tool to empower DIY GTM motions. A browser
            extension that gives users insight into email opens, clicks, and
            replies.
          </p>
          <p>
            <strong>The outcome.</strong> Enabled{" "}
            <a
              href="https://frevana.com"
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                trackEvent("outbound_link_clicked", {
                  link: "Frevana",
                  domain: "frevana.com",
                })
              }
            >
              Frevana
            </a>
            , an a16z and OpenAI backed startup based in Menlo Park, to quickly
            test ICP experiments while trying to find product-market fit.
          </p>
          <div className="links">
            <Out url="https://glyph.rocks">Visit Glyph</Out>
            <Out url="https://github.com/fromouterstace/Glyph">Glyph code</Out>
          </div>
        </div>
        <blockquote>
          One pixel. More context. No mind-reading
          <b>.</b>
        </blockquote>
      </article>
    </section>
  );
}
function Work() {
  return (
    <section id="work" className="wrap">
      <small>05 / Portfolio</small>
      <h2>
        Selected work
        <b />
      </h2>
      <Project
        title="Growth strategy & (un)earned media"
        media={
          <img loading="lazy" src={img("forbes-media")} alt="Lomi in Forbes" />
        }
      >
        <h3>One Skunkworks. Two quarters.</h3>
        <p>
          The Growth Team I led earned this one. With unbiased data and
          countless hours of team effort, we drove 10x customer acquisition,
          roughly doubled revenue and delivered $30M+ in additional creator
          impact. Growth hacked revenue? Around $2M+.
        </p>
        <p>
          Forbes covered the rise of greentech on Indiegogo. For us, it was our
          coming out party.
        </p>
        <Out url={urls[258]}>Read the Forbes feature</Out>
        <Out url={urls[274]}>On Skunkworks: Lean Analytics</Out>
      </Project>
      <Project
        title="Sales enablement & operations"
        media={
          <>
            <img
              loading="lazy"
              src={img("sales-enablement-operations-imact-line-chart")}
              alt="Competitive win rates rose as sales cycle length fell"
            />
            <img
              loading="lazy"
              src={img("legend")}
              alt="About 3x Kickstarter SQO win rate, about 2.5x SQO win rate, 19% shorter cycle, Kickstarter public win rate"
            />
          </>
        }
      >
        <h3>3x competitive win rate. 19% shorter sales cycle.</h3>
        <p>
          As interim director at Indiegogo, I set rules of engagement and built
          Salesforce dashboards to track pipeline health and report to the
          C-suite.
        </p>
        <p>
          Different KPIs mean it’s not a 1:1 comparison. And a tip of the hat to
          Kickstarter.
        </p>
        <Out url="https://fromouterstace.com/s/Custom-Industry-Dashboard.png">
          Forecasting & reporting dashboard
        </Out>
        <Out url="https://fromouterstace.com/s/pipeline-health-sfdc-dashboard.png">
          Pipeline health dashboard
        </Out>
        <a href="#data">
          View datasets <ArrowDown size={17} />
        </a>
        <Out url={urls[148]}>
          My professional polaris: Dalton Caldwell on pivoting
        </Out>
      </Project>
      <Project
        title="Lomi · GTM & Instagram Live"
        media={
          <img
            loading="lazy"
            src={img("lomi-igg-yt-overlay")}
            alt="Lomi campaign"
          />
        }
      >
        <h3>$7.2M+ GTM impact</h3>
        <p>
          Originally slated for Kickstarter, Lomi became Indiegogo’s #1 campaign
          of 2021. I went live on Instagram with Matt Bertulli, founder of Pela
          Case and Lomi, to talk countertop compost.
        </p>
        <Out url={urls[199]}>Meet Lomi on Indiegogo</Out>
      </Project>
      <Project
        title="Go Time · Podcast cohost"
        media={
          <iframe
            loading="lazy"
            height="232"
            title="Go Time episode 38"
            src="https://open.spotify.com/embed/episode/5D1YLCRPoZOA7FRGZehRZh"
            allow="encrypted-media; autoplay"
          />
        }
      >
        <h3>Indiegogo’s Go Time</h3>
        <p>
          Webby submitted, #1 official crowdfunding podcast on Spotify. In
          episode 38 we talk digital advertising strategy for crowdfunding
          campaigns.
        </p>
        <Out url={urls[233]}>Play episode 38</Out>
        <Out url={urls[237]}>All episodes on Spotify</Out>
        <Out url={urls[249]}>Top 5% globally on Listen Notes</Out>
      </Project>
      <Project
        title="Content · LinkedIn & blog"
        media={
          <img
            loading="lazy"
            src={img("linkedin-example")}
            alt="Stacy’s Go Time announcement and the original Indiegogo LinkedIn post"
          />
        }
      >
        <h3>2x comments. 3x reactions. 25x less reach.</h3>
        <p>
          Long time lurker, first time portfolio poster. Here’s how my Go Time
          post stacked up against the in-house team’s. Why? I have a theory, but
          one needs more data.
        </p>
        <Out url={urls[180]}>My Indiegogo writing</Out>
      </Project>
      <Project
        title="Seven & Me · YouTube"
        media={
          <iframe
            loading="lazy"
            style={{ aspectRatio: "16/9" }}
            title="Seven & Me unboxing"
            src="https://www.youtube.com/embed/twLERb3jtmA"
            allowFullScreen
          />
        }
      >
        <h3>Unboxing the unboxing</h3>
        <p>
          What’s inside? Decaf and dissonance, apparently. One commenter called
          it “the worst unboxing ever!” It’s also Indiegogo’s most viewed and
          most commented unboxing on YouTube.
        </p>
        <Out url="https://www.youtube.com/watch?v=twLERb3jtmA">
          Open the video
        </Out>
      </Project>
      <Project
        title="Thought leadership & speaking"
        media={
          <>
            <img loading="lazy" src={img("ces-2023")} alt="CES presentation" />
            <Out url={urls[291]}>Korea Pavilion at CES 2023</Out>
          </>
        }
      >
        <h3>From panel moderator to guest lecturer</h3>
        <p>
          I moderated for Amazon Launchpad & Indiegogo Presents, gave a featured
          lecture for the Qualcomm & TechStars Startup Series and presented
          “Launch Ready” at KOTRA’s invitation at CES.
        </p>
        <img
          loading="lazy"
          src={img("screenshot-2024-11-24-at-20.44.24")}
          alt="Startup Series lecture"
        />
        <Out url={urls[289]}>Explore the Startup Series</Out>
      </Project>
      <Library />
    </section>
  );
}
function App() {
  return (
    <>
      <Sky />
      <Hero />
      <main>
        <Shipped />
        <section id="performance">
          <Suspense
            fallback={<p className="wrap">Loading performance data…</p>}
          >
            <Metrics />
          </Suspense>
        </section>
        <section id="data">
          <div className="wrap split" id="reviews">
            <div>
              <small>03 / Open-source datasets</small>
              <h2>
                Check my math
                <b />
              </h2>
              <p>
                “Live in the future, and build what’s missing.” —{" "}
                <a href={urls[163]}>Paul Graham</a>
              </p>
              <p>
                With the rise of AI, I’m doubling down on proof. These annual
                reviews are redacted and randomly ordered to limit bias. Spot a
                disconnect? <a href="#contact">Let me know.</a>
              </p>
              <strong>3.25 / 4.0</strong>Average annual review rating
            </div>
            <div>
              {files.map(([n, url]) => (
                <a
                  className="file"
                  key={n}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  data-testid={"review-" + n}
                  onClick={() => trackEvent("review_opened", { review: n })}
                >
                  0{n} / Redacted performance review <ArrowUpRight />
                </a>
              ))}
            </div>
          </div>
        </section>
        <CaseStudies />
        <Work />
        <section className="wrap" id="testimonials">
          <small>06 / Testimonials</small>
          <h2>
            Don’t take my word for it
            <b />
          </h2>
          {quotes.map(([id, name, role, text, highlight], index) => (
            <details
              key={id}
              onToggle={(e) => {
                if (e.currentTarget.open)
                  trackEvent(
                    "testimonial_opened",
                    { person: name },
                    { testimonial_position: index + 1 },
                  );
              }}
            >
              <summary data-testid={"quote-" + id}>
                <img loading="lazy" src={img(id)} alt="" />
                <span>
                  {name}
                  <em>{role}</em>
                  <q>{highlight}</q>
                </span>
                <Plus />
              </summary>
              <div className="quote">{text}</div>
            </details>
          ))}
        </section>
        <section className="wrap" id="resume">
          <small>07 / Resume</small>
          <h2>
            Stacy Bradford
            <b />
          </h2>
          <div className="resumeText">
            <p>
              Senior GTM leader, Techstars Adjunct Mentor and AI-driven problem
              solver with 9+ years of B2B SaaS experience, from seed-stage
              startups to Series B leadership. Next up? Mission-passion fit at a
              Series Me.
            </p>
            <details
              onToggle={(e) => {
                if (e.currentTarget.open) trackEvent("resume_expanded");
              }}
            >
              <summary>
                Experience, skills & education <Plus />
              </summary>
              <div>
                <button
                  className="btn"
                  onClick={() => {
                    trackEvent("resume_printed");
                    if (posthog.__loaded)
                      posthog.logger.info("resume print requested");
                    window.print();
                  }}
                >
                  <Printer size={18} />
                  Print / Save as PDF
                </button>
                {resume.map((line, i) =>
                  line.startsWith("●") ? (
                    <li key={i}>{line.slice(1)}</li>
                  ) : line === line.toUpperCase() ? (
                    <h3 key={i}>{line}</h3>
                  ) : (
                    <strong key={i}>{line}</strong>
                  ),
                )}
              </div>
            </details>
          </div>
        </section>
      </main>
      <footer id="contact">
        <div className="wrap">
          <div className="split">
            <div>
              <small>08 / Contact</small>
              <h2>
                Beam me up
                <b />
              </h2>
              <p>
                Roast me or toast me. Or challenge me to a game, a coffee, or
                dare I say — kombucha?
              </p>
              <div className="actions">
                <a
                  className="btn hot"
                  href="https://www.linkedin.com/in/stacy-bradford/"
                  onClick={() =>
                    trackEvent("contact_clicked", { method: "linkedin" })
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn <ArrowUpRight size={17} />
                </a>
                <a
                  className="btn"
                  href="https://github.com/fromouterstace"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    trackEvent("contact_clicked", { method: "github" })
                  }
                >
                  GitHub <ArrowUpRight size={17} />
                </a>
                <a
                  className="btn"
                  href="https://x.com/fromouterstace"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    trackEvent("contact_clicked", { method: "x" })
                  }
                >
                  Twitter <ArrowUpRight size={17} />
                </a>
                <a
                  className="btn"
                  href="https://tally.so/embed/mOgZDR?alignLeft=1"
                  onClick={() =>
                    trackEvent("contact_clicked", { method: "comment_form" })
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Leave a comment <ArrowUpRight size={17} />
                </a>
              </div>
            </div>
            <div className="contactArt" style={{ marginInline: "auto" }}>
              <img
                loading="lazy"
                src={img("ufo-line-drawing")}
                alt="Line drawing of a UFO"
              />
            </div>
          </div>
          <details>
            <summary>
              Credits & inspiration <Plus />
            </summary>
            <div>
              <img
                src={img("nigel-and-stacy-original-drawing")}
                alt="Original drawing"
              />
              Nigel and I thank{" "}
              <a href="https://christinecarlin.com/">Christine Carlin</a>,
              former Art Director at Affirm, cat mom and friend (
              <a href="https://www.linkedin.com/in/christinecarlin/">
                LinkedIn
              </a>
              ). I adapted her drawing with a{" "}
              <a href={urls[521]}>NASA photograph</a> using OpenAI for the Blue
              Moon portrait. Inspired by science, open data and this{" "}
              <a href={urls[525]}>2024 Webby winner</a>.
              <p>Indiegogo performance reviews shared with permission.</p>
              <p>
                It should go without saying, but - Skunk Works® is a registered
                trademark of Lockheed Martin Corporation. This website is not
                affiliated with, endorsed by, or sponsored by Lockheed Martin
                Corporation.
              </p>
            </div>
          </details>
          <a className="top" href="#home">
            Back to top <ArrowUp size={17} />
          </a>
        </div>
      </footer>
    </>
  );
}
export default App;
