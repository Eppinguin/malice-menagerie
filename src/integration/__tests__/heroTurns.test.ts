import { expect, it } from "vitest";
import type { Encounter } from "../../types.ts";
import type { TurnToken } from "../../../shared/obr/protocol.ts";
import { createHeroTurnSync, matchHeroes, tokensNamed } from "../heroTurns.ts";

const token = (tokenId: string, names: string[], turnsTaken = 0, turns = 1): TurnToken => ({
  tokenId,
  names,
  turns,
  turnsTaken,
});
const party = (names: string[], heroes = names.length) =>
  ({
    id: "enc",
    combat: { round: 1 },
    party: { heroes, level: 1, victories: 0, bonusMalice: 0 },
    heroes: names.map((name) => ({ name, acted: false, conditions: [] })),
  }) as unknown as Encounter;

it("matches the whole name or label, whatever its case and spacing, and never guesses", () => {
  const tokens = [token("1", ["elf_ranger_03", "Ash  Thornwood"]), token("2", ["ASH"])];
  expect(tokensNamed("ash", tokens)).toBe(1);
  expect(tokensNamed(" ash thornwood ", tokens)).toBe(1);
  expect(tokensNamed("Thornwood", tokens)).toBe(0);
  expect(tokensNamed("", tokens)).toBe(0);
  expect(tokensNamed("Ash", [...tokens, token("3", ["Ash"])])).toBe(2);
});

it("matches nobody for two tokens, two heroes, or a seat past the party", () => {
  const ash = token("1", ["Ash"]);
  expect(matchHeroes(party(["Ash", "Mira"]), [ash])).toHaveLength(1);
  expect(matchHeroes(party(["Ash"]), [ash, token("2", ["ash"])])).toEqual([]);
  expect(matchHeroes(party(["Ash", "ash"]), [ash])).toEqual([]);
  expect(matchHeroes(party(["Mira", "Ash"], 1), [ash])).toEqual([]);
});

it("notes both sides at first sight and passes on only changes", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash"]);
  expect(sync.receive(enc, [token("1", ["Ash"], 1)])).toEqual([]);
  expect(sync.collect(enc, [token("1", ["Ash"], 1)])).toBe(false);
  expect(sync.receive(enc, [token("1", ["Ash"], 0)])).toEqual([]);
  expect(sync.receive(enc, [token("1", ["Ash"], 1)])).toEqual([
    { hero: enc.heroes![0], acted: true },
  ]);
  // Applying Rings' change isn't a change to send back.
  enc.heroes![0]!.acted = true;
  expect(sync.collect(enc, [token("1", ["Ash"], 1)])).toBe(false);
});

it("counts a hero as acted only when every turn is spent", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash"]);
  sync.receive(enc, [token("1", ["Ash"], 0, 2)]);
  expect(sync.receive(enc, [token("1", ["Ash"], 1, 2)])).toEqual([]);
  expect(sync.receive(enc, [token("1", ["Ash"], 2, 2)])).toHaveLength(1);
});

it("sends one batch at a time and the last of quick ticks wins over an older report", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash"]);
  const [ash] = enc.heroes!;
  const fresh = [token("1", ["Ash"], 0)];
  sync.receive(enc, fresh);
  sync.collect(enc, fresh);
  ash!.acted = true;
  expect(sync.collect(enc, fresh)).toBe(true);
  expect(sync.take()).toEqual([{ tokenId: "1", spent: true }]);
  // A report from before our write must not undo the tick.
  expect(sync.receive(enc, fresh)).toEqual([]);
  ash!.acted = false;
  expect(sync.collect(enc, fresh)).toBe(true);
  expect(sync.take()).toBeNull();
  // Nor may the first tick, reported back, undo the second.
  expect(sync.receive(enc, [token("1", ["Ash"], 1)])).toEqual([]);
  sync.sent();
  expect(sync.take()).toEqual([{ tokenId: "1", spent: false }]);
  sync.sent();
  expect(sync.take()).toBeNull();
});

it("sends nothing when a tick is taken back before it left", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash"]);
  const tokens = [token("1", ["Ash"])];
  sync.receive(enc, tokens);
  sync.collect(enc, tokens);
  enc.heroes![0]!.acted = true;
  sync.collect(enc, tokens);
  enc.heroes![0]!.acted = false;
  expect(sync.collect(enc, tokens)).toBe(false);
});

it("gives back spent and partly spent turns with a new round, but not for another fight", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash", "Mira", "Jorn"]);
  const tokens = [token("1", ["Ash"], 1), token("2", ["Mira"], 1, 2), token("3", ["Jorn"])];
  sync.receive(enc, tokens);
  sync.collect(enc, tokens);
  const other = { ...party(["Ash", "Mira", "Jorn"]), id: "other" };
  expect(sync.collect(other, tokens)).toBe(false);
  sync.collect(enc, tokens);
  enc.combat.round = 2;
  expect(sync.collect(enc, tokens)).toBe(true);
  expect(sync.take()).toEqual([
    { tokenId: "1", spent: false },
    { tokenId: "2", spent: false },
  ]);
});

it("queues a failed batch again unless a newer tick replaced it", () => {
  const sync = createHeroTurnSync();
  const enc = party(["Ash"]);
  const tokens = [token("1", ["Ash"])];
  sync.receive(enc, tokens);
  sync.collect(enc, tokens);
  enc.heroes![0]!.acted = true;
  sync.collect(enc, tokens);
  sync.take();
  sync.failed(true);
  expect(sync.take()).toEqual([{ tokenId: "1", spent: true }]);
  sync.failed(false);
  expect(sync.take()).toBeNull();
});
