import { Plus } from "lucide-react";
import { trackEvent } from "./lib/analytics";

const etchPreview = import.meta.env.BASE_URL + "images/etch-social-share.png";
const etchIdJourney = import.meta.env.BASE_URL + "images/etch-id-journey.png";

const researchFindings = [
  {
    role: "The owner",
    quote: "“It’s like zero, man.”",
    detail:
      "Quotes lived in Excel, there was no shared CRM, and inventory sat in a third-party tool. Using it for quotes would have exposed client and pricing data.",
  },
  {
    role: "The sales rep",
    quote: "“The more of those we could combine into our CRM would be ideal.”",
    detail:
      "They wanted to walk the showroom with a customer and send an invoice from their phone within minutes.",
  },
  {
    role: "The purchasing manager",
    quote: "“That would help me a lot, to be honest.”",
    detail:
      "They kept container tracking in a spreadsheet, documents in order folders, checked carrier sites weekly, then re-entered the details when stone arrived.",
  },
  {
    role: "The inventory and payments lead",
    quote:
      "“Sales looks at material, and they don’t know whether it’s accurate or not.”",
    detail:
      "Forklift moves arrived as chat photos. A missed message or typo left inventory wrong, so sales could not trust what they saw.",
  },
];

const saleSteps = [
  ["Excel", "Build the order and send it to the customer"],
  ["Payment tool", "Send a separate link for the deposit or full amount"],
  ["Screenshot", "Capture the receipt after payment"],
  ["Email", "Attach the receipt, order, slab locations, and packing list"],
  ["Manual check", "Wait for a colleague to confirm the price and approve"],
  ["Handoff", "Arrange delivery or pickup"],
];

const productFlow = [
  {
    title: "Data integrity",
    detail:
      "Upload any document, whether from Customs or issued to clients. Claude Vision reads it with 95%+ accuracy and turns it into structured data for a human in the middle to confirm ahead of entry.",
  },
  {
    title: "Track the shipment",
    detail:
      "Move orders through approval, sea, port, customs, and the road to the warehouse.",
  },
  {
    title: "Place each slab",
    detail:
      "Assign a slab ID on arrival, then record its location at each site.",
  },
  {
    title: "Set a starting price",
    detail:
      "Price by bundle or slab, starting from cost and the company’s standard markup.",
  },
  {
    title: "Quote available stock",
    detail: "Show only slabs marked available, and put overdue work first.",
  },
];

const scopeChanges = [
  {
    title: "Material cost was not landed cost",
    detail:
      "The purchasing manager flagged freight and tariffs. Full landed cost went onto the build list.",
  },
  {
    title: "They needed slabs, not just bundles",
    detail:
      "By the December demo, a packing list mapped each slab to its order.",
  },
  {
    title: "Their work starts before the invoice",
    detail:
      "They open an order while booking the container, so container building went onto the build list.",
  },
  {
    title: "Aging orders needed to surface",
    detail:
      "Paid material should leave within 30 days. The December demo put overdue work first.",
  },
  {
    title: "Showroom invoicing was still a request",
    detail:
      "The quote builder was part of the December demo. Sending an invoice by phone had not yet been shown working.",
  },
  {
    title: "Location updates were getting lost",
    detail:
      "The design replaces chat photos with a slab scan and a recorded move.",
  },
];

export default function EtchCaseStudy() {
  return (
    <details
      className="case case-etch"
      onToggle={(event) => {
        if (event.currentTarget.open)
          trackEvent("case_study_opened", { study: "etch_stone_erp" });
      }}
    >
      <summary>
        <img
          src={etchPreview}
          alt="Etch logo with the tagline Your business, unsiloed"
        />
        <span>Etch, an Operating System for the natural stone industry</span>
        <Plus aria-hidden="true" />
      </summary>

      <div className="etch-content">
        <p className="meta">
          Stacy Bradford · Texas Counter Fitters
          <br />
          Work began May 2025 · Status as of January 2026
        </p>

        <div className="split etch-intro">
          <div>
            <h3>One Inventory Item. One etchID.</h3>
            <p>
              Knowing that I've been mentored by a founding member of{" "}
              <a
                href="https://salesforce.com/"
                target="_blank"
                rel="noreferrer"
                onClick={() =>
                  trackEvent("outbound_link_clicked", {
                    link: "Salesforce",
                    domain: "salesforce.com",
                  })
                }
              >
                Salesforce
              </a>
              's sales team - Texas Counter Fitters retained me in the spring of
              2025 to build a CRM. The problem was - I had never been in a
              natural stone shop before, but if I had - one can tell you that
              they would all be different. I say that because every organization
              within the natural stone industry uses a different set of
              internal identifiers for record keeping. Taxonomical islandry the
              industry is, but with etchIDs - it doesn't have to be. Just like
              the problems described below.
            </p>
          </div>

          <figure className="etch-id-visual">
            <img
              src={etchIdJourney}
              alt="Diagram showing how one stone ID connects its order, stone, bundle, and slab"
            />
          </figure>
        </div>

        <div className="etch-metrics" aria-label="Reported process baseline">
          <article>
            <strong>97</strong>
            <span>
              purchase orders in 2025, tracked in one person’s spreadsheet by
              early October
            </span>
          </article>
          <article>
            <strong>3+ months</strong>
            <span>from finding a stone to its arrival in Houston</span>
          </article>
          <article>
            <strong>20+ min</strong>
            <span>of typing to enter a single container</span>
          </article>
        </div>

        <h3>Four people, four versions of the same problem</h3>
        <div className="etch-stakeholders">
          {researchFindings.map((finding) => (
            <blockquote key={finding.role}>
              <small>{finding.role}</small>
              <p className="etch-quote">{finding.quote}</p>
              <p>{finding.detail}</p>
            </blockquote>
          ))}
        </div>

        <h3>What one sale took</h3>
        <p>
          The sales rep walked through a sale where the order, payment, and slab
          location never sat in the same place.
        </p>
        <ol className="etch-flow">
          {saleSteps.map(([tool, action], index) => (
            <li key={tool}>
              <small>
                0{index + 1} / {tool}
              </small>
              <p>{action}</p>
            </li>
          ))}
        </ol>

        <h3>Designed a business OS by standardizing the product journey</h3>
        <p>
          Standardizing the product journey with a repeatable process empowers
          the crossfunctional synchronization of <i>teams</i> not silos.
        </p>
        <div className="etch-capabilities">
          {productFlow.map((step) => (
            <article key={step.title}>
              <h4>{step.title}</h4>
              <p>{step.detail}</p>
            </article>
          ))}
        </div>

        <h3>What users asked for, and where it went</h3>
        <div className="etch-feedback">
          {scopeChanges.map((change) => (
            <article key={change.title}>
              <h4>{change.title}</h4>
              <p>{change.detail}</p>
            </article>
          ))}
        </div>

        <h3>Status at the January 2026 review</h3>
        <p>
          Etch was still in development, not yet in daily use. The plan was a
          small internal pilot with purchasing, sales, and operations before any
          public launch.
        </p>
        <div className="etch-status">
          <article>
            <h4>Shown working in demos</h4>
            <ul>
              <li>
                Invoice and packing-list reading above 90% confidence, with a
                person checking the results
              </li>
              <li>Order tracking from supplier to warehouse</li>
              <li>Slab IDs, locations, and stock by site</li>
              <li>Quote builder and payments dashboard</li>
            </ul>
          </article>
          <article>
            <h4>Designed or still to finish</h4>
            <ul>
              <li>Reading documents from every supplier</li>
              <li>Including freight and tariffs in the price</li>
              <li>Slab scanning and container building</li>
              <li>Customer inventory page with an AI assistant</li>
            </ul>
          </article>
        </div>

        <blockquote className="etch-takeaway">
          The owner and sales rep wanted faster quotes. Purchasing and inventory
          showed why those quotes could not be trusted yet. Etch had to solve
          both.
        </blockquote>

        <p className="meta">
          Based on recorded team calls, mostly from May 2025 through January
          2026. Figures are what people reported on those calls. An early
          prototype by the owner and a colleague came before this build.
        </p>
      </div>
    </details>
  );
}
