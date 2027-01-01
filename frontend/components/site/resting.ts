const later = (run: () => void) => {
  // Safari does not know when it has nothing to do
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 500 });
  else window.setTimeout(run, 150);
};

/**
 * The height of a section with the class `rests` is a guess until the browser has placed the section once. This places one
 * after the other while there is nothing else to do. Then the page knows its length: the scroll bar stays calm, and a jump
 * to the end arrives there.
 */
export function measureResting() {
  const waiting = new Set<HTMLElement>();
  let busy = false;
  let gone = false;
  let width = window.innerWidth;

  const next = () => {
    const [section] = waiting;
    busy = !gone && section !== undefined;
    if (gone || !section) return;
    waiting.delete(section);
    const { top, bottom } = section.getBoundingClientRect();
    const onScreen = bottom > 0 && top < window.innerHeight;
    // When something above the visible part grows, Safari does not hold that part in its place
    if (onScreen || (top < 0 && !CSS.supports("overflow-anchor", "auto"))) return next();
    section.style.contentVisibility = "visible";
    // The browser remembers the height with the next picture
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        section.style.contentVisibility = "";
        later(next);
      }),
    );
  };

  const add = (part: ParentNode) => {
    for (const section of part.querySelectorAll<HTMLElement>(".rests")) waiting.add(section);
    if (busy || !waiting.size) return;
    busy = true;
    later(next);
  };
  const resized = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    add(document);
  };
  window.addEventListener("resize", resized);
  return {
    add,
    stop() {
      gone = true;
      window.removeEventListener("resize", resized);
    },
  };
}
