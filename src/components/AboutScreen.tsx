import data from "../data/kb/destinations.json";
import type { KnowledgeBase } from "../types";
import { useRef } from "react";
import { backdropForPlace } from "../data/backdrops";
import { Link } from "./Link";
import { usePinnedLift } from "./usePinnedLift";
import { TopBar } from "./TopBar";
import { SiteFooter } from "./SiteFooter";

const places = (data as KnowledgeBase).places;
const countryCount = new Set(places.flatMap((place) => place.country.split(/\s*\/\s*/))).size;

const PANELS = [
  { place: "lower-to-middle-kolsai-lake-day-hike", title: "Three questions", text: "You choose Adventure, Peace or Culture, then one of two paths within it, then your departure airport and how far you are willing to travel. That is all we ask." },
  { place: "awaroa-inlet-abel-tasman", title: "A short, hand-built list", text: `Every place comes from one collection we maintain by hand: ${places.length} places across ${countryCount} countries today. Nothing is generated on the spot and nothing is added to fill a gap.` },
  { place: "ohrid-old-town", title: "Checked, with sources", text: "A place is published only after its access, safety, budget and seasonal details have been checked against named sources. Each place page lists those sources." },
];

export function AboutScreen() {
  const main = useRef<HTMLElement>(null);
  usePinnedLift(main);
  return (
    <div className="page">
      <TopBar overlay aside={<Link className="top-bar-link has-dot" to="/">Find a place</Link>} />
      <main className="about" ref={main}>
        {PANELS.map((panel, index) => {
          const backdrop = backdropForPlace(panel.place);
          return (
            <section className="category-panel" key={panel.title} data-pin>
              {backdrop && <img src={backdrop.src} alt="" loading={index === 0 ? undefined : "lazy"} />}
              <div className="category-panel-text" data-pin-words>
                {index === 0 && <h1 className="trail">How STRIVE works</h1>}
                <h2>{panel.title}</h2>
                <p>{panel.text}</p>
              </div>
              {backdrop && <p className="category-panel-credit">{backdrop.caption}</p>}
            </section>
          );
        })}

        <div className="about-notes">
          <section>
            <h2>Save what you like</h2>
            <p>Press Save on any place to keep it in your <Link className="text-link" to="/saved">saved places</Link>. The list is stored in this browser only. There is no account, and nothing about it is sent to us.</p>
          </section>
          <section>
            <h2>Estimates, not quotes</h2>
            <p>Flight times are rough estimates based on the distance from your airport to the nearest practical arrival airport, plus an allowance for connections. Budgets and transfer times are planning ranges. Confirm routes, prices and conditions before you book.</p>
          </section>
          <section>
            <h2>What STRIVE does not do</h2>
            <p>We do not sell flights, build itineraries or track live prices. The things to do on each page are suggestions, not a schedule.</p>
          </section>
          <Link className="btn" to="/">Find a place</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
