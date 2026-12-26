import { beforeEach, expect, it } from "vitest";
import { buildEncounterBundle, buildPackBundle } from "./lib/share.ts";
import {
  activeEncounter,
  activeParty,
  addPartyHero,
  createEncounter,
  deleteParty,
  heroRoster,
  leaveParty,
  lineupSinceLastFight,
  mutate,
  nextRound,
  previousRound,
  saveParty,
  selectEncounter,
  selectParty,
  state,
  takeLastLineup,
  toggleHeroAway,
  toggleHeroCondition,
  toggleHeroTurn,
  undoStep,
  updateParty,
} from "./store.ts";

const names = () => heroRoster(activeEncounter()).map((hero) => hero.name);
const member = (name: string) => activeParty()!.members.find((item) => item.name === name)!.id;
const write = (title: string, ...heroes: string[]) =>
  saveParty(
    title,
    heroes.map((name, seat) => ({ name, seat })),
  );
const inFight = (malice: number, round = 1) =>
  mutate((draft) => {
    draft.combat.active = true;
    draft.combat.round = round;
    draft.combat.malice = malice;
    draft.combat.instances = [
      {
        id: "i",
        sourcePath: "none",
        groupId: "",
        currentStamina: 10,
        maxStamina: 10,
        turns: 1,
        turnsTaken: 0,
        conditions: [],
        reactions: [],
        villainRounds: [],
      } as never,
    ];
  });

beforeEach(() => {
  mutate(() => {});
  state.value = { ...state.value, parties: [] };
  createEncounter();
  updateParty({ heroes: 5, level: 3, victories: 2, bonusMalice: 0 });
  leaveParty();
});

it("carries the number, level and Victories to the next encounter, not Bonus Malice", () => {
  updateParty({ heroes: 4, level: 3, victories: 2, bonusMalice: 6 });
  createEncounter();
  expect(activeEncounter().party).toEqual({ heroes: 4, level: 3, victories: 2, bonusMalice: 0 });
  expect(activeEncounter().partyId).toBeUndefined();
});

it("takes a missing hero out of this encounter and the ones made from it, not the rest", () => {
  write("Wednesday", "Ana", "Bram", "Cyl", "Dara", "Eno");
  const nextWeek = activeEncounter().id;
  createEncounter();
  toggleHeroCondition(1, "Slowed");
  toggleHeroAway(member("Bram"));
  expect(names()).toEqual(["Ana", "Cyl", "Dara", "Eno"]);
  const tomorrow = activeEncounter().id;
  createEncounter();
  expect(names()).not.toContain("Bram");
  selectEncounter(nextWeek);
  expect(activeEncounter().party.heroes).toBe(5);
  selectEncounter(tomorrow);
  toggleHeroAway(member("Bram"));
  expect(names()).toEqual(["Ana", "Bram", "Cyl", "Dara", "Eno"]);
  expect(heroRoster(activeEncounter())[1]!.conditions).toEqual(["Slowed"]);
});

it("offers the last fight's heroes to the next one the same evening, and only then", () => {
  write("Wednesday", "Ana", "Bram", "Cyl");
  const second = activeEncounter().id;
  createEncounter();
  const first = activeEncounter().id;
  expect(lineupSinceLastFight()).toBeNull();
  mutate((draft) => (draft.view = "combat"));
  inFight(2);
  toggleHeroAway(member("Bram"));
  selectEncounter(second);
  expect(lineupSinceLastFight()?.left.map((hero) => hero.name)).toEqual(["Bram"]);
  takeLastLineup();
  expect(names()).toEqual(["Ana", "Cyl"]);
  expect(lineupSinceLastFight()).toBeNull();
  toggleHeroAway(member("Bram"));
  toggleHeroAway(member("Cyl"));
  expect(lineupSinceLastFight()?.back.map((hero) => hero.name)).toEqual(["Cyl"]);
  const played = state.value.encounters.find((enc) => enc.id === first)!;
  played.playedAt = Date.now() - 24 * 60 * 60 * 1000;
  expect(lineupSinceLastFight()).toBeNull();
});

it("keeps someone here when the only hero present leaves the party", () => {
  write("Wednesday", "Ana", "Bram");
  toggleHeroAway(member("Ana"));
  const party = activeParty()!;
  saveParty("Wednesday", [{ id: member("Ana"), name: "Ana" }], party.id);
  expect(names()).toEqual(["Ana"]);
});

it("changes the opening Malice only while the fight hasn't begun", () => {
  write("Wednesday", "Ana", "Bram", "Cyl");
  inFight(6);
  toggleHeroAway(member("Ana"));
  expect(activeEncounter().combat.malice).toBe(5);
  mutate((draft) => (draft.combat.malice = 2));
  toggleHeroAway(member("Ana"));
  expect(activeEncounter().combat.malice).toBe(2);
});

it("takes back what a round brought even if someone left since, and keeps turns with their hero", () => {
  write("Wednesday", "Ana", "Bram", "Cyl");
  inFight(10);
  toggleHeroTurn(2);
  nextRound();
  expect(activeEncounter().combat.malice).toBe(15);
  toggleHeroAway(member("Ana"));
  previousRound();
  expect(activeEncounter().combat.malice).toBe(10);
  expect(heroRoster(activeEncounter()).map((hero) => [hero.name, hero.acted])).toEqual([
    ["Bram", false],
    ["Cyl", true],
  ]);
});

it("switches between parties at each one's level", () => {
  write("Wednesday", "Ana", "Bram");
  const wednesday = activeEncounter().partyId!;
  createEncounter();
  write("Thursday", "Finn", "Gil", "Hana");
  updateParty({ heroes: 9, level: 5, victories: 0, bonusMalice: 0 });
  expect(activeEncounter().party).toMatchObject({ heroes: 3, level: 5 });
  selectParty(wednesday);
  expect(activeEncounter().party).toMatchObject({ heroes: 2, level: 3, victories: 2 });
  expect(names()).toEqual(["Ana", "Bram"]);
  undoStep();
  expect(names()).toEqual(["Finn", "Gil", "Hana"]);
});

it("adds, names and renames heroes, and never sends the last one away", () => {
  write("", "Ana", "");
  expect(names()).toEqual(["Ana", "Hero 2"]);
  addPartyHero("");
  saveParty(
    "",
    activeParty()!.members.map((item) =>
      item.name === "Hero 2" ? { ...item, name: "Bram" } : item,
    ),
    activeParty()!.id,
  );
  expect(activeParty()!.members.map((item) => item.name)).toEqual(["Ana", "Bram", "Hero 3"]);
  for (const item of activeParty()!.members) toggleHeroAway(item.id);
  expect(activeEncounter().party.heroes).toBe(1);
});

it("falls back to a number when the party is dropped or deleted", () => {
  write("Wednesday", "Ana", "Bram", "Cyl");
  toggleHeroAway(member("Cyl"));
  const id = activeEncounter().partyId!;
  leaveParty();
  expect(activeEncounter().party.heroes).toBe(2);
  expect(state.value.parties).toHaveLength(1);
  selectParty(id);
  // Picked anew, everyone is expected.
  expect(activeEncounter().party.heroes).toBe(3);
  deleteParty(id);
  expect(activeEncounter().partyId).toBeUndefined();
  expect(activeEncounter().party.heroes).toBe(3);
});

it("makes no party of blank names", () => {
  write("", "", "");
  expect(state.value.parties).toEqual([]);
});

it("keeps the party out of shared encounters and in full backups", () => {
  write("Wednesday", "Ana");
  const shared = JSON.stringify(buildEncounterBundle(activeEncounter(), [], []));
  expect(shared).not.toContain("Ana");
  expect(shared).not.toContain("partyId");
  expect(shared).not.toContain("playedAt");
  expect(buildPackBundle(state.value, "homebrew").parties).toBeUndefined();
  expect(buildPackBundle(state.value, "all").parties?.[0]?.name).toBe("Wednesday");
});
