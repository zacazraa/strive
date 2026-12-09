import { useEffect, type RefObject } from "react";

/** While the next section slides up over a pinned one, lift the pinned
    section's words by the covered amount so they stay readable until the
    photograph itself is nearly gone. Sections opt in with `data-pin`, their
    words with `data-pin-words`; the covering element is the next sibling. */
export function usePinnedLift(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const main = root.current;
    if (!main) return;
    const pinned = Array.from(main.querySelectorAll<HTMLElement>("[data-pin]"));
    let frame = 0;
    const update = () => {
      frame = 0;
      const viewport = window.innerHeight;
      pinned.forEach((section) => {
        const cover = section.nextElementSibling as HTMLElement | null;
        const words = section.querySelector<HTMLElement>("[data-pin-words]");
        if (!cover || !words) { section.style.removeProperty("--lift"); return; }
        const bounds = section.getBoundingClientRect();
        const covered = Math.max(0, Math.min(bounds.bottom, viewport) - cover.getBoundingClientRect().top);
        // Stop below the top bar instead of sliding the words out of the photograph.
        const room = Math.max(0, words.offsetTop - 88);
        section.style.setProperty("--lift", `${Math.min(covered, room)}px`);
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [root]);
}
