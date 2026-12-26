import {
  activeEncounter,
  relevantMaliceGroups,
  retryMalice,
  useMaliceFeature,
} from "../../store.ts";
import { maliceLoadStatus } from "../../data.ts";
import { CaretIcon } from "../Icons.tsx";
import { FeatureGlyph, iconGlyph, PayMalice } from "../Statblock.tsx";
import {
  costLabel,
  MalicePicker,
  MaliceEffect,
  selectedMalice,
  useMaliceAutoPick,
} from "./MaliceDock.tsx";
import { useState } from "preact/hooks";

/** What is open under the strip: one feature to read and roll, or the whole
    Malice list to choose from. */
type Open = { kind: "feature"; id: string } | { kind: "choose"; encounterId: string } | null;

/** Malice in the Run list: the chosen features on one line, each a price to
    pay and a name to read. The returned parts sit on two rows of the strip. */
export function useMaliceStrip() {
  const groups = relevantMaliceGroups();
  useMaliceAutoPick(groups);
  const [open, setOpen] = useState<Open>(null);
  const features = selectedMalice(groups);
  const reading =
    open?.kind === "feature" ? features.find((feature) => feature.id === open.id) : undefined;
  const encounterId = activeEncounter().id;
  const choosing = open?.kind === "choose" && open.encounterId === encounterId;
  const status = maliceLoadStatus.value;

  const line = (
    <div class="malice-line" role="group" aria-label="Encounter Malice">
      <span class="ds-glyph malice-skull" aria-hidden="true">
        d
      </span>
      {/* While choosing, the prices step aside: ticking a feature would wrap
          this line and push the checklist from under the pointer. */}
      {choosing ? (
        <span class="malice-choosing">
          <strong>Encounter Malice</strong> {features.length} selected
        </span>
      ) : null}
      {(choosing ? [] : features).map((feature) => {
        const expanded = reading === feature;
        const short = feature.cost > activeEncounter().combat.malice;
        return (
          <span class={`malice-buy ${short ? "short" : ""}`} key={feature.id}>
            <PayMalice
              class="malice-cost"
              cost={feature.cost}
              label={costLabel(feature)}
              name={feature.name}
              onPay={() => useMaliceFeature(feature.id)}
            />
            <button
              class="malice-buy-name"
              aria-expanded={expanded}
              title={expanded ? "Close" : `Read ${feature.name}`}
              onClick={() => setOpen(expanded ? null : { kind: "feature", id: feature.id })}
            >
              {feature.name}
            </button>
          </span>
        );
      })}
      {status === "failed" ? (
        <button class="malice-choose" onClick={retryMalice}>
          Malice didn't load. Retry
        </button>
      ) : (
        <button
          key="choose"
          class={choosing ? "secondary compact-button" : "malice-choose"}
          aria-expanded={choosing}
          title="Choose this encounter's Malice features"
          onClick={() => setOpen(choosing ? null : { kind: "choose", encounterId })}
        >
          {choosing ? "Done" : features.length ? "Change" : "Choose Malice"}
          {choosing || features.length ? null : <CaretIcon />}
        </button>
      )}
    </div>
  );

  const meta = reading ? [reading.distance, reading.target].filter(Boolean).join(" · ") : "";
  const body = choosing ? (
    <div class="malice-dock-body">
      <MalicePicker />
    </div>
  ) : reading ? (
    <div class="malice-dock-body malice-reading">
      <h3>
        <FeatureGlyph glyph={iconGlyph(reading.icon)} />
        {reading.name}
        {meta ? <span class="malice-meta">{meta}</span> : null}
      </h3>
      <div class="malice-copy">
        {reading.effects.map((effect, index) => (
          <MaliceEffect key={index} feature={reading} effect={effect} effectIndex={index} />
        ))}
      </div>
    </div>
  ) : null;
  return { line, body };
}
