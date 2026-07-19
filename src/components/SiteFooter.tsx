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
          <div className="footer-email" aria-label="Newsletter email placeholder">
            <span>Enter your email address</span><b>→</b>
          </div>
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
