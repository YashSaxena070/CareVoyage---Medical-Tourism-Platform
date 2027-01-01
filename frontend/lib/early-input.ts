type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

interface EarlyInput {
  fields: Map<Field, string>;
  form?: HTMLFormElement;
  button?: HTMLElement | null;
  late: number;
  end: () => void;
}

declare global {
  interface Window {
    earlyInput?: EarlyInput;
  }
}

/**
 * A page is visible before its scripts have started, on a slow connection for several seconds. Without help, the browser would send a form
 * by itself in that time and write every field, even a password, into the address. Text typed so far would disappear as soon as the page
 * starts. So the first script of every page holds a form back and remembers the text, and `passOnEarlyInput` hands both over.
 * If the page has not started after a while, `data-plain` shows everything that waits for its entrance (app/styles/motion.css).
 */
export const EARLY_INPUT_SCRIPT = `(() => {
  const early = { fields: new Map(), late: setTimeout(() => document.documentElement.setAttribute("data-plain", ""), 6000) };
  const typed = (e) => early.fields.set(e.target, e.target.value);
  const sent = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    early.form = e.target;
    early.button = e.submitter;
    if (e.submitter) e.submitter.style.opacity = "0.6";
  };
  const events = [["input", typed], ["change", typed], ["submit", sent]];
  for (const [type, handle] of events) addEventListener(type, handle, true);
  early.end = () => { for (const [type, handle] of events) removeEventListener(type, handle, true); };
  window.earlyInput = early;
})()`;

export function passOnEarlyInput() {
  const early = window.earlyInput;
  if (!early) return;
  delete window.earlyInput;
  clearTimeout(early.late);
  early.end();
  for (const [field, text] of early.fields) {
    if (!field.isConnected || ["file", "checkbox", "radio"].includes(field.type)) continue;
    // React ignores an event while the field holds the text it knows. So it learns that the field is empty, and then the text comes back.
    field.value = "";
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set?.call(field, text);
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  }
  if (early.button) early.button.style.opacity = "";
  if (early.form?.isConnected) early.form.requestSubmit();
}
