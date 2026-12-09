import { Link } from "./Link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-brand">
        <img src="/brand/strive-logo-cropped.png" alt="STRIVE" />
        <p>A short list of researched places for adventure, peace and culture.</p>
      </div>
      <nav className="site-footer-nav" aria-label="Site">
        <Link to="/">Find a place</Link>
        <Link to="/saved">Saved places</Link>
        <Link to="/about">How it works</Link>
      </nav>
      <p className="site-footer-legal">© 2026 STRIVE. Travel times and budgets are planning estimates, not quotes.</p>
    </footer>
  );
}
