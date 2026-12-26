import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { pageChoice, setPageChoice, type PageChoice } from "../../theme.ts";
import {
  defeatedMappings,
  orphanedMappings,
  owlbearConnection,
  owlbearPanelOpen,
  owlbearPendingApproval,
  owlbearUnresolved,
  settingsPage,
} from "../../integration/controller.ts";
import { openImportDialog, state, toast } from "../../store.ts";
import {
  CaretIcon,
  ChevronLeftIcon,
  CloseIcon,
  DownloadIcon,
  ImportIcon,
  MoonIcon,
  SunIcon,
  SystemPageIcon,
} from "../Icons.tsx";
import { OwlbearSettings } from "./OwlbearSettings.tsx";
import { closeSettingsPanel } from "./panelFocus.ts";
import { isSendMenuOpen } from "./SendMenu.tsx";

function counted(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "5 encounters, 2 negotiations": only what exists, so an empty kind is never listed. */
function inventory(parts: [count: number, one: string, many?: string][]): string {
  return parts
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => counted(count, one, many))
    .join(", ");
}

async function exportPack(mode: "homebrew" | "all"): Promise<void> {
  try {
    const { buildPackBundle, downloadBundleJson } = await import("../../lib/share.ts");
    downloadBundleJson(
      buildPackBundle(state.value, mode),
      mode === "all" ? "malice-menagerie-backup" : "malice-homebrew-pack",
    );
    toast(mode === "all" ? "Exported full backup (.json)" : "Exported homebrew pack (.json)");
  } catch {
    toast("Could not create the file. Try again.");
  }
}

function ThemeSwitch() {
  const option = (choice: PageChoice, label: string, icon: ComponentChildren) => (
    <button
      type="button"
      class={pageChoice.value === choice ? "active" : undefined}
      aria-pressed={pageChoice.value === choice}
      onClick={() => setPageChoice(choice)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <div class="settings-page-choice">
      <h3 id="settings-page-label">Page</h3>
      <div class="lens-switch" role="group" aria-labelledby="settings-page-label">
        {option("day", "Day", <SunIcon />)}
        {option("night", "Night", <MoonIcon />)}
        {option("system", "System", <SystemPageIcon />)}
      </div>
    </div>
  );
}

function LibraryRow({
  icon,
  title,
  detail,
  disabled,
  onClick,
}: {
  icon: ComponentChildren;
  title: string;
  detail: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" class="settings-row" disabled={disabled} onClick={onClick}>
        {icon}
        <span class="settings-row-text">
          <strong>{title}</strong>
          <span>{detail}</span>
        </span>
      </button>
    </li>
  );
}

function LibrarySettings() {
  const { encounters, negotiations, parties, homebrewMonsters, homebrewMalice } = state.value;
  const homebrew = inventory([
    [homebrewMonsters.length, "homebrew monster"],
    [homebrewMalice.length, "custom Malice", "custom Malice"],
  ]);
  const everything = [
    inventory([
      [encounters.length, "encounter"],
      [negotiations.length, "negotiation"],
      [parties.length, "party", "parties"],
    ]),
    homebrew,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <section class="settings-section">
      <h3>Your library</h3>
      <p class="settings-note">
        Saved only in this browser. A backup file moves it or keeps it safe.
      </p>
      <ul class="settings-rows">
        <LibraryRow
          icon={<DownloadIcon />}
          title="Back up everything"
          detail={everything || "Nothing saved yet"}
          disabled={!everything}
          onClick={() => void exportPack("all")}
        />
        <LibraryRow
          icon={<DownloadIcon />}
          title="Export homebrew only"
          detail={homebrew || "No homebrew yet"}
          disabled={!homebrew}
          onClick={() => void exportPack("homebrew")}
        />
        <LibraryRow
          icon={<ImportIcon />}
          title="Import"
          detail="A backup, a homebrew file or a share link"
          onClick={() => {
            closeSettingsPanel(true);
            openImportDialog();
          }}
        />
      </ul>
    </section>
  );
}

/** One line for the Owlbear row: what it is until it is linked, what it is doing after. */
function owlbearRowDetail(): string {
  const connection = owlbearConnection.value;
  if (owlbearPendingApproval.value) return "Waiting for you to confirm the link";
  switch (connection.status) {
    case "disconnected":
      return "Send this encounter to your map";
    case "connecting":
      return "Connecting…";
    case "error":
      return "Connection lost";
    default: {
      const waiting =
        owlbearUnresolved.value.length + defeatedMappings().length + orphanedMappings().length;
      const scene = connection.scene?.sceneReady
        ? connection.scene.label || "Untitled scene"
        : "Connected, no scene open";
      return waiting ? `${scene} · ${waiting} to sort out` : scene;
    }
  }
}

function SettingsHome() {
  const { status } = owlbearConnection.value;
  return (
    <>
      <ThemeSwitch />
      <LibrarySettings />
      <section class="settings-section">
        <h3>Virtual tabletop</h3>
        <button
          type="button"
          class="settings-row settings-owlbear-row"
          onClick={() => {
            settingsPage.value = "owlbear";
          }}
        >
          <span class={`settings-link-mark ${status}`} aria-hidden="true" />
          <span class="settings-row-text">
            <strong>Owlbear Rodeo</strong>
            <span>{owlbearRowDetail()}</span>
          </span>
          <CaretIcon class="settings-row-caret" />
        </button>
      </section>
    </>
  );
}

export function AppSettingsPanel() {
  const open = owlbearPanelOpen.value;
  const page = settingsPage.value;
  const panel = useRef<HTMLDivElement>(null);
  const shownPage = useRef<typeof page | null>(null);
  // Turned only by moving between pages: opening the panel shows its page at rest.
  const turning = open && shownPage.current !== null && shownPage.current !== page;
  const turned = useRef(false);
  if (!open) turned.current = false;
  else if (turning) turned.current = true;

  useEffect(() => {
    if (!open) {
      shownPage.current = null;
      return;
    }
    // Entering a page lands on its first control; coming back lands on the row that led there.
    const returning = shownPage.current === "owlbear" && page === "home";
    shownPage.current = page;
    const focusTimer = setTimeout(
      () =>
        panel.current
          ?.querySelector<HTMLButtonElement>(returning ? ".settings-owlbear-row" : "button")
          ?.focus(),
      0,
    );
    return () => clearTimeout(focusTimer);
  }, [open, page]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isSendMenuOpen()) return;
        event.stopPropagation();
        closeSettingsPanel(true);
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panel.current?.contains(target)) return;
      if (
        (target as Element).closest?.(
          ".owlbear-status, .app-settings, .owlbear-send-menu, .edge-menu-backdrop",
        )
      )
        return;
      closeSettingsPanel(false);
    };
    window.addEventListener("keydown", onKey);
    // A pointerdown outside the panel closes it, without trapping focus.
    const timer = setTimeout(() => document.addEventListener("pointerdown", onPointer), 0);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    const root = panel.current;
    if (!open || !root) return;
    // Remove token, Forget and Disconnect take their own button away with them.
    // Keep the keyboard in the panel instead of dropping it back to the page.
    let last: Element | null = null;
    const onFocus = (event: FocusEvent) => {
      last = event.target instanceof Element ? event.target : null;
    };
    const observer = new MutationObserver(() => {
      if (!last || last.isConnected || document.activeElement !== document.body) return;
      last = null;
      root.focus({ preventScroll: true });
    });
    root.addEventListener("focusin", onFocus);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      root.removeEventListener("focusin", onFocus);
      observer.disconnect();
    };
  }, [open]);

  if (!open) return null;
  const onOwlbear = page === "owlbear";
  return (
    <div
      id="app-settings-panel"
      class="owlbear-panel"
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-labelledby="app-settings-title"
    >
      <header class="owlbear-panel-head settings-head">
        {onOwlbear ? (
          <button
            type="button"
            class="icon-button"
            aria-label="Back to all settings"
            title="All settings"
            onClick={() => {
              settingsPage.value = "home";
            }}
          >
            <ChevronLeftIcon />
          </button>
        ) : null}
        <h2 id="app-settings-title">{onOwlbear ? "Owlbear Rodeo" : "Settings"}</h2>
        <button
          type="button"
          class="icon-button"
          aria-label="Close settings"
          onClick={() => closeSettingsPanel(true)}
        >
          <CloseIcon />
        </button>
      </header>
      <div
        key={page}
        class={`settings-body settings-body-${page}${turned.current ? " turned" : ""}`}
      >
        {onOwlbear ? <OwlbearSettings /> : <SettingsHome />}
      </div>
    </div>
  );
}
