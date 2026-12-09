import type { ReactNode } from "react";
import { Link } from "./Link";
import { useSaved } from "../saved";

interface Props {
  /** Where the back link goes, and what it is called. */
  back?: { to: string; label: string };
  /** Short context on the right, such as the current step. */
  aside?: ReactNode;
  /** Sits over photography on the home screen instead of on a solid bar. */
  overlay?: boolean;
}

export function TopBar({ back, aside, overlay = false }: Props) {
  const savedCount = useSaved().length;
  return (
    <header className={`top-bar${overlay ? " is-overlay" : ""}`}>
      <div className="top-bar-side">
        {back && <Link className="top-bar-back" to={back.to}><span aria-hidden="true">←</span> {back.label}</Link>}
      </div>
      <Link className="top-bar-logo" to="/" aria-label="STRIVE home">
        <img src="/brand/strive-logo-cropped.png" alt="" />
      </Link>
      <div className="top-bar-side is-end">
        {aside ?? <>
          <Link className="top-bar-saved has-dot" to="/saved">Saved{savedCount > 0 && <span className="top-bar-count" aria-label={`${savedCount} saved`}>{savedCount}</span>}</Link>
          <Link className="top-bar-link has-dot" to="/about">How it works</Link>
        </>}
      </div>
    </header>
  );
}
