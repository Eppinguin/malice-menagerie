import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  approvePendingPairing,
  cancelSharedRoll,
  cleanupOrphanTokens,
  defeatedMappings,
  disconnectOwlbear,
  forgetTrustedOrigin,
  orphanedMappings,
  owlbearBusy,
  owlbearConnection,
  owlbearLog,
  owlbearPendingApproval,
  owlbearSelectedInstanceId,
  owlbearStore,
  owlbearUnresolved,
  reconcileWithOwlbear,
  rejectPendingPairing,
  removeManualStatblock,
  renameOwlbearScene,
  restartReattachableMappings,
  retryConnectedDice,
  sendToOwlbear,
  setConnectedDiceGmOnly,
  setInverseSelection,
} from "../../integration/controller.ts";
import { encounterSyncSummary, mappingsFor } from "../../integration/identity.ts";
import { disclosureDetails } from "../../lib/disclosure.ts";
import type { ExtensionSettingsSummary, TokenMapping } from "../../../shared/obr/protocol.ts";
import { activeEncounter, sharedRollActive } from "../../store.ts";
import { PencilIcon } from "../Icons.tsx";
import { OwlbearConnectForm } from "./ConnectForm.tsx";
import { sendTokenPress } from "./SendMenu.tsx";
import { StatblockPicker } from "./StatblockPicker.tsx";

const CONDITION_SYNC: Record<string, string> = {
  off: "Off",
  marked: "Marked!",
  "token-labels": "Token Labels",
};

function diceSummary(settings: ExtensionSettingsSummary): string {
  if (!settings.diceEnabled) return "Off";
  if (settings.diceStatus === "connected") return settings.diceGmOnly ? "Private" : "Public";
  return settings.diceStatus === "connecting" ? "Connecting" : "Unavailable";
}

function PairingApproval() {
  const pending = owlbearPendingApproval.value;
  if (!pending) return null;
  return (
    <section class="owlbear-approval" role="alertdialog" aria-label="Confirm extension origin">
      <h3>Trust this extension?</h3>
      <p>
        An external extension at <code class="owlbear-origin">{pending.origin}</code> wants to pair
        with Malice Menagerie. Only approve if you installed this extension yourself.
      </p>
      <div class="owlbear-actions">
        <button type="button" class="primary" onClick={() => approvePendingPairing()}>
          Approve &amp; trust
        </button>
        <button type="button" class="secondary" onClick={() => rejectPendingPairing()}>
          Decline
        </button>
      </div>
    </section>
  );
}

/** The scene's name is the page's subject, with a pencil to rename it in place. */
function SceneHeading({ tally }: { tally: string }) {
  const scene = owlbearConnection.value.scene;
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    setRenaming(false);
  }, [scene?.sceneId]);

  useEffect(() => {
    if (renaming) inputRef.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      renameRef.current?.focus();
    }
  }, [renaming]);

  if (!scene?.sceneReady) {
    return <p class="settings-note">Open a scene in Owlbear Rodeo before sending tokens.</p>;
  }
  const finish = () => {
    restoreFocus.current = true;
    setRenaming(false);
  };
  if (renaming) {
    return (
      <form
        class="owlbear-scene-edit"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            finish();
          }
        }}
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          const ok = await renameOwlbearScene(draft);
          setSaving(false);
          if (ok) finish();
        }}
      >
        <input
          ref={inputRef}
          type="text"
          maxLength={80}
          value={draft}
          disabled={saving}
          placeholder="Scene nickname (blank to reset)"
          aria-label="Scene nickname"
          onInput={(event) => setDraft(event.currentTarget.value)}
        />
        <button class="secondary compact-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button class="text-button" type="button" disabled={saving} onClick={finish}>
          Cancel
        </button>
      </form>
    );
  }
  return (
    <div class="owlbear-scene">
      <div class="owlbear-scene-name">
        <h3>{scene.label || "Untitled scene"}</h3>
        <button
          ref={renameRef}
          class="icon-button"
          type="button"
          aria-label="Rename scene"
          title="Rename scene"
          onClick={() => {
            const current = scene.label ?? "";
            setDraft(current.startsWith("Owlbear scene ") ? "" : current);
            setRenaming(true);
          }}
        >
          <PencilIcon />
        </button>
      </div>
      <p class="settings-note">{tally}</p>
    </div>
  );
}

function TokenCleanup({
  title,
  note,
  entries,
  describe,
}: {
  title: string;
  note: string;
  entries: TokenMapping[];
  describe: string;
}) {
  if (!entries.length) return null;
  const busy = owlbearBusy.value;
  return (
    <section class="settings-section">
      <div class="settings-section-head">
        <h3>
          {title} <span class="settings-count">{entries.length}</span>
        </h3>
        {entries.length > 1 ? (
          <button
            type="button"
            class="text-button"
            aria-label={`Remove all: ${title}`}
            disabled={busy}
            onClick={() => void cleanupOrphanTokens(entries.map((entry) => entry.instanceId))}
          >
            Remove all
          </button>
        ) : null}
      </div>
      <p class="settings-note">{note}</p>
      <ul class="settings-list">
        {entries.map((entry) => (
          <li key={entry.instanceId}>
            <span>{entry.name}</span>
            <button
              type="button"
              class="text-button"
              aria-label={`Remove ${describe} for ${entry.name}`}
              disabled={busy}
              onClick={() => void cleanupOrphanTokens([entry.instanceId])}
            >
              Remove token
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Toggle({
  label,
  note,
  checked,
  onChange,
}: {
  label: string;
  note?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label class="settings-toggle">
      <span class="settings-row-text">
        <strong>{label}</strong>
        {note ? <span>{note}</span> : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  );
}

function ForgetList({
  title,
  entries,
}: {
  title: string;
  entries: { key: string; label: ComponentChildren; forget: string; onForget: () => void }[];
}) {
  if (!entries.length) return null;
  return (
    <section class="owlbear-detail-group">
      <h4>{title}</h4>
      <ul class="settings-list">
        {entries.map((entry) => (
          <li key={entry.key}>
            <span title={entry.key}>{entry.label}</span>
            <button
              type="button"
              class="text-button"
              aria-label={entry.forget}
              onClick={entry.onForget}
            >
              Forget
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pairing facts and diagnostics: needed when something is wrong, never mid-fight. */
function PairingDetails() {
  const connection = owlbearConnection.value;
  const store = owlbearStore.value;
  const settings = connection.settings;
  return (
    <details class="settings-fold" {...disclosureDetails("owlbear-advanced")}>
      <summary>Pairing and log</summary>
      <div class="settings-fold-body">
        {settings || connection.extensionVersion || connection.origin ? (
          <dl class="owlbear-facts">
            {settings ? (
              <>
                <dt>Rings</dt>
                <dd>{settings.ringsSync ? "On" : "Off"}</dd>
                <dt>Conditions</dt>
                <dd>{CONDITION_SYNC[settings.conditionSync] ?? "Automatic"}</dd>
                <dt>Dice</dt>
                <dd>{diceSummary(settings)}</dd>
              </>
            ) : null}
            {connection.extensionVersion ? (
              <>
                <dt>Extension</dt>
                <dd>{connection.extensionVersion}</dd>
              </>
            ) : null}
            {connection.origin ? (
              <>
                <dt>Paired with</dt>
                <dd class="owlbear-origin">{connection.origin}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
        {settings ? (
          <p class="settings-note">
            Change Rings, conditions and dice in the Malice extension inside Owlbear.
          </p>
        ) : null}
        <ForgetList
          title="Saved statblock choices"
          entries={Object.entries(store.manualStatblocks).map(([key, ref]) => ({
            key,
            label: ref.name,
            forget: `Forget saved statblock ${ref.name}`,
            onForget: () => removeManualStatblock(key),
          }))}
        />
        <ForgetList
          title="Trusted origins"
          entries={store.trustedOrigins.map((origin) => ({
            key: origin,
            label: <span class="owlbear-origin">{origin}</span>,
            forget: `Forget trusted origin ${origin}`,
            onForget: () => forgetTrustedOrigin(origin),
          }))}
        />
        <section class="owlbear-detail-group">
          <h4 id="owlbear-log-title">Connection log</h4>
          <pre class="owlbear-log" tabIndex={0} aria-labelledby="owlbear-log-title">
            {owlbearLog.value.join("\n") || "No activity yet."}
          </pre>
        </section>
      </div>
    </details>
  );
}

/** The live half: send first, then whatever needs a decision, then the two preferences. */
function ConnectedControls() {
  const connection = owlbearConnection.value;
  const store = owlbearStore.value;
  const busy = owlbearBusy.value;
  const rolling = sharedRollActive.value;
  const unresolved = owlbearUnresolved.value;
  const encounter = activeEncounter();
  const hasRoster = encounter.items.length > 0 || encounter.combat.instances.length > 0;
  const sceneId = connection.scene?.sceneReady ? connection.scene.sceneId : null;
  const mappings = sceneId ? mappingsFor(store, encounter.id, sceneId) : [];
  const { linkedInstances, unsentTokens } = encounterSyncSummary(encounter, mappings);
  const hasLinked = mappings.some((entry) => !entry.missing && entry.tokenIds.length > 0);
  const reattachable = restartReattachableMappings().length;
  const selected = owlbearSelectedInstanceId.value;
  const selectedName = selected
    ? encounter.combat.instances.find((entry) => entry.id === selected)?.name
    : undefined;
  const canSend = connection.status === "connected" && sceneId !== null && hasRoster && !busy;
  const diceOffline = connection.settings?.diceStatus === "unavailable";
  const tally = !hasRoster
    ? "Add monsters in Prep to send them here."
    : `${linkedInstances} linked, ${
        unsentTokens
          ? `${unsentTokens} ${unsentTokens === 1 ? "token" : "tokens"} to send`
          : "all tokens on the map"
      }`;
  return (
    <>
      <section class="owlbear-send">
        <SceneHeading tally={tally} />
        <div class="owlbear-send-actions">
          <button
            type="button"
            class="primary"
            aria-haspopup="menu"
            disabled={!canSend}
            title={
              hasRoster
                ? "Send tokens (Shift+click, hold, or ArrowDown for options)"
                : "Add monsters before sending tokens to Owlbear Rodeo."
            }
            {...sendTokenPress({ enabled: canSend, hasLinked })}
          >
            {busy ? "Sending tokens…" : "Send tokens"}
          </button>
          <button
            type="button"
            class="secondary"
            title="New tokens arrive hidden from players, for ambushes"
            disabled={!canSend}
            onClick={() => void sendToOwlbear({ hidden: true })}
          >
            Send hidden
          </button>
          <button
            type="button"
            class="secondary"
            title="Refresh the tokens already on the map without adding any"
            disabled={!canSend || !hasLinked}
            onClick={() => void reconcileWithOwlbear()}
          >
            Update linked
          </button>
        </div>
        {connection.progress ? (
          <p class="owlbear-progress" role="status" aria-live="polite">
            Sending {connection.progress.done} of {connection.progress.total}…
          </p>
        ) : null}
        <p class="settings-note">
          {reattachable
            ? `Combat restarted. Send tokens to reattach ${reattachable} existing ${
                reattachable === 1 ? "combatant" : "combatants"
              } to the new roster.`
            : "Sending adds missing tokens and updates linked ones. It never removes any."}
        </p>
      </section>

      {unresolved.length ? (
        <section class="settings-section">
          <h3>
            Statblocks needing a choice <span class="settings-count">{unresolved.length}</span>
          </h3>
          <p class="settings-note">
            These creatures are sent without a Draw Steel Tools statblock until you pick one. The
            choice is remembered.
          </p>
          <ul class="owlbear-unresolved-list">
            {unresolved.map((entry) => (
              <StatblockPicker key={entry.key} entry={entry} />
            ))}
          </ul>
        </section>
      ) : null}
      <TokenCleanup
        title="Defeated, still on the map"
        note="These combatants are at 0 Stamina."
        entries={defeatedMappings()}
        describe="token"
      />
      <TokenCleanup
        title="Tokens with no combatant"
        note="Left over from an earlier roster. They stay unless you remove them."
        entries={orphanedMappings()}
        describe="unlinked token"
      />

      <section class="settings-section">
        <h3>At the table</h3>
        {connection.settings?.diceEnabled ? (
          <>
            <Toggle
              label="Roll privately"
              note="Only the GM sees Connected Dice rolls"
              checked={Boolean(connection.settings.diceGmOnly)}
              onChange={(checked) => void setConnectedDiceGmOnly(checked)}
            />
            {rolling || diceOffline ? (
              <div class="owlbear-dice-trouble">
                <span>{rolling ? "Waiting for the dice…" : "Connected Dice is offline."}</span>
                {rolling ? (
                  <button
                    class="secondary compact-button"
                    type="button"
                    onClick={() => void cancelSharedRoll()}
                  >
                    Cancel pending roll
                  </button>
                ) : null}
                {diceOffline ? (
                  <button
                    class="secondary compact-button"
                    type="button"
                    onClick={() => void retryConnectedDice()}
                  >
                    Retry dice
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
        <Toggle
          label="Follow Owlbear selection"
          note={
            selectedName
              ? `Scrolls to the selected token's card. Last: ${selectedName}`
              : "Scrolls to the selected token's card. Never changes whose turn it is"
          }
          checked={store.inverseSelection}
          onChange={setInverseSelection}
        />
      </section>
    </>
  );
}

export function OwlbearSettings() {
  const connection = owlbearConnection.value;
  const connected = connection.status === "connected" || connection.status === "synchronizing";
  const pending = owlbearPendingApproval.value !== null;
  // A failure or a pairing request speaks for itself below; the status line would only repeat it.
  const detail = pending || connection.detail === connection.lastError ? "" : connection.detail;
  return (
    <>
      <p class={`owlbear-state ${connection.status}`} role="status" aria-live="polite">
        {detail ? (
          <>
            <span class={`settings-link-mark ${connection.status}`} aria-hidden="true" />
            <span>{detail}</span>
          </>
        ) : null}
      </p>
      <PairingApproval />
      {connection.lastError ? (
        <p class="owlbear-error" role="alert">
          {connection.lastError}
        </p>
      ) : null}
      {connected ? <ConnectedControls /> : pending ? null : <OwlbearConnectForm />}
      <PairingDetails />
      {connected ? (
        <button
          type="button"
          class="text-button owlbear-disconnect"
          disabled={owlbearBusy.value}
          onClick={() => void disconnectOwlbear()}
        >
          Disconnect from this room
        </button>
      ) : null}
    </>
  );
}
