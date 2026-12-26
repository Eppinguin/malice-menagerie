import { isRecord } from "../types.ts";
import type { Encounter, Hero, PartyMember, SavedParty } from "../types.ts";
import { clampInt } from "./text.ts";

/* A saved party is a list of names. Encounters point at one and say for
   themselves who is here, at what level: tomorrow's fight can be planned
   without someone who is back next week. */

export const MAX_HEROES = 12;

export const partyOf = (enc: Encounter, parties: readonly SavedParty[]): SavedParty | undefined =>
  enc.partyId ? parties.find((party) => party.id === enc.partyId) : undefined;

export const heroesHere = (enc: Encounter, party: SavedParty): PartyMember[] =>
  party.members.filter((member) => !enc.away?.includes(member.id));

export const heroesAway = (enc: Encounter, party: SavedParty): PartyMember[] =>
  party.members.filter((member) => enc.away?.includes(member.id));

/** "Ana", "Ana and Bram", "Ana, Bram and Cyl". */
export const listNames = (members: readonly { name: string }[]): string => {
  const names = members.map((member) => member.name);
  const last = names.pop() ?? "";
  return names.length ? `${names.join(", ")} and ${last}` : last;
};

/** A session's length: fights further apart are different evenings. */
const SAME_EVENING_MS = 12 * 60 * 60 * 1000;

export interface LineupChange {
  /** Here now, away in the last fight. */
  left: PartyMember[];
  /** Away now, in the last fight. */
  back: PartyMember[];
  /** Everyone away in the last fight. */
  away: string[];
}

/** How the heroes differ from the fight this party last played this evening. */
export function lineupChange(
  enc: Encounter,
  party: SavedParty,
  encounters: readonly Encounter[],
  now: number,
): LineupChange | null {
  const [last] = encounters
    .filter(
      (other) =>
        other.id !== enc.id &&
        other.partyId === party.id &&
        now - (other.playedAt ?? 0) < SAME_EVENING_MS,
    )
    .sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0));
  if (!last) return null;
  const then = new Set(heroesAway(last, party).map((member) => member.id));
  const left = heroesHere(enc, party).filter((member) => then.has(member.id));
  const back = heroesAway(enc, party).filter((member) => !then.has(member.id));
  return left.length || back.length ? { left, back, away: [...then] } : null;
}

/** "Wednesday", or its heroes while the party has no name of its own. */
export function partyLabel(party: SavedParty): string {
  if (party.name) return party.name;
  const names = party.members.map((member) => member.name);
  return names.length > 3
    ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`
    : names.join(", ");
}

/** The first "Hero N" nobody in the party is called yet. */
export function spareHeroName(taken: readonly { name: string }[], from = taken.length + 1): string {
  const used = new Set(taken.map((member) => member.name.trim().toLowerCase()));
  let n = from;
  while (used.has(`hero ${n}`)) n += 1;
  return `Hero ${n}`;
}

/** The same heroes, fresh for a new fight. */
export function restedHeroes(heroes: Hero[]): Hero[] {
  return heroes.map(({ id, name }) => ({
    ...(id ? { id } : {}),
    name,
    acted: false,
    conditions: [],
  }));
}

/** Seat an encounter's heroes from its party: those here first, so the seats
    past `party.heroes` are the ones who are away. They keep their turn and
    conditions for when they are back. */
export function seatHeroes(enc: Encounter, party: SavedParty): void {
  const known = new Map((enc.heroes ?? []).map((hero) => [hero.id, hero]));
  // Someone has to be here, even once everyone who was is off the party.
  if (enc.away && !heroesHere(enc, party).length) delete enc.away;
  const here = heroesHere(enc, party);
  const away = heroesAway(enc, party);
  if (away.length) enc.away = away.map((member) => member.id);
  else delete enc.away;
  enc.heroes = [...here, ...away].map(({ id, name }) => {
    const hero = known.get(id);
    return { id, name, acted: hero?.acted ?? false, conditions: hero?.conditions ?? [] };
  });
  enc.party.heroes = here.length;
}

/** Let go of a party that is gone, or no longer wanted: the count and the
    names stay as they are. */
export function unseatHeroes(enc: Encounter): void {
  delete enc.partyId;
  delete enc.away;
  for (const hero of enc.heroes ?? []) delete hero.id;
}

/** Rebuild a valid party from whatever was saved, or null without heroes. */
export function sanitizeParty(value: unknown): SavedParty | null {
  if (!isRecord(value) || typeof value["id"] !== "string" || !value["id"]) return null;
  const members: PartyMember[] = [];
  const seen = new Set<string>();
  for (const raw of Array.isArray(value["members"]) ? value["members"] : []) {
    if (!isRecord(raw) || members.length >= MAX_HEROES) continue;
    const id = raw["id"];
    if (typeof id !== "string" || !id || seen.has(id)) continue;
    seen.add(id);
    const name = typeof raw["name"] === "string" ? raw["name"].trim() : "";
    members.push({
      id,
      name: name || spareHeroName(members),
    });
  }
  if (!members.length) return null;
  return {
    id: value["id"],
    name: typeof value["name"] === "string" ? value["name"].trim() : "",
    members,
    level: clampInt(value["level"], 1, 10),
    victories: clampInt(value["victories"], 0, 20),
  };
}
