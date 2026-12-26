import { useRef } from "preact/hooks";
import {
  cancelSharedRoll,
  owlbearBusy,
  owlbearConnection,
  owlbearLinksItself,
  owlbearPanelOpen,
  owlbearPendingApproval,
  owlbearStore,
  retryConnectedDice,
  setConnectedDiceGmOnly,
} from "../../integration/controller.ts";
import { encounterSyncSummary, mappingsFor } from "../../integration/identity.ts";
import { activeEncounter, activeView, sharedRollActive, toast } from "../../store.ts";
import { DiceIcon, SendIcon, SettingsIcon, SyncIcon } from "../Icons.tsx";
import { openSettingsPanel, toggleSettingsPanel } from "./panelFocus.ts";
import { sendTokenPress } from "./SendMenu.tsx";

/** Optional setup lives with the other app utilities. */
export function AppSettingsButton({
  collapsed = false,
  onOpen,
}: {
  collapsed?: boolean;
  onOpen?: () => void;
}) {
  const open = owlbearPanelOpen.value;
  return (
    <button
      type="button"
      class="spine-button app-settings"
      aria-label="Settings"
      title="Settings"
      aria-expanded={open}
      aria-controls={open ? "app-settings-panel" : undefined}
      onClick={(event) => {
        onOpen?.();
        toggleSettingsPanel(event.currentTarget);
      }}
    >
      <SettingsIcon />
      {!collapsed && <span>Settings</span>}
    </button>
  );
}

/** A press aimed at the last state must not act on the one that just replaced it. */
const PRESS_GUARD_MS = 400;

/** Who sees the next roll, switched in place. Shown in Run while Connected Dice is on. */
export function OwlbearDiceButton() {
  const { settings, status } = owlbearConnection.value;
  const mode = sharedRollActive.value
    ? "rolling"
    : settings?.diceStatus === "unavailable"
      ? "offline"
      : settings?.diceStatus !== "connected"
        ? "connecting"
        : settings.diceGmOnly
          ? "private"
          : "public";
  const shown = useRef({ mode, at: 0 });
  if (shown.current.mode !== mode) shown.current = { mode, at: Date.now() };
  if (
    activeView() !== "combat" ||
    !settings?.diceEnabled ||
    (status !== "connected" && status !== "synchronizing")
  )
    return null;

  const { label, title, press } = {
    public: {
      label: "Public",
      title: "Players see your rolls in Owlbear. Press to roll privately.",
      press: () => switchRollPrivacy(true),
    },
    private: {
      label: "Private",
      title: "Only you see your rolls in Owlbear. Press to show them to players.",
      press: () => switchRollPrivacy(false),
    },
    rolling: {
      label: "Rolling…",
      title: "Waiting for the dice in Owlbear. Press to cancel the roll.",
      press: cancelSharedRoll,
    },
    offline: {
      label: "Retry",
      title: "Connected Dice did not answer in Owlbear. Press to try again.",
      press: retryConnectedDice,
    },
    connecting: {
      label: "Finding…",
      title: "Looking for Connected Dice in Owlbear.",
      press: null,
    },
  }[mode];
  return (
    <button
      type="button"
      class={`owlbear-dice-pill ${mode}`}
      aria-busy={mode === "rolling" || mode === "connecting"}
      aria-disabled={!press}
      aria-label={`${label}. ${title}`}
      title={title}
      onClick={() => {
        if (press && Date.now() - shown.current.at >= PRESS_GUARD_MS) void press();
      }}
    >
      <DiceIcon />
      <span class="owlbear-dice-label">
        <span>{label}</span>
      </span>
    </button>
  );
}

async function switchRollPrivacy(gmOnly: boolean): Promise<void> {
  if (await setConnectedDiceGmOnly(gmOnly))
    toast(gmOnly ? "Only you see your rolls now" : "Players see your rolls now");
}

/** Active connections put the encounter's send action directly in the toolbar. */
export function OwlbearSendButton() {
  const connection = owlbearConnection.value;
  if (connection.status === "disconnected") return null;
  const connected = connection.status === "connected";
  const busy = owlbearBusy.value;
  // It links again by itself, so there is nothing to press.
  const closed = connection.status === "lost" && owlbearLinksItself.value;
  const awaitingApproval = owlbearPendingApproval.value !== null;
  const syncing = !busy && connection.status === "synchronizing";
  const pending = busy || syncing;
  const connecting = connection.status === "connecting" && !awaitingApproval;
  const encounter = activeEncounter();
  const hasRoster = encounter.items.length > 0 || encounter.combat.instances.length > 0;
  const sceneId = connection.scene?.sceneReady ? connection.scene.sceneId : null;
  const mappings = sceneId ? mappingsFor(owlbearStore.value, encounter.id, sceneId) : [];
  const summary = encounterSyncSummary(encounter, mappings);
  const allSynced =
    connected && Boolean(sceneId) && summary.linkedInstances > 0 && summary.unsentTokens === 0;
  const pendingAdd =
    connected && Boolean(sceneId) && summary.linkedInstances > 0 && summary.unsentTokens > 0;
  const label = awaitingApproval
    ? "Confirm link"
    : busy
      ? "Sending…"
      : syncing
        ? "Syncing…"
        : connecting
          ? "Connecting…"
          : allSynced
            ? "Synced"
            : connected
              ? "Send tokens"
              : closed
                ? "Owlbear closed"
                : "Reconnect Owlbear";
  const disabled =
    !awaitingApproval &&
    (pending || connecting || (connected && (!connection.scene?.sceneReady || !hasRoster)));
  const canSend = connected && !disabled;
  const title =
    connected && !connection.scene?.sceneReady
      ? "Open a scene in Owlbear Rodeo before sending tokens."
      : connected && !hasRoster
        ? "Add monsters before sending tokens to Owlbear Rodeo."
        : allSynced
          ? "All encounter tokens are on the map — click to refresh, Shift+click, hold, or ArrowDown for options"
          : pendingAdd
            ? `Send ${summary.unsentTokens} new or missing token${summary.unsentTokens === 1 ? "" : "s"} to Owlbear Rodeo (Shift+click, hold, or ArrowDown for options)`
            : connected
              ? "Send this encounter's tokens to Owlbear Rodeo (Shift+click, hold, or ArrowDown for options)"
              : connection.detail;
  const press = sendTokenPress({
    enabled: canSend,
    hasLinked: summary.linkedInstances > 0,
    onFallbackClick: (invoker) => openSettingsPanel(invoker),
  });
  return (
    <button
      type="button"
      class={`owlbear-status ${connection.status}${allSynced ? " synced" : ""}`}
      disabled={disabled}
      aria-busy={pending || connecting}
      aria-haspopup={canSend ? "menu" : undefined}
      aria-label={
        allSynced
          ? "Owlbear Rodeo synced — click to refresh, Shift+click, hold, or ArrowDown for send options"
          : pendingAdd
            ? `Send ${summary.unsentTokens} pending tokens to Owlbear Rodeo (Shift+click, hold, or ArrowDown for options)`
            : connected && !pending
              ? "Send tokens to Owlbear Rodeo (Shift+click, hold, or ArrowDown for options)"
              : label
      }
      title={title}
      {...press}
    >
      {connected && !pending ? <SendIcon /> : <SyncIcon />}
      <span class="owlbear-status-label">{label}</span>
      {pendingAdd && !pending ? (
        <span class="owlbear-badge" aria-hidden="true">
          +{summary.unsentTokens}
        </span>
      ) : null}
    </button>
  );
}
