import type { Encounter, Hero } from "../types.ts";
import type { HeroTurnsRequest, TurnToken } from "../../shared/obr/protocol.ts";

/* Hero turns and the players' own tokens in Rings follow each other, matched
   by name: hero names carry from fight to fight, token ids don't outlive a
   scene. Only the turn is ever written to a token Malice didn't send. */

const fold = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

const answersTo = (token: TurnToken, name: string) =>
  token.names.some((candidate) => fold(candidate) === name);

/** How many tokens in Rings carry this hero's name. Only exactly one is a
    match: guessing would tick the wrong hero in the middle of a fight. */
export function tokensNamed(name: string, tokens: readonly TurnToken[]): number {
  const wanted = fold(name);
  return wanted ? tokens.filter((token) => answersTo(token, wanted)).length : 0;
}

/** The shown heroes with the one token each is matched to. */
export function matchHeroes(
  encounter: Encounter,
  tokens: readonly TurnToken[],
): { hero: Hero; token: TurnToken }[] {
  const heroes = (encounter.heroes ?? []).slice(0, encounter.party.heroes);
  return tokens.flatMap((token) => {
    const named = heroes.filter((hero) => hero.name && answersTo(token, fold(hero.name)));
    const [hero] = named;
    return hero && named.length === 1 && tokensNamed(hero.name, tokens) === 1
      ? [{ hero, token }]
      : [];
  });
}

/** Passes on changes in either direction, never whole states: neither side
    knows better on first sight, and a fight just opened in Malice shouldn't
    take over turns left from the last one. Whatever Malice still has to send
    wins over what Rings reports meanwhile. */
export function createHeroTurnSync() {
  /** Whether each token's turn is spent, as last reported or written. */
  const seen = new Map<string, boolean>();
  /** What the matched hero looked like, by token. A new round counts as a
      change, so a turn left spent in Rings is given back with it. */
  const known = new Map<string, string>();
  /** Tokens with some of several turns used: a new round restores those too. */
  const partial = new Set<string>();
  const pending = new Map<string, boolean>();
  let sending = new Map<string, boolean>();

  return {
    /** Takes in Rings' report and says which heroes to change. */
    receive(encounter: Encounter, tokens: readonly TurnToken[]) {
      const present = new Set(tokens.map((token) => token.tokenId));
      for (const id of pending.keys()) if (!present.has(id)) pending.delete(id);
      const changed = new Set<string>();
      for (const token of tokens) {
        const id = token.tokenId;
        if (pending.has(id) || sending.has(id)) continue;
        const spent = token.turnsTaken >= token.turns;
        if (seen.has(id) && seen.get(id) !== spent) changed.add(id);
        seen.set(id, spent);
        if (!spent && token.turnsTaken > 0) partial.add(id);
        else partial.delete(id);
      }
      return matchHeroes(encounter, tokens).flatMap(({ hero, token }) => {
        const acted = seen.get(token.tokenId)!;
        return changed.has(token.tokenId) && hero.acted !== acted ? [{ hero, acted }] : [];
      });
    },
    /** Queues what changed in Malice. True when there is something to send. */
    collect(encounter: Encounter, tokens: readonly TurnToken[]): boolean {
      for (const { hero, token } of matchHeroes(encounter, tokens)) {
        const id = token.tokenId;
        const now = JSON.stringify([encounter.id, encounter.combat.round, hero.acted]);
        const before = known.get(id);
        known.set(id, now);
        if (before === undefined || before === now) continue;
        // Another encounter's heroes are first seen, not changed.
        const [fight, round] = JSON.parse(before) as [string, number];
        if (fight !== encounter.id) continue;
        const refresh = round !== encounter.combat.round && !hero.acted && partial.has(id);
        if (!refresh && (sending.get(id) ?? seen.get(id)) === hero.acted) pending.delete(id);
        else pending.set(id, hero.acted);
      }
      return pending.size > 0;
    },
    /** The next batch, or null when one is out or there's nothing to send. */
    take(): HeroTurnsRequest["turns"] | null {
      if (sending.size || !pending.size) return null;
      sending = new Map(pending);
      pending.clear();
      return [...sending].map(([tokenId, spent]) => ({ tokenId, spent }));
    },
    sent(): void {
      for (const [id, spent] of sending) {
        seen.set(id, spent);
        partial.delete(id);
      }
      sending = new Map();
    },
    /** Queue the batch again, except where a newer change took its place. */
    failed(retry: boolean): void {
      if (retry) for (const [id, spent] of sending) if (!pending.has(id)) pending.set(id, spent);
      sending = new Map();
    },
    /** Hero tracking or Rings sync is off: start from first sight next time. */
    forget(): void {
      known.clear();
      pending.clear();
    },
  };
}
