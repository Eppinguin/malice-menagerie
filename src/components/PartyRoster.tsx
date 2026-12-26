import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { heroesHere, listNames, MAX_HEROES, partyLabel, spareHeroName } from "../lib/party.ts";
import {
  activeEncounter,
  activeParty,
  addPartyHero,
  deleteParty,
  hasCombatProgress,
  leaveParty,
  lineupSinceLastFight,
  partyPanel,
  type PartyRow,
  saveParty,
  selectParty,
  state,
  takeLastLineup,
  toggleHeroAway,
  updateParty,
} from "../store.ts";
import type { SavedParty } from "../types.ts";
import { CaretIcon, CheckIcon, CloseIcon, MinusIcon, PlusIcon } from "./Icons.tsx";
import { PenStrike } from "./Pen.tsx";

const NAME_MAX = 40;

const heroCount = (n: number) => `${n} ${n === 1 ? "hero" : "heroes"}`;

/** Close on a press outside, or on Escape before anything behind it does. */
function useDismiss(
  open: boolean,
  wrap: { current: HTMLElement | null },
  close: (back: boolean) => void,
) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) latest.current(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      latest.current(true);
    };
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
}

/** Who is at the table: a tap strikes out a missing hero, another brings them
    back. The + writes in one more. */
export function PartyNames() {
  // Read here, not handed in: a party changes in place, and the same prop
  // would leave a struck name looking present.
  const party = activeParty();
  const [adding, setAdding] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);
  const enc = activeEncounter();
  const here = party ? heroesHere(enc, party).length : 0;
  const isAway = (id: string) => Boolean(enc.away?.includes(id));

  const finish = (name: string | null, back: boolean) => {
    if (settled.current) return;
    settled.current = true;
    if (name !== null) addPartyHero(name);
    setAdding(false);
    if (back) requestAnimationFrame(() => plus.current?.focus());
  };

  if (!party) return null;
  return (
    <div class="party-names" role="group" aria-label="Heroes at the table">
      {party.members.map((member) => (
        <button
          key={member.id}
          type="button"
          class={`party-name ${isAway(member.id) ? "away" : ""}`}
          aria-pressed={!isAway(member.id)}
          title={
            isAway(member.id)
              ? `${member.name} is away. Bring them back`
              : `Mark ${member.name} away`
          }
          onClick={() => toggleHeroAway(member.id)}
        >
          <span>
            <span class="party-name-text">{member.name}</span>
            {isAway(member.id) ? <PenStrike seed={member.id} /> : null}
          </span>
        </button>
      ))}
      {adding ? (
        <input
          class="party-name-input"
          aria-label="New hero's name"
          placeholder={spareHeroName(party.members)}
          maxLength={NAME_MAX}
          ref={(el) => el?.focus()}
          onKeyDown={(event) => {
            if (event.key === "Enter") finish(event.currentTarget.value, true);
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              finish(null, true);
            }
          }}
          onBlur={(event) => finish(event.currentTarget.value.trim() || null, false)}
        />
      ) : party.members.length < MAX_HEROES ? (
        <button
          ref={plus}
          type="button"
          class="party-name-add"
          aria-label="Add a hero"
          title="Add a hero"
          onClick={() => {
            settled.current = false;
            setAdding(true);
          }}
        >
          <PlusIcon />
        </button>
      ) : null}
      <span class="party-here" role="status">
        {here < party.members.length ? `${here} of ${party.members.length} here` : ""}
      </span>
    </div>
  );
}

/** The party's name, opening the saved parties and what can be done to them. */
export function PartyMenu({
  onEdit,
  onGone,
}: {
  onEdit: (fresh: boolean) => void;
  /** The last party was deleted, and this menu with it. */
  onGone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const party = activeParty();
  const close = (back: boolean) => {
    setOpen(false);
    if (back) button.current?.focus({ preventScroll: true });
  };
  useDismiss(open, wrap, close);

  const items = () => [
    ...(wrap.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? []),
  ];
  useLayoutEffect(() => {
    if (open) (items().find((item) => item.ariaChecked === "true") ?? items()[0])?.focus();
  }, [open]);

  const pick = (action: () => void, back = true) => {
    close(back);
    action();
  };

  return (
    <div
      class="party-menu-wrap"
      ref={wrap}
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          // Only the menu: it may sit in a panel that closes on Escape too.
          event.preventDefault();
          event.stopPropagation();
          close(true);
          return;
        }
        if (event.key === "Tab") {
          close(false);
          return;
        }
        const all = items();
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        const next = {
          ArrowDown: (at + 1) % all.length,
          ArrowUp: (at - 1 + all.length) % all.length,
          Home: 0,
          End: all.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        all[next]?.focus();
      }}
    >
      <h2 class="party-copy">
        <button
          ref={button}
          type="button"
          class="party-title"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span>{party?.name || "The party"}</span>
          <CaretIcon />
        </button>
      </h2>
      {open ? (
        <div class="party-menu" role="menu" aria-label="Party">
          <div class="party-menu-list" role="group" aria-label="Saved parties">
            {state.value.parties.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={item.id === party?.id}
                onClick={() => pick(() => selectParty(item.id))}
              >
                <CheckIcon />
                <strong>{partyLabel(item)}</strong>
                <span>
                  {heroCount(item.members.length)}, level {item.level}
                </span>
              </button>
            ))}
          </div>
          <button type="button" role="menuitem" onClick={() => pick(() => onEdit(true), false)}>
            New party
          </button>
          {party ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => pick(() => onEdit(false), false)}
              >
                Edit names
              </button>
              <button type="button" role="menuitem" onClick={() => pick(leaveParty)}>
                Use just a number
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  pick(() => {
                    deleteParty(party.id);
                    if (!state.value.parties.length) onGone();
                  })
                }
              >
                Delete this party
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** A spare line was opened by typing; left blank, it is nobody. */
type DraftRow = PartyRow & { key: number; spare?: boolean };

/** Write in a party's name and heroes. Nothing is saved until Done, so it is
    one step to undo. */
export function PartyEditor({
  party,
  seat = 0,
  onClose,
}: {
  party?: SavedParty | undefined;
  /** Start at the hero in this seat of the encounter. */
  seat?: number | undefined;
  onClose: () => void;
}) {
  const nextKey = useRef(0);
  const row = (from: PartyRow & { spare?: boolean }): DraftRow => ({
    ...from,
    key: nextKey.current++,
  });
  const [title, setTitle] = useState(party?.name ?? "");
  const [rows, setRows] = useState<DraftRow[]>(() => {
    if (party) return party.members.map(({ id, name }) => row({ id, name }));
    const enc = activeEncounter();
    // A plain number turns into that many names. Another party is other
    // people, however many: it starts with one line and grows.
    if (enc.partyId) return [row({ name: "", spare: true })];
    const seated = enc.heroes ?? [];
    return Array.from({ length: enc.party.heroes }, (_, seat) =>
      row({ seat, name: seated[seat]?.name ?? "" }),
    );
  });
  const form = useRef<HTMLFormElement>(null);
  const [first] = useState(() => {
    const member = activeEncounter().heroes?.[seat]?.id;
    return (party ? rows.find((item) => item.id === member) : rows[seat]) ?? rows[0];
  });
  /** The line to move to once it is drawn. */
  const focusRow = useRef<number | null>(first?.key ?? null);

  useLayoutEffect(() => {
    if (focusRow.current === null) return;
    const input = form.current?.querySelector<HTMLInputElement>(`[data-row="${focusRow.current}"]`);
    focusRow.current = null;
    input?.focus();
    input?.select();
  }, [rows]);

  const change = (key: number, text: string) => {
    // "Ana, Bram, Cyl" fills one line each.
    const names = text.split(/[,;\r\n\t]+/).map((name) => name.trim().slice(0, NAME_MAX));
    if (names.length === 1) {
      setRows(
        rows.map((item) =>
          item.key === key ? { ...item, name: text.trimStart().slice(0, NAME_MAX) } : item,
        ),
      );
      return;
    }
    const at = rows.findIndex((item) => item.key === key);
    const next = [...rows];
    names.forEach((name, offset) => {
      const current = next[at + offset];
      if (offset === 0 || (current && !current.name.trim()))
        next[at + offset] = { ...(current as DraftRow), name };
      else if (next.length < MAX_HEROES && (name || offset === names.length - 1))
        next.splice(at + offset, 0, row({ name, spare: true }));
    });
    focusRow.current = next[Math.min(at + names.length - 1, next.length - 1)]?.key ?? null;
    setRows(next);
  };

  const add = (spare: boolean) => {
    const fresh = row({ name: "", spare });
    focusRow.current = fresh.key;
    setRows([...rows, fresh]);
  };

  return (
    <form
      ref={form}
      class="party-editor"
      aria-label={party ? "Edit the party" : "New party"}
      onSubmit={(event) => {
        event.preventDefault();
        saveParty(
          title,
          rows.filter((item) => item.name.trim() || !item.spare),
          party?.id,
        );
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <input
        class="party-editor-title"
        value={title}
        placeholder="Party name (optional)"
        aria-label="Party name, optional"
        maxLength={NAME_MAX}
        onInput={(event) => setTitle(event.currentTarget.value)}
      />
      <ul class="party-editor-rows">
        {rows.map((item, index) => (
          <li key={item.key}>
            <input
              data-row={item.key}
              value={item.name}
              placeholder={`Hero ${index + 1}`}
              aria-label={`Hero ${index + 1} name`}
              autocomplete="off"
              enterkeyhint={index < rows.length - 1 ? "next" : "done"}
              onInput={(event) => change(item.key, event.currentTarget.value)}
              onPaste={(event) => {
                // A field drops line breaks, which would run a pasted column
                // of names together.
                const text = event.clipboardData?.getData("text/plain").trim() ?? "";
                if (!/[\r\n\t]/.test(text)) return;
                event.preventDefault();
                change(item.key, text);
              }}
              onKeyDown={(event) => {
                const next = rows[index + 1];
                if (event.key !== "Enter") return;
                if (!next) {
                  const growing = !party && Boolean(activeEncounter().partyId);
                  if (!growing || !item.name.trim() || rows.length >= MAX_HEROES) return;
                  event.preventDefault();
                  add(true);
                  return;
                }
                event.preventDefault();
                form.current?.querySelector<HTMLInputElement>(`[data-row="${next.key}"]`)?.focus();
              }}
            />
            <button
              type="button"
              aria-label={`Remove ${item.name || `Hero ${index + 1}`}`}
              title="Remove from the party"
              disabled={rows.length === 1}
              onClick={() => {
                focusRow.current = (rows[index + 1] ?? rows[index - 1])?.key ?? null;
                setRows(rows.filter((other) => other.key !== item.key));
              }}
            >
              <CloseIcon />
            </button>
          </li>
        ))}
        {rows.length < MAX_HEROES ? (
          <li class="party-editor-add">
            <button type="button" class="text-button" onClick={() => add(false)}>
              Add a hero
            </button>
          </li>
        ) : null}
      </ul>
      <div class="party-editor-actions">
        <button type="submit" class="primary compact-button">
          Done
        </button>
        <button type="button" class="secondary compact-button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The party's title and names, or the form to write them in. */
export function PartyRoster({
  editing,
  setEditing,
  seat,
}: {
  editing: PartyEditing;
  seat?: number | undefined;
  setEditing: (editing: PartyEditing) => void;
}) {
  const roster = useRef<HTMLDivElement>(null);
  const saved = activeParty();
  /** Once what was focused is gone: the title, or "Add names". */
  const focusRoster = () =>
    requestAnimationFrame(() =>
      roster.current
        ?.querySelector<HTMLElement>(".party-title, .text-button")
        ?.focus({ preventScroll: true }),
    );
  return (
    <div class="party-roster" ref={roster}>
      {editing ? (
        <PartyEditor
          party={editing === "party" ? saved : undefined}
          seat={seat}
          onClose={() => {
            setEditing(null);
            focusRoster();
          }}
        />
      ) : (
        <>
          {state.value.parties.length ? (
            <PartyMenu
              onEdit={(fresh) => setEditing(fresh ? "new" : "party")}
              onGone={focusRoster}
            />
          ) : (
            <>
              <h2 class="party-copy">The party</h2>
              <button
                type="button"
                class="text-button"
                title="Optional: name the heroes, to mark who's missing"
                onClick={() => setEditing("new")}
              >
                Add names
              </button>
            </>
          )}
          {saved ? <PartyNames /> : null}
        </>
      )}
    </div>
  );
}

export type PartyEditing = "party" | "new" | null;

const NUMBERS = [
  { key: "heroes", label: "Heroes", min: 1, max: MAX_HEROES },
  { key: "level", label: "Level", min: 1, max: 10 },
  { key: "victories", label: "Avg. Victories", min: 0, max: 20 },
  { key: "bonusMalice", label: "Bonus Malice", min: 0, max: 99 },
] as const;

/** The numbers an encounter is balanced with. Names stand in for the count. */
export function PartyNumbers({ heroes }: { heroes: boolean }) {
  const { party } = activeEncounter();
  return (
    <>
      {NUMBERS.filter(({ key }) => heroes || key !== "heroes").map(({ key, label, min, max }) => (
        <label key={key}>
          <span>{label}</span>
          <input
            type="number"
            min={min}
            max={max}
            value={party[key]}
            onChange={(event) => updateParty({ ...party, [key]: event.currentTarget.value })}
          />
        </label>
      ))}
    </>
  );
}

function setHeroCount(heroes: number): void {
  updateParty({ ...activeEncounter().party, heroes });
}

/** In Run: the hero count, opening everything about the party, so nothing
    forgotten in Prep means going back there. */
export function HeroesHere() {
  return <PartyPanel key={state.value.activeEncounterId} />;
}

function PartyPanel() {
  const request = partyPanel.value;
  const open = request !== null;
  const [editing, setEditing] = useState<PartyEditing>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { party, combat } = activeEncounter();
  const saved = activeParty();
  useDismiss(open, wrap, (back) => {
    // A stray tap on the board must not throw away names being written.
    if (editing) return;
    partyPanel.value = null;
    if (back) button.current?.focus();
  });
  useLayoutEffect(() => {
    setEditing(request?.names ? (saved ? "party" : "new") : null);
    // Focus brings back the running head where a phone has scrolled it away.
    if (request?.from && !request.names)
      wrap.current?.querySelector<HTMLElement>(".party-title")?.focus({ preventScroll: true });
  }, [request]);
  useEffect(
    () => () => {
      partyPanel.value = null;
    },
    [],
  );
  const finishEditing = (next: PartyEditing) => {
    setEditing(next);
    // Opened for a name alone: back to the fight once it is written.
    if (next || !request?.names) return;
    partyPanel.value = null;
    button.current?.focus({ preventScroll: true });
  };
  return (
    <div class="heroes-here" ref={wrap}>
      <button
        ref={button}
        type="button"
        class="heroes-here-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="The party: who's here, level and Victories"
        onClick={() => {
          partyPanel.value = open ? null : {};
        }}
      >
        {heroCount(party.heroes)}
      </button>
      {open ? (
        <div class="heroes-here-pop" role="dialog" aria-label="The party">
          <PartyRoster editing={editing} setEditing={finishEditing} seat={request.seat} />
          {editing ? null : (
            <>
              {saved ? null : (
                <div class="heroes-here-count" role="group" aria-label="Heroes here">
                  <button
                    type="button"
                    aria-label="One hero fewer"
                    disabled={party.heroes <= 1}
                    onClick={() => setHeroCount(party.heroes - 1)}
                  >
                    <MinusIcon />
                  </button>
                  <strong aria-live="polite">{party.heroes}</strong>
                  <button
                    type="button"
                    aria-label="One hero more"
                    disabled={party.heroes >= MAX_HEROES}
                    onClick={() => setHeroCount(party.heroes + 1)}
                  >
                    <PlusIcon />
                  </button>
                  <span>{party.heroes === 1 ? "hero here" : "heroes here"}</span>
                </div>
              )}
              <div class="qa-party-fields three">
                <PartyNumbers heroes={false} />
              </div>
              <p>
                Round {combat.round + 1} adds {party.heroes + combat.round + 1} Malice.
              </p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** A fight about to start with other heroes than the last one this evening:
    say so once, and offer the same ones. It never changes them by itself. */
export function LineupNote() {
  return <Lineup key={state.value.activeEncounterId} />;
}

function Lineup() {
  const enc = activeEncounter();
  // Offered before the fight begins, then left standing through round 1, so
  // the board doesn't jump under the first tap.
  const offered = useRef(false);
  if (!hasCombatProgress(enc)) offered.current = true;
  const [kept, setKept] = useState(false);
  const change = lineupSinceLastFight();
  if (!change || !offered.current || kept || enc.combat.round > 1) return null;
  const { left, back } = change;
  const was = (members: typeof left) => (members.length === 1 ? "was" : "were");
  const [text, action] =
    left.length && back.length
      ? [`Last fight: ${listNames(left)} away, ${listNames(back)} here.`, "Use the same heroes"]
      : left.length
        ? [`${listNames(left)} ${was(left)} away last fight.`, "Mark away"]
        : [`${listNames(back)} ${was(back)} here last fight.`, "Bring back"];
  // The note goes with the answer; the count it was about stays.
  const answer = (action: () => void) => {
    action();
    document.querySelector<HTMLElement>(".heroes-here-button")?.focus({ preventScroll: true });
  };
  return (
    <div class="lineup-note" role="status">
      <span>{text}</span>
      <div>
        <button type="button" class="text-button" onClick={() => answer(takeLastLineup)}>
          {action}
        </button>
        <button
          type="button"
          class="lineup-note-close"
          aria-label="Keep these heroes"
          title="Keep these heroes"
          onClick={() => answer(() => setKept(true))}
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
