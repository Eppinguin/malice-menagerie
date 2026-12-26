import { signal } from "@preact/signals";

/** Day page (printed book) or night page (dark stock for dim rooms). */
export type PageTheme = "day" | "night";

/** What was picked in Settings. "system" keeps following the device, also while Malice is open. */
export type PageChoice = PageTheme | "system";

const KEY = "malice-menagerie:page";

function savedChoice(): PageChoice {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "day" || saved === "night") return saved;
  } catch {
    /* storage unavailable: follow the system */
  }
  return "system";
}

export const pageChoice = signal<PageChoice>(savedChoice());

const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)");

function resolved(): PageTheme {
  if (pageChoice.value !== "system") return pageChoice.value;
  return systemDark?.matches ? "night" : "day";
}

function apply(theme: PageTheme): void {
  document.documentElement.dataset.theme = theme;
  // Browser chrome takes the page stock, read from the role token once the
  // stylesheet has applied.
  requestAnimationFrame(() => {
    const page = getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
    if (page) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", page);
  });
}

apply(resolved());
systemDark?.addEventListener("change", () => apply(resolved()));

export function setPageChoice(next: PageChoice): void {
  pageChoice.value = next;
  apply(resolved());
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* non-persistent is fine */
  }
}
