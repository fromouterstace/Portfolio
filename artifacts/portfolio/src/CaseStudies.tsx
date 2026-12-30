import { Plus } from "lucide-react";
import { trackEvent } from "./lib/analytics";

const logo = import.meta.env.BASE_URL + "images/greengenta_indiegogo.webp";

type Bar = { label: string; value: number; text: string };

const closeRate: Bar[] = [
  { label: "2021, before me", value: 28, text: "28%" },
  { label: "Q1 2022, taking over", value: 21, text: "21%" },
  { label: "Q2 2022", value: 45, text: "45%" },
  { label: "Q3 2022, to Sep 13", value: 42, text: "42%" },
];

const results: { title: string; note: string; bars: Bar[] }[] = [
  {
    title: "Same launches, far fewer opportunities",
    note: "Opportunities per quarter. Tighter qualification meant 62% fewer to work.",
    bars: [
      { label: "Q1 2022", value: 441, text: "441" },
      { label: "Q2 2022", value: 167, text: "167" },
    ],
  },
  {
    title: "Campaigns launched",
    note: "Output held steady, with seven people counted instead of eight.",
    bars: [
      { label: "Q1 2022", value: 70, text: "70" },
      { label: "Q2 2022", value: 71, text: "71" },
    ],
  },
  {
    title: "Average launched deal",
    note: "Up 44%, leaving out one $2M outlier in Q2.",
    bars: [
      { label: "Q1 2022", value: 36, text: "$36K" },
      { label: "Q2 2022", value: 52, text: "$52K" },
    ],
  },
  {
    title: "Close rate on qualified Kickstarter deals",
    note: "More than doubled against our biggest competitor. Q1 had only 14 deals.",
    bars: [
      { label: "Q1 2022", value: 29, text: "29%" },
      { label: "To Sep 13", value: 61, text: "61%" },
    ],
  },
  {
    title: "Kickstarter opportunities created",
    note: "One quarter produced twice what the whole prior year had.",
    bars: [
      { label: "All of 2021", value: 53, text: "53" },
      { label: "Q1 2022", value: 111, text: "111" },
    ],
  },
  {
    title: "Outbound leads needed for 23 closes",
    note: "The outbound rep closed the same 23 deals from half the leads.",
    bars: [
      { label: "Q1 2022", value: 899, text: "899" },
      { label: "Q2 2022", value: 455, text: "455" },
    ],
  },
];

function Bars({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <ul className="bars" aria-label={title}>
      {bars.map((b) => (
        <li key={b.label}>
          <span>{b.label}</span>
          <i style={{ width: (b.value / max) * 100 + "%" }} />
          <strong>{b.text}</strong>
        </li>
      ))}
    </ul>
  );
}

export default function CaseStudies() {
  return (
    <section id="cases" className="wrap">
      <small>03 / Case Studies</small>
      <h2>
        Case studies
        <b />
      </h2>
      <article className="case">
        <div className="split">
          <div>
            <img loading="lazy" src={logo} alt="Indiegogo logo" />
            <p className="meta">
              Stacy Bradford, Interim Director at Indiegogo
              <br />
              December 2021 to September 2022
            </p>
            <h3>We doubled the close rate in one quarter.</h3>
            <p>
              I took over a burned-out US and EMEA sales team during a
              leadership gap. In my first full quarter it closed 21% of its
              opportunities. In my second, it closed 45%.
            </p>
          </div>
          <div>
            <h4>Team close rate</h4>
            <Bars title="Team close rate" bars={closeRate} />
          </div>
        </div>
        <details
          onToggle={(e) => {
            if (e.currentTarget.open)
              trackEvent("case_study_opened", {
                study: "indiegogo_close_rate",
              });
          }}
        >
          <summary>
            Read the full case study
            <Plus />
          </summary>
          <p>
            Indiegogo is a crowdfunding platform where people raise money to
            bring new products to life. My team’s job was finding those
            campaigns and bringing them to Indiegogo.
          </p>

          <h3>From chasing volume to working the right deals</h3>
          <div className="split">
            <div>
              <h4>What I inherited</h4>
              <ul>
                <li>One senior leader gone and another on sabbatical</li>
                <li>A team worn down by the second half of 2021</li>
                <li>About 85% of leads never converting</li>
                <li>
                  Kickstarter deals worked mostly when an agency sent one over
                </li>
              </ul>
            </div>
            <div>
              <h4>What I put in place</h4>
              <ul>
                <li>
                  A sourcing standup three days a week, with shared lead and
                  opportunity goals
                </li>
                <li>
                  Stage-by-stage deal aging, flagged yellow, orange and red
                </li>
                <li>A weekly scoreboard that split close rates by deal type</li>
                <li>
                  Written Rules of Engagement covering roles, routing and shared
                  KPI definitions
                </li>
                <li>Direct outreach to projects headed for Kickstarter</li>
              </ul>
            </div>
          </div>

          <div className="results">
            {results.map((r) => (
              <div key={r.title}>
                <h4>{r.title}</h4>
                <p>{r.note}</p>
                <Bars title={r.title} bars={r.bars} />
              </div>
            ))}
          </div>

          <h3>Check my math</h3>
          <div className="results">
            <div>
              <h4>How the 21% and 45% work</h4>
              <p>
                Closes divided by opportunities: 93 of 441 in Q1, 75 of 167 in
                Q2. Both leave out the outbound rep and post-campaign sales,
                which are tracked separately.
              </p>
            </div>
            <div>
              <h4>It holds without the odd row</h4>
              <p>
                One rep’s Q2 record shows 8 closes and no opportunities. Remove
                that rep from both quarters and the rate still doubles, from 20%
                to 40%.
              </p>
            </div>
            <div>
              <h4>The low start matters</h4>
              <p>
                Q1 was below the 2021 average of 28%. Measured against 2021, Q2
                was about 1.6 times higher.
              </p>
            </div>
            <div>
              <h4>What I can’t claim</h4>
              <p>
                Total closes fell from 93 to 75 as we worked fewer
                opportunities. The changes and the results happened together,
                which doesn’t prove one caused the other.
              </p>
            </div>
          </div>

          <p className="meta">
            Sources: internal Q1 and Q2 2022 team performance reports, a 2021
            versus Q1 2022 comparison, and the September 13, 2022 team
            dashboard. Q3 is a partial quarter from a dashboard whose scope may
            differ slightly. Deal sizes are expected funds raised, not Indiegogo
            revenue.
          </p>
          <p className="meta">
            The Indiegogo name and logo are trademarks of their owner, shown to
            identify where I worked. This is my own case study, not one
            sponsored or endorsed by Indiegogo.
          </p>
        </details>
      </article>
    </section>
  );
}
