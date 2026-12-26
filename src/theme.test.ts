import { afterEach, beforeEach, expect, it, vi } from "vitest";

let saved: Map<string, string>;
let dark: boolean;
let systemChanged: () => void;
const root = { dataset: {} as Record<string, string> };

beforeEach(() => {
  vi.resetModules();
  saved = new Map();
  dark = false;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
  vi.stubGlobal("window", {
    matchMedia: () => ({
      get matches() {
        return dark;
      },
      addEventListener: (_: string, listener: () => void) => (systemChanged = listener),
    }),
  });
  vi.stubGlobal("document", { documentElement: root });
  vi.stubGlobal("requestAnimationFrame", () => 0);
});
afterEach(() => vi.unstubAllGlobals());

function setSystemDark(next: boolean) {
  dark = next;
  systemChanged();
}

it("follows the system by default, also when it changes", async () => {
  const { pageChoice } = await import("./theme.ts");
  expect(pageChoice.value).toBe("system");
  expect(root.dataset["theme"]).toBe("day");
  setSystemDark(true);
  expect(root.dataset["theme"]).toBe("night");
});

it("keeps a picked page until System is picked again", async () => {
  saved.set("malice-menagerie:page", "day");
  const { setPageChoice } = await import("./theme.ts");
  setSystemDark(true);
  expect(root.dataset["theme"]).toBe("day");
  setPageChoice("system");
  expect(root.dataset["theme"]).toBe("night");
  expect(saved.get("malice-menagerie:page")).toBe("system");
});
