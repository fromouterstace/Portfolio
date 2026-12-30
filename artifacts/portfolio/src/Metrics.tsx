import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { trackEvent } from "./lib/analytics";
import { metricSets } from "./metrics-data";

const red = "#ff0000";
const onRequest = "Available upon request.";
const ivory = "#f4f2ea";
const short = (label: string) =>
  label.length > 24 ? label.slice(0, 23).trimEnd() + "…" : label;

export default function Metrics() {
  const [active, setActive] = useState(0);
  const set = metricSets[active];
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  const tooltip = (
    <Tooltip
      cursor={{ fill: "#ffffff10" }}
      contentStyle={{ background: "#14161c", border: "1px solid #ffffff30" }}
      itemStyle={{ color: ivory }}
      labelStyle={{ color: ivory }}
    />
  );
  // An array, not a fragment: Recharts does not see through React 19 fragments.
  const axes = [
    <CartesianGrid key="grid" stroke="#ffffff18" vertical={false} />,
    <XAxis
      key="x"
      dataKey="label"
      tickFormatter={short}
      interval={0}
      angle={-40}
      textAnchor="end"
      height={140}
      tick={{ fill: "#c5c4c9", fontSize: 11 }}
    />,
    <YAxis key="y" tick={{ fill: "#c5c4c9", fontSize: 12 }} width={40} />,
  ];
  const margin = { top: 24, right: 16, left: 40, bottom: 0 };

  return (
    <div className="wrap metrics">
      <small>04 / Performance &amp; Impact</small>
      <h2>
        Performance and Impact
        <b />
      </h2>
      <div className="tabs">
        {metricSets.map((s, i) => (
          <button
            key={s.id}
            className={i === active ? "btn hot" : "btn"}
            aria-pressed={i === active}
            onClick={() => {
              if (i !== active)
                trackEvent("metrics_view_selected", { view: s.id });
              setActive(i);
            }}
          >
            {s.tab}
          </button>
        ))}
      </div>
      <div className="chart-scroll">
        <div className={set.kind === "donut" ? "" : "chart-wide"}>
          <ResponsiveContainer width="100%" height={420}>
            {set.kind === "column" ? (
              <BarChart data={set.rows} margin={margin}>
                {axes}
                {tooltip}
                <Bar
                  dataKey="value"
                  fill={red}
                  maxBarSize={36}
                  isAnimationActive={animate}
                >
                  <LabelList dataKey="value" position="top" fill={ivory} />
                </Bar>
              </BarChart>
            ) : set.kind === "line" ? (
              <AreaChart data={set.rows} margin={margin}>
                {axes}
                {tooltip}
                <Area
                  dataKey="value"
                  type="monotone"
                  stroke={red}
                  strokeWidth={2}
                  fill={red}
                  fillOpacity={0.12}
                  isAnimationActive={animate}
                >
                  <LabelList
                    dataKey="value"
                    position="top"
                    offset={10}
                    fill={ivory}
                  />
                </Area>
              </AreaChart>
            ) : (
              <PieChart>
                <Pie
                  data={set.rows}
                  dataKey="value"
                  nameKey="label"
                  innerRadius="50%"
                  outerRadius="72%"
                  stroke="none"
                  label={({ value }) => "$" + value + "M+"}
                  isAnimationActive={animate}
                >
                  {set.rows.map((row, i) => (
                    <Cell key={row.label} fill={i ? red : ivory} />
                  ))}
                </Pie>
                {tooltip}
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
      <h3>References</h3>
      <ul className="refs">
        {set.rows.map((row) => (
          <li key={row.label}>
            <strong>{row.label}</strong>
            <span>
              {row.cites.map((c) =>
                "url" in c && c.url ? (
                  <a
                    key={c.text}
                    href={c.url}
                    onClick={() =>
                      trackEvent("metric_reference_clicked", {
                        view: set.id,
                        metric: row.label,
                      })
                    }
                    {...(c.url.startsWith("#")
                      ? {}
                      : { target: "_blank", rel: "noreferrer" })}
                  >
                    {c.text}
                  </a>
                ) : (
                  <em key={c.text}>
                    {c.text === "See Resume" ? (
                      <a href="#resume">{c.text}</a>
                    ) : c.text.endsWith(onRequest) ? (
                      <>
                        {c.text.slice(0, -onRequest.length)}
                        <a href="#contact">Available upon request</a>.
                      </>
                    ) : (
                      c.text
                    )}
                  </em>
                ),
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
