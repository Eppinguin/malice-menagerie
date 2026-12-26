import { maliceLoadStatus } from "../../data.ts";
import {
  activeEncounter,
  canRedo,
  canUndo,
  quickAddOpen,
  redoLabel,
  redoStep,
  removeActiveEffect,
  setRunLayout,
  state,
  toggleMaliceDock,
  toggleQuickAdd,
  undoLabel,
  undoStep,
} from "../../store.ts";
import { MaliceDock, MalicePicker } from "./MaliceDock.tsx";
import { CombatBoard, GroupFilterBar } from "./CombatBoard.tsx";
import { EncounterList, showFeature } from "./EncounterList.tsx";
import { useMaliceStrip } from "./MaliceStrip.tsx";
import { TriggerWatch, VillainTrack } from "./Watch.tsx";
import {
  BoardIcon,
  CaretIcon,
  CloseIcon,
  ListIcon,
  PlusIcon,
  RedoIcon,
  UndoIcon,
} from "../Icons.tsx";
import { LineupNote } from "../PartyRoster.tsx";
import { PenRing, PenStrike } from "../Pen.tsx";
import { useState } from "preact/hooks";

function ActiveEffects() {
  return (
    <div class="active-effects">
      {activeEncounter().combat.activeEffects.map((effect) => (
        <span class="effect-chip" key={effect.id}>
          <strong>
            {effect.name}
            <PenStrike seed={`${effect.id}:strike`} />
          </strong>
          <button
            aria-label={`End ${effect.name}`}
            title="Cross it off"
            onClick={() => removeActiveEffect(effect.id)}
          >
            <CloseIcon />
          </button>
          <PenRing seed={effect.id} />
        </span>
      ))}
    </div>
  );
}

function StripTools() {
  const drawerOpen = quickAddOpen.value;
  return (
    <div class="run-strip-tools">
      <div class="history-controls" role="group" aria-label="Undo and redo">
        <button
          class="icon-button"
          disabled={!canUndo.value}
          aria-label={canUndo.value ? `Undo: ${undoLabel.value}` : "Nothing to undo"}
          title={canUndo.value ? `Undo: ${undoLabel.value} (Ctrl/Cmd+Z)` : "Nothing to undo"}
          onClick={undoStep}
        >
          <UndoIcon />
        </button>
        <button
          class="icon-button"
          disabled={!canRedo.value}
          aria-label={canRedo.value ? `Redo: ${redoLabel.value}` : "Nothing to redo"}
          title={canRedo.value ? `Redo: ${redoLabel.value} (Ctrl+Y)` : "Nothing to redo"}
          onClick={redoStep}
        >
          <RedoIcon />
        </button>
      </div>
      <button
        class={`secondary compact-button quick-add-trigger ${drawerOpen ? "active" : ""}`}
        aria-expanded={drawerOpen}
        aria-controls="quickAddDrawer"
        title="Add or trim monsters (/)"
        onClick={toggleQuickAdd}
      >
        <PlusIcon />
        <span>Add</span>
      </button>
    </div>
  );
}

/** Statblock columns or the group list: one fight, two ways to read it. */
function LayoutSwitch() {
  const layout = state.value.ui.runLayout;
  return (
    <div class="lens-switch layout-switch" role="group" aria-label="Run layout">
      <button
        type="button"
        class={layout === "board" ? "active" : undefined}
        aria-pressed={layout === "board"}
        title="Board: statblocks side by side"
        onClick={() => setRunLayout("board")}
      >
        <BoardIcon />
        <span>Board</span>
      </button>
      <button
        type="button"
        class={layout === "list" ? "active" : undefined}
        aria-pressed={layout === "list"}
        title="List: creatures by activation group"
        onClick={() => setRunLayout("list")}
      >
        <ListIcon />
        <span>List</span>
      </button>
    </div>
  );
}

export function CombatView({ active }: { active: boolean }) {
  const layout = state.value.ui.runLayout;
  return (
    <section class={`view combat-view ${active ? "active" : ""}`}>
      {active ? <LineupNote /> : null}
      {layout === "list" ? <ListRun /> : <BoardRun />}
    </section>
  );
}

/** The list's strip carries the Malice features themselves; the second line
    is there only while an effect runs or a villain action exists. */
function ListRun() {
  const malice = useMaliceStrip();
  return (
    <>
      <div class="encounter-dock malice-dock list-dock">
        <header class="run-strip">
          <LayoutSwitch />
          {malice.line}
          <StripTools />
        </header>
        {malice.body}
        <div class="list-strip-extra">
          <ActiveEffects />
          <VillainTrack onShow={showFeature} />
        </div>
      </div>
      <EncounterList />
    </>
  );
}

function BoardRun() {
  const maliceOpen = state.value.ui.maliceDockOpen;
  // Choosing belongs to one encounter and ends when the panel is shut.
  const [choosingFor, setChoosingFor] = useState<string | null>(null);
  const encounterId = activeEncounter().id;
  const choosing = choosingFor === encounterId;
  const selectedCount = activeEncounter().combat.selectedMaliceFeatureIds.length;
  return (
    <>
      {/* One strip over the board: the Malice toggle, live effects, group
          filter, and board utilities (Undo/Redo, + Add) share a line, keeping
          the running head clear for round/Malice rhythm. */}
      <div class={`encounter-dock malice-dock ${maliceOpen ? "open" : "closed"}`}>
        <header class="run-strip">
          <LayoutSwitch />
          <div class="malice-dock-header">
            <button
              class="malice-dock-toggle"
              aria-expanded={maliceOpen}
              onClick={() => {
                setChoosingFor(null);
                toggleMaliceDock();
              }}
            >
              <CaretIcon class="malice-dock-caret" />
              <span class="ds-glyph malice-skull" aria-hidden="true">
                d
              </span>
              <strong>Encounter Malice</strong>
              <span class="malice-dock-count">
                {maliceLoadStatus.value === "failed" ? "Load failed" : `${selectedCount} selected`}
              </span>
            </button>
            {maliceOpen ? (
              <button
                type="button"
                class="secondary compact-button"
                aria-expanded={choosing}
                title="Choose this encounter's Malice features"
                onClick={() => setChoosingFor(choosing ? null : encounterId)}
              >
                {choosing ? "Done" : selectedCount ? "Change" : "Choose"}
              </button>
            ) : null}
          </div>
          <ActiveEffects />
          <GroupFilterBar />
          <StripTools />
        </header>
        {maliceOpen ? (
          <div class="malice-dock-body">{choosing ? <MalicePicker /> : <MaliceDock />}</div>
        ) : null}
      </div>
      <TriggerWatch />
      <CombatBoard />
    </>
  );
}
