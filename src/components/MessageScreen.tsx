import type { ReactNode } from "react";
import { backdropForPlace } from "../data/backdrops";
import { TopBar } from "./TopBar";
import { SiteFooter } from "./SiteFooter";

interface Props {
  back?: { to: string; label: string };
  /** Loading states stay plain so a photograph does not flash past. */
  plain?: boolean;
  busy?: boolean;
  children: ReactNode;
}

/** A dead end still gets a photograph and one way forward. */
export function MessageScreen({ back, plain = false, busy, children }: Props) {
  const backdrop = plain ? null : backdropForPlace("zavratnica-bay");
  return (
    <div className="page">
      <TopBar overlay={!!backdrop} back={back} />
      <main className={`message-page${backdrop ? " has-photo" : ""}`} aria-busy={busy}>
        {backdrop && <img src={backdrop.src} alt="" />}
        <div className="message-page-text">{children}</div>
        {backdrop && <p className="category-panel-credit">{backdrop.caption}</p>}
      </main>
      <SiteFooter />
    </div>
  );
}
