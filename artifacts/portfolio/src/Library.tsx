import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { trackEvent } from "./lib/analytics";
import { library } from "./library-data";

export default function Library() {
  const [active, setActive] = useState(0);
  const group = library[active];

  return (
    <details
      className="library"
      onToggle={(e) => {
        if (e.currentTarget.open) trackEvent("library_opened");
      }}
    >
      <summary>
        <h2>
          The full library
          <b />
        </h2>
        <Plus />
      </summary>
      <div className="tabs">
        {library.map((g, i) => (
          <button
            key={g.id}
            className={i === active ? "btn hot" : "btn"}
            aria-pressed={i === active}
            onClick={() => {
              if (i !== active)
                trackEvent("library_category_selected", { category: g.id });
              setActive(i);
            }}
          >
            {g.tab} ({g.items.length})
          </button>
        ))}
      </div>
      <ul>
        {group.items.map((item) => (
          <li key={item.title}>
            <div>
              <strong>{item.title}</strong>
              {item.kind && <span>{item.kind}</span>}
              {item.note && <p>{item.note}</p>}
            </div>
            <div className="links">
              {item.links.map((link) => (
                <a
                  key={link.label}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={link.label + ": " + item.title}
                  onClick={() =>
                    trackEvent("library_item_opened", {
                      item: item.title,
                      category: group.id,
                      link: link.label.toLowerCase(),
                    })
                  }
                >
                  {link.label}
                  <ArrowUpRight size={15} />
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
