import { useState } from "preact/hooks";
import { partyMath } from "../../lib/rules.ts";
import { activeEncounter, activeParty, state } from "../../store.ts";
import { type PartyEditing, PartyNumbers, PartyRoster } from "../PartyRoster.tsx";

/** The strip belongs to one encounter: names half written for it don't follow
    to the next. */
export function PartyStrip() {
  return <Strip key={state.value.activeEncounterId} />;
}

function Strip() {
  const [editing, setEditing] = useState<PartyEditing>(null);
  const named = Boolean(activeParty() || editing);
  const values = partyMath(activeEncounter().party);
  return (
    <section class={`party-strip panel ${named ? "with-names" : ""}`}>
      <PartyRoster editing={editing} setEditing={setEditing} />
      <PartyNumbers heroes={!named} />
      <div class="party-metric">
        <small>One hero ES</small>
        <strong>{values.oneHeroES}</strong>
      </div>
      <div class="party-metric">
        <small>Party ES</small>
        <strong>{values.partyES}</strong>
      </div>
      <div class="party-metric party-metric-malice">
        <small>Round 1 Malice</small>
        <strong>{values.roundOne}</strong>
      </div>
    </section>
  );
}
