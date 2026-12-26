import { showHeroToken } from "../../integration/controller.ts";
import { matchHeroes, tokensNamed } from "../../integration/heroTurns.ts";
import { activeSceneId, owlbearConnection, owlbearTurnTokens } from "../../integration/state.ts";
import { activeEncounter, openPartyNames } from "../../store.ts";
import { ShowTokenButtons } from "./TokenActions.tsx";

/** A sync comes and goes mid-fight; what's on the line stays through it. */
const isLinked = (status: string) => status === "connected" || status === "synchronizing";

/** Says why a named hero's turn isn't following Rings. Silent when it is, and
    whenever Rings isn't part of the game. */
export function HeroTokenNote({ name, seat }: { name: string; seat: number }) {
  const { status, settings } = owlbearConnection.value;
  const seen = owlbearTurnTokens.value;
  if (!name || !isLinked(status) || !settings?.ringsSync || !seen) return null;
  if (seen.sceneId !== activeSceneId()) return null;
  const count = tokensNamed(name, seen.tokens);
  if (count === 1) return null;
  return (
    <button
      type="button"
      class="list-hero-note"
      onClick={() => openPartyNames(seat)}
      title={
        count
          ? `${count} tokens in Rings are named ${name}. Give each its own name to follow the right one. Tap to change the hero's name.`
          : `No token in Rings is named ${name}. Name the token the same, or tap to change the hero's name.`
      }
    >
      {count ? `${count} tokens share this name` : "No token in Rings"}
    </button>
  );
}

/** Select and locate for the one token this hero is matched to. */
export function HeroShowToken({ seat, name }: { seat: number; name: string }) {
  const { status, settings } = owlbearConnection.value;
  const seen = owlbearTurnTokens.value;
  const encounter = activeEncounter();
  if (!isLinked(status) || !settings?.ringsSync || seen?.sceneId !== activeSceneId()) return null;
  const hero = encounter.heroes?.[seat];
  const match = matchHeroes(encounter, seen?.tokens ?? []).find((entry) => entry.hero === hero);
  if (!match) return null;
  return (
    <div class="list-hero-map">
      <ShowTokenButtons
        name={name}
        tokens={1}
        ready={status === "connected"}
        disabled={status !== "connected"}
        onShow={(action) => void showHeroToken(match.token.tokenId, action)}
      />
    </div>
  );
}
