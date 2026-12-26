import { disclosure } from "../../lib/disclosure.ts";
import { useEffect, useState } from "preact/hooks";
import { maliceLoadStatus } from "../../data.ts";
import { richText } from "../../lib/text.ts";
import {
  activeEncounter,
  addMaliceSelection,
  allRelevantMaliceFeatures,
  autoPickMalice,
  ensureMaliceSelection,
  maliceDisclosure,
  lastMaliceRolls,
  maliceSelectionReady,
  openEditCustomMalice,
  openNewCustomMalice,
  openShareDialog,
  relevantMaliceGroups,
  removeMaliceSelection,
  retryMalice,
  rollMaliceFeature,
  sharedRollActive,
  useMaliceFeature,
} from "../../store.ts";
import type { EdgeState, FeatureEffect, MaliceFeature, MaliceGroup } from "../../types.ts";
import { rollPress } from "./EdgeMenu.tsx";
import {
  FeatureGlyph,
  iconGlyph,
  PayMalice,
  RollTally,
  rollSerial,
  TierMark,
} from "../Statblock.tsx";
import { PenLoop, PenTick } from "../Pen.tsx";
import { CaretIcon, CloseIcon, ExternalIcon, PencilIcon, PlusIcon, ShareIcon } from "../Icons.tsx";

export function costLabel(feature: MaliceFeature): string {
  return (feature.costText || String(feature.cost || "—")).replace(/\s*Malice/i, "");
}

export function MaliceEffect({
  feature,
  effect,
  effectIndex,
  interactive = true,
}: {
  feature: MaliceFeature;
  effect: FeatureEffect;
  effectIndex: number;
  interactive?: boolean;
}) {
  const tierKeys = (["tier1", "tier2", "tier3"] as const).filter((key) => effect[key]);
  const lastRoll = interactive
    ? lastMaliceRolls.value.get(`${feature.id}|${effectIndex}`)
    : undefined;
  return (
    <div class="malice-effect">
      {effect.effect ? <p dangerouslySetInnerHTML={{ __html: richText(effect.effect) }} /> : null}
      {tierKeys.length ? (
        <div class="malice-roll-line">
          {interactive ? (
            <button
              aria-busy={sharedRollActive.value}
              title={
                sharedRollActive.value
                  ? "Waiting for Connected Dice roll in Owlbear Rodeo…"
                  : "Roll — tap, or hold for edge/bane menu"
              }
              {...rollPress(
                (event) => rollMaliceFeature(feature.id, effectIndex, event),
                (edge: EdgeState) => rollMaliceFeature(feature.id, effectIndex, edge),
              )}
            >
              {sharedRollActive.value ? "Rolling…" : "Roll"}
            </button>
          ) : null}
          <strong>{effect.roll || "Power Roll"}</strong>
          {lastRoll ? <RollTally key={rollSerial(lastRoll)} roll={lastRoll} /> : null}
        </div>
      ) : null}
      {tierKeys.length ? (
        <div class="malice-tiers">
          {tierKeys.map((key, index) => (
            <div
              key={key}
              class={lastRoll?.tier === index + 1 ? "rolled-tier" : ""}
              aria-current={lastRoll?.tier === index + 1 ? "true" : undefined}
            >
              {lastRoll && lastRoll.tier === index + 1 ? (
                <PenLoop key={rollSerial(lastRoll)} seed={rollSerial(lastRoll)} />
              ) : null}
              <TierMark index={index} />
              <span dangerouslySetInnerHTML={{ __html: richText(effect[key]) }} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Read-only collapsible Malice entry used in PreviewDrawer to inspire while browsing. */
export function PersistentMaliceFeaturePreview({
  feature,
  scope,
}: {
  feature: MaliceFeature;
  scope: string;
}) {
  const { open, toggle } = disclosure(`malice-preview/${scope}/${feature.id}`);
  return <MaliceFeaturePreview feature={feature} expanded={open} onToggle={toggle} />;
}

export function MaliceFeaturePreview({
  feature,
  expanded,
  onToggle,
}: {
  feature: MaliceFeature;
  expanded: boolean;
  onToggle: () => void;
}) {
  const meta = [feature.distance, feature.target].filter(Boolean).join(" · ");
  return (
    <article class={`malice-card malice-card-readonly ${expanded ? "expanded" : "collapsed"}`}>
      <div class="malice-card-head malice-card-head-readonly">
        <span
          class="malice-cost malice-cost-static"
          title={feature.costText || `${feature.cost} Malice`}
        >
          {costLabel(feature)}
        </span>
        <button type="button" class="malice-toggle" aria-expanded={expanded} onClick={onToggle}>
          <strong>
            <FeatureGlyph glyph={iconGlyph(feature.icon)} />
            {feature.name}
            <CaretIcon class="malice-toggle-mark" />
          </strong>
        </button>
        {feature.isHomebrew && feature.homebrewId ? (
          <>
            <button
              type="button"
              class="icon-button"
              title="Edit custom Malice"
              aria-label={`Edit ${feature.name}`}
              onClick={() => openEditCustomMalice(feature.homebrewId!)}
            >
              <PencilIcon />
            </button>
            <button
              type="button"
              class="icon-button"
              title="Share custom Malice"
              aria-label={`Share ${feature.name}`}
              onClick={() => openShareDialog("malice", feature.homebrewId!)}
            >
              <ShareIcon />
            </button>
          </>
        ) : feature.source ? (
          <a
            href={feature.source}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${feature.name} on SteelCompendium`}
            title="Open on SteelCompendium"
          >
            <ExternalIcon />
          </a>
        ) : null}
      </div>
      {expanded ? (
        <div class="malice-card-body">
          {meta ? <div class="malice-meta">{meta}</div> : null}
          <div class="malice-copy">
            {feature.effects.map((effect, effectIndex) => (
              <MaliceEffect
                key={effectIndex}
                feature={feature}
                effect={effect}
                effectIndex={effectIndex}
                interactive={false}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function MaliceCard({ feature }: { feature: MaliceFeature }) {
  const { open: expanded, toggle } = maliceDisclosure(feature.id);
  const meta = [feature.distance, feature.target].filter(Boolean).join(" · ");
  return (
    <article class={`malice-card ${expanded ? "expanded" : "collapsed"}`}>
      <div class="malice-card-head">
        <PayMalice
          class="malice-cost"
          cost={feature.cost}
          label={costLabel(feature)}
          name={feature.name}
          onPay={() => useMaliceFeature(feature.id)}
        />
        <button class="malice-toggle" aria-expanded={expanded} onClick={toggle}>
          <strong>
            <FeatureGlyph glyph={iconGlyph(feature.icon)} />
            {feature.name}
            <CaretIcon class="malice-toggle-mark" />
          </strong>
        </button>
        <button
          class="malice-unpin"
          title="Remove from encounter Malice"
          aria-label={`Remove ${feature.name} from encounter Malice`}
          onClick={() => removeMaliceSelection(feature.id)}
        >
          <CloseIcon />
        </button>
        {feature.isHomebrew && feature.homebrewId ? (
          <>
            <button
              type="button"
              class="icon-button"
              title="Edit custom Malice"
              aria-label={`Edit ${feature.name}`}
              onClick={() => openEditCustomMalice(feature.homebrewId!)}
            >
              <PencilIcon />
            </button>
            <button
              type="button"
              class="icon-button"
              title="Share custom Malice"
              aria-label={`Share ${feature.name}`}
              onClick={() => openShareDialog("malice", feature.homebrewId!)}
            >
              <ShareIcon />
            </button>
          </>
        ) : feature.source ? (
          <a
            href={feature.source}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${feature.name} on SteelCompendium`}
            title="Open on SteelCompendium"
          >
            <ExternalIcon />
          </a>
        ) : null}
      </div>
      {expanded ? (
        <div class="malice-card-body">
          {meta ? <div class="malice-meta">{meta}</div> : null}
          <div class="malice-copy">
            {feature.effects.map((effect, effectIndex) => (
              <MaliceEffect
                key={effectIndex}
                feature={feature}
                effect={effect}
                effectIndex={effectIndex}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** Pick the encounter's opening set as soon as its statblocks are in. */
export function useMaliceAutoPick(groups: MaliceGroup[]) {
  const ready = maliceSelectionReady.value;
  useEffect(() => {
    if (ready) ensureMaliceSelection();
  }, [ready, groups]);
}

/** The encounter's chosen Malice features, in the order they were chosen. */
export function selectedMalice(groups: MaliceGroup[]): MaliceFeature[] {
  const byId = new Map(allRelevantMaliceFeatures(groups).map((feature) => [feature.id, feature]));
  return activeEncounter()
    .combat.selectedMaliceFeatureIds.map((id) => byId.get(id))
    .filter((feature): feature is MaliceFeature => feature !== undefined);
}

/** Why there is nothing to choose from yet, and the way on. */
function MaliceNotice({ groups }: { groups: MaliceGroup[] }) {
  const status = maliceLoadStatus.value;
  const ready = maliceSelectionReady.value;
  if (ready && groups.length) return null;
  return (
    <div class="malice-empty-bar">
      <span class="dock-loading" role="status">
        {status === "loading"
          ? "Loading official Malice…"
          : status === "failed"
            ? "Could not load official Malice."
            : !ready
              ? "Auto pick requires all encounter statblocks to be available."
              : "No matching Malice features found."}
      </span>
      {status === "failed" ? (
        <button type="button" class="secondary compact-button" onClick={retryMalice}>
          Retry Malice
        </button>
      ) : null}
    </div>
  );
}

/** One feature on the checklist: the line ticks it, the caret unfolds its rules. */
function PickRow({ feature, picked }: { feature: MaliceFeature; picked: boolean }) {
  const [open, setOpen] = useState(false);
  const meta = [feature.distance, feature.target].filter(Boolean).join(" · ");
  return (
    <li class={`malice-pick ${picked ? "picked" : ""}`}>
      <div class="malice-pick-line">
        <button
          type="button"
          role="checkbox"
          class="malice-pick-toggle"
          aria-checked={picked}
          aria-label={`${feature.name}, ${feature.costText || `${feature.cost} Malice`}`}
          onClick={() =>
            picked ? removeMaliceSelection(feature.id) : addMaliceSelection(feature.id)
          }
        >
          <span class="malice-pick-box">{picked ? <PenTick seed={feature.id} /> : null}</span>
          <span class="malice-pick-cost">{costLabel(feature)}</span>
          <span class="malice-pick-name">{feature.name}</span>
        </button>
        <button
          type="button"
          class="malice-pick-read"
          aria-expanded={open}
          aria-label={`Rules for ${feature.name}`}
          title={open ? "Close" : `Read ${feature.name}`}
          onClick={() => setOpen(!open)}
        >
          <CaretIcon />
        </button>
      </div>
      {open ? (
        <div class="malice-pick-rules">
          {meta ? <div class="malice-meta">{meta}</div> : null}
          <div class="malice-copy">
            {feature.effects.map((effect, index) => (
              <MaliceEffect
                key={index}
                feature={feature}
                effect={effect}
                effectIndex={index}
                interactive={false}
              />
            ))}
          </div>
          {feature.isHomebrew && feature.homebrewId ? (
            <div class="malice-pick-links">
              <button
                type="button"
                class="text-button"
                onClick={() => openEditCustomMalice(feature.homebrewId!)}
              >
                <PencilIcon />
                Edit
              </button>
              <button
                type="button"
                class="text-button"
                onClick={() => openShareDialog("malice", feature.homebrewId!)}
              >
                <ShareIcon />
                Share
              </button>
            </div>
          ) : feature.source ? (
            <div class="malice-pick-links">
              <a class="text-button" href={feature.source} target="_blank" rel="noreferrer">
                <ExternalIcon />
                SteelCompendium
              </a>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** The encounter's Malice as one checklist: every feature its creatures can
    use, ticked in place. Lines never move, so ticking one loses nothing. */
export function MalicePicker() {
  const groups = relevantMaliceGroups();
  useMaliceAutoPick(groups);
  const picked = new Set(activeEncounter().combat.selectedMaliceFeatureIds);
  // What makes these creatures themselves comes first, what everyone has last.
  const ordered = [
    ...groups.filter((group) => group.id !== "basic"),
    ...groups.filter((group) => group.id === "basic"),
  ];
  return (
    <div class="malice-picker">
      <div class="malice-picker-tools">
        {groups.length ? (
          <button
            type="button"
            class="secondary compact-button"
            disabled={!maliceSelectionReady.value}
            title="Choose a balanced 3–4 feature set"
            onClick={autoPickMalice}
          >
            Auto pick
          </button>
        ) : null}
        <button
          type="button"
          class="secondary compact-button malice-new-custom"
          title="Author a custom Malice feature and pick it for this encounter"
          onClick={() => openNewCustomMalice({ pinOnSave: true })}
        >
          <PlusIcon />
          <span>Custom Malice</span>
        </button>
      </div>
      <MaliceNotice groups={groups} />
      {ordered.length ? (
        <div class="malice-picker-groups">
          {ordered.map((group) => (
            <section key={group.id} aria-label={`${group.label} Malice`}>
              <h4>
                {group.label}
                {group.id === "basic" || group.borrowed ? <small>{group.subtitle}</small> : null}
              </h4>
              <ul>
                {group.features.map((feature) => (
                  <PickRow key={feature.id} feature={feature} picked={picked.has(feature.id)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The selected features as cards to read, pay and roll during the fight. */
export function MaliceDock() {
  const groups = relevantMaliceGroups();
  useMaliceAutoPick(groups);
  const selected = selectedMalice(groups);
  return (
    <>
      <MaliceNotice groups={groups} />
      {selected.length ? (
        <div class="malice-selected-grid">
          {selected.map((feature) => (
            <MaliceCard key={feature.id} feature={feature} />
          ))}
        </div>
      ) : groups.length ? (
        <div class="malice-selection-empty">No Malice features selected.</div>
      ) : null}
    </>
  );
}
