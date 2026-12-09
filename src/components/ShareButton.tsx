import { useEffect, useState } from "react";

/** Shares the page's own address: the system share sheet where there is one,
    otherwise a copied link. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      // Closing the share sheet rejects; that is not an error worth showing.
      try { await navigator.share({ title, url }); } catch { /* dismissed */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt("Copy this link", url); }
  };

  return (
    <button type="button" className="save-button" onClick={share} aria-live="polite">
      <svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11.5V2M5.5 5.2 9 1.8l3.5 3.4M3 9.5v6h12v-6" />
      </svg>
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
