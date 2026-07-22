interface Props {
  className?: string;
}

export function SiteFooter({ className = "" }: Props) {
  return (
    <footer className={`site-footer ${className}`.trim()}>
      <div className="results-footer-main">
        <section className="footer-brand" aria-label="STRIVE">
          <img src="/brand/strive-logo-cropped.png" alt="STRIVE" />
          <p>Copyright ©2026 STRIVE.<br />All rights reserved.</p>
        </section>

        <section className="footer-signup">
          <h2>GO SOMEWHERE DIFFERENT</h2>
          <p>New places, quietly added.</p>
          <p className="footer-note">Newsletter coming soon.</p>
        </section>

        <button className="footer-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          TOP <span>↑</span>
        </button>
      </div>

      <div className="results-footer-bottom">
        <div className="footer-links" aria-label="Website links">
          {['ABOUT', 'METHOD', 'CONTACT', 'TERMS'].map((item) => <span key={item}>{item}</span>)}
        </div>
        <div className="footer-social" aria-label="Social links">
          <span>INSTAGRAM</span><span>PINTEREST</span><span>TIKTOK</span>
        </div>
        <span className="footer-locale">ENGLISH (USD)</span>
      </div>
    </footer>
  );
}
