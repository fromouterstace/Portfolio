import { Plus } from "lucide-react";
import Bars, { type Bar } from "./Bars";
import { trackEvent } from "./lib/analytics";

const mascot = import.meta.env.BASE_URL + "images/skunkworks-mascot.webp";
const source =
  "https://www.lockheedmartin.com/en-us/news/features/history/skunk-works.html";

const playbook = [
  {
    title: "Pick the category",
    steps: [
      "Weigh past results, recent growth, market size and odds of a breakout campaign",
      "Build a small team with a lead, sales reps and a prospector",
      "Study trends, top voices and Kickstarter’s results",
    ],
  },
  {
    title: "Measure everything",
    steps: [
      "Set goals from one, three and five years of data",
      "Tag every lead and deal by category so none go unseen",
      "Build dashboards for pipeline and progress to goal",
    ],
  },
  {
    title: "Equip the team",
    steps: [
      "Agree promotions with marketing, unlocked as campaigns raise more",
      "Refresh sales sheets with proof from the data",
      "Announce the push to the company and agencies",
    ],
  },
  {
    title: "Sell and review",
    steps: [
      "Contact past campaigners, cold leads and industry leaders",
      "Write outreach just for the category",
      "Meet weekly, with one owner for each number",
    ],
  },
];

const timeline = [
  [
    "February",
    "Set the goal: $20.1 million raised in 2021, up from $16.7 million, with quarterly targets for deals found, signed and launched.",
  ],
  [
    "March",
    "Listed 174 past campaigns to contact again, sorted by the rep who had worked with them.",
  ],
  [
    "April",
    "Tracked which live campaigns had earned newsletter, social and homepage promotion.",
  ],
  [
    "May",
    "Drafted a sustainability questionnaire covering labor, manufacturing and environmental impact.",
  ],
  [
    "Second quarter",
    "An internal analysis ranked energy and green tech as Indiegogo’s top category by revenue for the quarter so far.",
  ],
  [
    "August",
    "Forbes reported funds raised up 145%, and campaign launches up 35%.",
  ],
];

const lomi: Bar[] = [
  {
    label: "Growth planned across the category, all of 2021",
    value: 3.35,
    text: "$3.35M",
  },
  { label: "Lomi alone, first 37 days", value: 6.5, text: "$6.5M" },
];

const travel: { title: string; bars: Bar[] }[] = [
  {
    title: "Opportunities created",
    bars: [
      { label: "Average", value: 9, text: "9" },
      { label: "Q1 2022", value: 43, text: "43" },
    ],
  },
  {
    title: "Campaigns launched",
    bars: [
      { label: "Average", value: 4, text: "4" },
      { label: "Q1 2022", value: 10, text: "10" },
    ],
  },
  {
    title: "Funds raised",
    bars: [
      { label: "Average", value: 1.8, text: "$1.8M" },
      { label: "Q1 2022", value: 2.9, text: "$2.9M" },
    ],
  },
];

export default function SkunkworksCaseStudy() {
  return (
    <details
      className="case case-skunk"
      onToggle={(e) => {
        if (e.currentTarget.open)
          trackEvent("case_study_opened", { study: "indiegogo_skunkworks" });
      }}
    >
      <summary>
        <img src={mascot} alt="Skunk Works skunk logo" />
        <span>Skunkworks: a playbook for growing green tech at Indiegogo</span>
        <Plus />
      </summary>

      <div className="split skunk-intro">
        <div>
          <p>
            Across 134 campaigns - sales worked 34% of all platform launches in
            the green tech category in the first half of 2021. The campaigns
            closed by sales brought in over 95%+ of funds raised during that
            time.
          </p>
          <p>
            The above disproportional success is largely attributed to the
            Growth Team that I led, known internally as Skunkworks. Below is our
            repeatable playbook for expanding categories at Indiegogo.
          </p>
        </div>
        <img loading="lazy" src={mascot} alt="Skunk Works skunk mascot" />
      </div>

      <h3>The playbook: pick, measure, equip, sell</h3>
      <p>
        Everyone on Skunkworks helped write it, including Adeeti Goswami, my
        cohost on Indiegogo’s Go Time podcast. The full deck runs from a first
        assessment through eight steps and a weekly review. These are the four
        jobs it does.
      </p>
      <div className="results">
        {playbook.map((job) => (
          <div key={job.title}>
            <h4>{job.title}</h4>
            <ul>
              {job.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3>How green tech played out</h3>
      <ul>
        {timeline.map(([month, event]) => (
          <li key={month}>
            <strong>{month}:</strong> {event}
          </li>
        ))}
      </ul>

      <h3>One deal beat the whole year’s growth target</h3>
      <p>
        My colleague JP McNeal and I signed Lomi, a countertop bin that turns
        food waste into compost. In 37 days it raised nearly twice the growth we
        had planned for all of 2021. Forbes featured it that August.
      </p>
      <Bars title="Lomi compared with planned growth" bars={lomi} />

      <h3>Then we ran it twice more. One missed, one landed.</h3>
      <h4>Camera gear, 2021: fell short</h4>
      <p>Our review was blunt about why:</p>
      <ul>
        <li>
          One quarter was too short. Most good campaigns took three or more to
          launch.
        </li>
        <li>We leaned too hard on landing one blockbuster.</li>
        <li>We never sized the starting pipeline.</li>
        <li>The push needed press and more marketing support.</li>
      </ul>
      <h4>Travel and outdoor, first quarter 2022: beat its averages</h4>
      <div className="results">
        {travel.map((r) => (
          <div key={r.title}>
            <h4>{r.title}</h4>
            <Bars title={r.title} bars={r.bars} />
          </div>
        ))}
      </div>

      <h3>Check my math</h3>
      <div className="results">
        <div>
          <h4>Goal and result cover different periods</h4>
          <p>
            The 20% goal was for all of 2021. The 145% is Indiegogo’s figure for
            the year to date, as given to Forbes in August. I don’t have the
            full-year total.
          </p>
        </div>
        <div>
          <h4>One campaign was huge</h4>
          <p>
            Lomi had passed $7 million by the time of the article, so it likely
            drove a large part of the 145%. Campaign launches, a measure one hit
            can’t inflate, rose 35%.
          </p>
        </div>
        <div>
          <h4>What Forbes covered</h4>
          <p>
            The piece is an interview with Indiegogo’s CEO about the category.
            It doesn’t mention me or the playbook.
          </p>
        </div>
        <div>
          <h4>This was a team effort</h4>
          <p>
            Skunkworks, sales, marketing and business intelligence all did the
            work. Rising demand for green products helped too, so the playbook
            can’t take all the credit.
          </p>
        </div>
      </div>

      <p className="meta">
        Sources: the 2021 category goals and 2020 baseline workbook, contact and
        promotion trackers, the Category Expansion playbook, the camera gear
        review, an April 5, 2022 team update, and Forbes. Timeline months come
        from file dates. Funds raised is money pledged to campaigns, not
        Indiegogo revenue.
      </p>
      <p className="meta">
        The Indiegogo name and logo are trademarks of their owner, shown to
        identify where I worked. This is my own case study, not one sponsored or
        endorsed by Indiegogo.
      </p>
      <p className="meta">
        Skunk logo credit: Lockheed Martin,{" "}
        <a href={source} target="_blank" rel="noreferrer">
          Missions Impossible: The Skunk Works Story
        </a>{" "}
        (April 7, 2016). Skunk Works® and the skunk logo are trademarks of
        Lockheed Martin. This case study is not affiliated with or endorsed by
        Lockheed Martin.
      </p>
    </details>
  );
}
