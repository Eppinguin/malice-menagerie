import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AppState } from "./types.ts";

let saved: Map<string, string>;
beforeEach(() => {
  vi.resetModules();
  saved = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

function otherTabSaves(change: (app: AppState) => void) {
  const [key, raw] = [...saved].find(([, value]) => value.includes('"encounters"'))!;
  const app = JSON.parse(raw) as AppState;
  change(app);
  saved.set(key, JSON.stringify(app));
}

it("follows another tab's changes without leaving its own page", async () => {
  const store = await import("./store.ts");
  store.createEncounter();
  const here = store.state.value.activeEncounterId;
  store.mutate((draft) => (draft.combat.malice = 1), { label: "Malice" });
  otherTabSaves((app) => {
    app.activeEncounterId = app.encounters.find((entry) => entry.id !== here)!.id;
    app.encounters.find((entry) => entry.id === here)!.combat.malice = 7;
  });
  store.followSavedState();
  expect(store.activeEncounter().id).toBe(here);
  expect(store.activeEncounter().combat.malice).toBe(7);
  // Undoing here must not take back what the other tab did.
  store.undoStep();
  expect(store.activeEncounter().combat.malice).toBe(7);
});

it("keeps its undo steps when the other tab only moved around", async () => {
  const store = await import("./store.ts");
  store.mutate((draft) => (draft.combat.malice = 4), { label: "Malice" });
  otherTabSaves((app) => {
    app.ui.search = "goblin";
  });
  store.followSavedState();
  expect(store.state.value.ui.search).toBe("");
  expect(store.canUndo.value).toBe(true);
});
