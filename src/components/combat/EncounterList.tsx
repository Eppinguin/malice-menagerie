import { conditionCatalog, monsterAt, monstersVersion } from "../../data.ts";
import { indexFeatures, reactionsPerRound, type IndexedFeature } from "../../lib/actions.ts";
import { isDazed } from "../../lib/conditions.ts";
import { isHomebrewMonsterPath } from "../../lib/id.ts";
import { minionStamina, standing } from "../../lib/minions.ts";
import { PHONE, prefersReducedMotion } from "../../lib/phoneScroll.ts";
import { characteristicLabel, effectiveSpeed } from "../../lib/rules.ts";
import { richText, signed } from "../../lib/text.ts";
import {
  activeEncounter,
  activeView,
  addCondition,
  hasActed,
  heroName,
  heroRoster,
  listPick,
  markGroupTurn,
  openConditionPickerFor,
  removeCondition,
  removeInstance,
  renameHero,
  renameInstance,
  setInstanceGroup,
  setLaneLevel,
  state,
  takeBackReaction,
  toggleHeroCondition,
  toggleHeroTurn,
  toggleListHeroes,
  turnTally,
} from "../../store.ts";
import type { CombatInstance, Group, Hero, Monster } from "../../types.ts";
import { CloseIcon, PlusIcon } from "../Icons.tsx";
import {
  HeroShowToken,
  HeroTokenNote,
  OwlbearShowToken,
  OwlbearTokenActions,
  focusLinkedInstance,
  isOwlbearSelectedInstance,
  owlbearHasTokens,
  owlbearSelectionPulse,
} from "../OwlbearLink.tsx";
import { PenStrike, PenTick } from "../Pen.tsx";
import { DamageValue, LaneHeader, pen, StatblockBody } from "../Statblock.tsx";
import {
  CaptainAdd,
  ConditionAdd,
  ConditionChips,
  ConditionPicker,
  EmptyFight,
  SquadCaptain,
  StaminaCommandInput,
  StaminaTrack,
  TurnBoxes,
  staminaState,
} from "./CombatBoard.tsx";
import { abilitySummons } from "./Summons.tsx";
import {
  MaliceCost,
  ReactionMarks,
  abilityMarks,
  jumpToFeature,
  reacted,
  tracked,
  usesOf,
} from "./Watch.tsx";
import { owlbearConnection } from "../../integration/state.ts";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import "./list.css";

/* Run as a list: the activation groups in Prep order, a line per creature,
   and the statblock of whichever creature is picked beside them. The list
   answers "who still acts, who is hurt, what can react"; everything printed
   is one tap away on the page. A group moves once, down to Acted, when its
   last turn is marked; its rows never re-sort. */

/** From this width the statblock stands beside the list; below it, the
    statblock slides over when a creature is picked. */
const SPLIT_WIDTH = 860;

/** A plain tap on a row's blank space, not on one of its controls. */
const onBlank = (event: Event) =>
  event.target instanceof Element &&
  !event.target.closest("button, input, select, a, label, [role='slider']");
/** The same for the row itself: its reactions answer their own taps, and a
    near miss there must not open the statblock. */
const onRow = (event: Event) =>
  onBlank(event) && !(event.target instanceof Element && event.target.closest(".list-reactions"));

/** What this creature can do off its turn: what counts against its round,
    then what is free. The order never changes, so a line stays where it was. */
function reactionsOf(monster: Monster): IndexedFeature[] {
  const items = indexFeatures(monster).filter((item) => item.slot === "trigger");
  return [...items.filter(tracked), ...items.filter((item) => !tracked(item))];
}

/** Every triggered action on a line of its own: a boxed "!" to tick when it
    costs the creature its round's use, a bare one when it is free, then the
    name and what sets it off. The box marks it used, the name opens it in
    the statblock: knowing it and looking it up are one click each. */
function Reactions({ monster, instance }: { monster: Monster; instance: CombatInstance }) {
  void activeEncounter(); // subscribe: the store edits instances in place
  const [reading, setReading] = useState<number | null>(null);
  const items = reactionsOf(monster);
  if (!items.length) return null;
  const capacity = reactionsPerRound(monster);
  const out = reacted(instance, capacity);
  const dazed = isDazed(instance); // takes the free ones too
  return (
    <>
      <ul class="list-reactions">
        {items.map((item) => {
          const used = usesOf(instance, item.name) > 0;
          const counts = tracked(item);
          const open = reading === item.index;
          return (
            <li
              key={item.index}
              class={(counts ? out : dazed) ? "spent" : ""}
              // The box takes a right-click itself; the rest of its line does the same.
              onContextMenu={(event) => {
                if (!used || event.defaultPrevented) return;
                if ((event as Partial<PointerEvent>).pointerType === "touch") return;
                if (event.target instanceof Element && event.target.closest("a")) return;
                event.preventDefault();
                takeBackReaction(instance.id, item.name);
              }}
            >
              {counts ? (
                <ReactionMarks item={item} lane={[instance]} capacity={capacity} bang />
              ) : (
                <span class="mark-bang" aria-hidden="true">
                  !
                </span>
              )}
              <span class="list-reaction-title">
                <button
                  class="list-reaction-name"
                  title="Show it in the statblock"
                  onClick={() => showFeature(instance.sourcePath, instance.id, item.index)}
                >
                  {item.name}
                  {used && out ? <PenStrike seed={`${instance.id}:${item.name}:used`} /> : null}
                </button>
                {item.malice ? (
                  <MaliceCost
                    value={item.malice}
                    short={!used && item.malice > activeEncounter().combat.malice}
                  />
                ) : null}
                {counts ? null : (
                  <em
                    title={
                      dazed
                        ? `${instance.name} is Dazed and can't use free triggered actions`
                        : "Doesn't use up its triggered action"
                    }
                  >
                    free
                  </em>
                )}
              </span>
              {item.trigger ? (
                <p
                  class={`list-trigger ${open ? "open" : ""}`}
                  onClick={(event) => {
                    if (!onBlank(event)) return;
                    const { scrollWidth, clientWidth, scrollHeight, clientHeight } =
                      event.currentTarget;
                    const cut = scrollWidth > clientWidth || scrollHeight > clientHeight + 1;
                    if (open || cut) setReading(open ? null : item.index);
                  }}
                  dangerouslySetInnerHTML={{ __html: richText(item.trigger) }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      {capacity > 1 ? (
        <span class="list-reaction-count">
          {instance.reactions.length} of {capacity} used
        </span>
      ) : null}
    </>
  );
}

const CHARACTERISTICS = ["M", "A", "R", "I", "P"] as const;

function Defence({ label, types }: { label: string; types: string[] }) {
  if (!types.length) return null;
  return (
    <span class="list-defence">
      <small>{label}</small>{" "}
      {types.map((text, index) => (
        <DamageValue key={index} text={text} />
      ))}
    </span>
  );
}

/** The figures' column heads, printed once and kept in view for the whole list. */
function StatHeads() {
  return (
    <div class="list-stats list-stat-heads" aria-hidden="true">
      {CHARACTERISTICS.map((key) => (
        <span key={key} class="ds-glyph" title={characteristicLabel(key)}>
          {key}
        </span>
      ))}
      <span>Size</span>
      <span title="Speed">Spd</span>
      <span title="Stability">Stab</span>
      <span title="Free Strike">FS</span>
    </div>
  );
}

function Stat({
  name,
  value,
  changed,
  note,
}: {
  name: string;
  value: string | number;
  changed?: string | undefined;
  note?: string | undefined;
}) {
  const full = note ? `${name} ${value}, ${note}` : `${name} ${value}`;
  return (
    <span title={full}>
      <b aria-hidden="true" class={changed}>
        {value}
      </b>
      <span class="sr-only">{full}. </span>
    </span>
  );
}

/** The numbers a hero's action asks for (potencies, forced movement), under
    the list's column heads. Every standing creature carries its own: a gap would
    read as missing data. */
function StatCells({ monster }: { monster: Monster }) {
  const was = monster.printed;
  const speed = effectiveSpeed(monster, activeEncounter().combat.activeEffects);
  return (
    <div class="list-stats" role="group" aria-label={`${monster.name} stats`}>
      {CHARACTERISTICS.map((key) => (
        <Stat
          key={key}
          name={characteristicLabel(key)}
          value={signed(monster.chars[key])}
          changed={pen(monster.chars[key], was?.chars[key])}
        />
      ))}
      <Stat name="Size" value={monster.size} />
      <Stat
        name="Speed"
        value={speed.value}
        changed={speed.note ? "pen-num" : undefined}
        note={monster.movement?.toLowerCase()}
      />
      <Stat name="Stability" value={monster.stability} />
      <Stat
        name="Free Strike"
        value={monster.freeStrike}
        changed={pen(monster.freeStrike, was?.freeStrike)}
      />
    </div>
  );
}

/** What only some monsters have: defences, and movement beyond walking,
    climbing and swimming. */
function Exceptions({ monster }: { monster: Monster }) {
  const { immunities, weaknesses } = monster;
  const movement = monster.movement?.toLowerCase() ?? "";
  const unusual = /fly|hover|burrow|teleport/.test(movement);
  if (!immunities.length && !weaknesses.length && !unusual) return null;
  return (
    <div class="list-exceptions">
      <Defence label="Immunity" types={immunities} />
      <Defence label="Weakness" types={weaknesses} />
      {unusual ? <em class="list-movement">{movement}</em> : null}
    </div>
  );
}

/** "Squad 1 · Goblin Warrior 2" as the monster it was named after. */
const printedName = (name: string) => name.replace(/^Squad \d+ · /, "").replace(/ \d+$/, "");

function CreatureRow({ instance, picked }: { instance: CombatInstance; picked: boolean }) {
  void activeEncounter(); // subscribe: the store edits instances in place
  void monstersVersion.value;
  const [preview, setPreview] = useState<number | null>(null);
  const monster = monsterAt(instance.sourcePath);
  const squad = instance.kind === "minion-squad";
  const perMinion = squad && monster ? minionStamina(instance, monster) : 0;
  const health = staminaState(instance.currentStamina, instance.maxStamina, squad);
  const down = health === "down";
  const pickerId = `list:${instance.id}`;
  // Blue is what the Director wrote: an untouched creature is all print.
  const renamed = !!monster && printedName(instance.name) !== monster.name;
  const pick = () => {
    listPick.value = instance.id;
  };
  return (
    <li
      class={`list-row ${hasActed(instance) ? "acted" : ""} ${picked ? "picked" : ""}`}
      data-health={health}
      data-full={instance.currentStamina === instance.maxStamina ? "true" : undefined}
      data-list-row={instance.id}
      data-owlbear-selected={isOwlbearSelectedInstance(instance.id) ? "true" : undefined}
      onClick={(event) => {
        if (onRow(event)) pick();
      }}
      onDblClick={(event) => {
        if (onRow(event)) focusLinkedInstance(instance.id);
      }}
    >
      <div class="list-turns">{down ? null : <TurnBoxes instance={instance} />}</div>
      <div class="list-who">
        <div class="list-ident">
          <button
            class={`list-name ${renamed ? "written" : ""}`}
            aria-current={picked ? "true" : undefined}
            title={`Open ${monster?.name ?? instance.name}'s statblock`}
            onClick={pick}
          >
            {instance.name}
            {down ? <PenStrike seed={`${instance.id}:down`} /> : null}
          </button>
          {perMinion > 0 ? (
            <span class="list-standing" title="Minions standing">
              {standing(preview ?? instance.currentStamina, perMinion)}/{instance.count}
            </span>
          ) : null}
          {down ? <span class="sr-only">Down</span> : null}
        </div>
        {/* Conditions wait out of sight on the downed, and return if they do. */}
        {(instance.conditions.length || health === "winded") && !down ? (
          <div class="list-conditions">
            {health === "winded" ? <span class="list-tag">Winded</span> : null}
            <ConditionChips
              id={instance.id}
              conditions={instance.conditions}
              onRemove={(condition) => removeCondition(instance.id, condition)}
            />
          </div>
        ) : null}
      </div>
      {monster && !down ? <StatCells monster={monster} /> : null}
      <div class="list-stamina">
        <StaminaTrack
          id={instance.id}
          name={instance.name}
          current={instance.currentStamina}
          max={instance.maxStamina}
          perMinion={perMinion || null}
          onPreview={setPreview}
        />
        <StaminaCommandInput
          instanceId={instance.id}
          name={instance.name}
          current={instance.currentStamina}
          max={instance.maxStamina}
          preview={preview}
        />
      </div>
      <div class="list-acts">
        <OwlbearShowToken instanceId={instance.id} name={instance.name} />
        <ConditionAdd instanceId={pickerId} name={instance.name} />
      </div>
      {monster && !down ? (
        <div class="list-notes">
          <Reactions monster={monster} instance={instance} />
          <Exceptions monster={monster} />
        </div>
      ) : null}
      <ConditionPicker id={pickerId} onPick={(condition) => addCondition(instance.id, condition)} />
    </li>
  );
}

/** Open a creature's page and bring one of its abilities into view, unfolded:
    a spent one folds itself, but whoever asks for it wants to read it. */
export function showFeature(path: string, instanceId: string, index: number) {
  listPick.value = instanceId;
  // Two frames: the page renders on the first, and has its size on the second.
  const settled = (then: () => void) => requestAnimationFrame(() => requestAnimationFrame(then));
  settled(() => {
    const fold = document.querySelector<HTMLElement>(
      `.list-page [data-feature="${index}"] .feature-fold[aria-expanded="false"]`,
    );
    if (!fold) return jumpToFeature(path, index);
    fold.click();
    settled(() => jumpToFeature(path, index));
  });
}

function GroupSection({
  group,
  tincture,
  members,
  pickedId,
}: {
  group: Group;
  tincture: number;
  members: CombatInstance[];
  pickedId: string | undefined;
}) {
  const { taken, turns } = turnTally(group.id);
  const done = turns > 0 && taken >= turns;
  // The default groups are single letters, which don't read alone.
  const name = group.name.length < 3 ? `Group ${group.name}` : group.name;
  return (
    <section
      class="list-group"
      data-group={tincture}
      data-flow={group.id}
      data-done={done || !turns ? "true" : undefined}
      aria-label={name}
    >
      <header class="list-group-head">
        <button
          class="acted-toggle"
          aria-pressed={done}
          disabled={!turns}
          aria-label={`${name}: ${done ? "clear turns" : "mark all turns taken"}`}
          title={done ? "Clear this group's turns" : "Mark all of this group's turns taken"}
          onClick={() => markGroupTurn(group.id)}
        >
          {done ? <PenTick seed={`${group.id}:list`} /> : null}
        </button>
        <h3>{name}</h3>
        {/* Nobody yet, or everybody: the section already says so. */}
        {!turns ? (
          <span class="list-tally">All down</span>
        ) : taken && !done ? (
          <span class="list-tally">
            {taken}/{turns} acted
          </span>
        ) : null}
      </header>
      <ul>
        {members.map((instance) => (
          <CreatureRow key={instance.id} instance={instance} picked={instance.id === pickedId} />
        ))}
      </ul>
    </section>
  );
}

function HeroCell({ hero, seat }: { hero: Hero; seat: number }) {
  const name = heroName(hero, seat);
  const pickerId = `hero:${seat}`;
  return (
    <li class={`list-hero ${hero.acted ? "acted" : ""}`} data-flow={pickerId}>
      <button
        class="acted-toggle"
        aria-pressed={hero.acted}
        aria-label={`${name} turn`}
        title={hero.acted ? "Unmark turn" : "Mark turn taken"}
        onClick={() => toggleHeroTurn(seat)}
      >
        {hero.acted ? <PenTick seed={pickerId} /> : null}
      </button>
      <input
        class="instance-name"
        value={hero.name}
        placeholder={`Hero ${seat + 1}`}
        aria-label={`Hero ${seat + 1} name`}
        maxLength={40}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        onChange={(event) => renameHero(seat, event.currentTarget.value)}
      />
      <ConditionAdd instanceId={pickerId} name={name} />
      <HeroShowToken seat={seat} name={name} />
      <HeroTokenNote name={hero.name} />
      {hero.conditions.length ? (
        <div class="list-hero-conditions">
          <ConditionChips
            id={pickerId}
            conditions={hero.conditions}
            onRemove={(condition) => toggleHeroCondition(seat, condition)}
          />
        </div>
      ) : null}
      <ConditionPicker
        id={pickerId}
        onPick={(condition) => {
          if (hero.conditions.includes(condition)) openConditionPickerFor.value = null;
          else toggleHeroCondition(seat, condition);
        }}
      />
    </li>
  );
}

function Heroes({ label, seats }: { label: string; seats: { hero: Hero; seat: number }[] }) {
  return (
    <section class="list-group list-heroes" aria-label={label}>
      <ul class="list-hero-grid">
        {seats.map(({ hero, seat }) => (
          <HeroCell key={seat} hero={hero} seat={seat} />
        ))}
      </ul>
    </section>
  );
}

const count = (n: number, one: string, many = `${one}s`) =>
  n ? `${n} ${n === 1 ? one : many}` : "";

/** Sits on the line the heroes open under, and stays with them. */
function HeroesToggle({ root }: { root: { current: HTMLElement | null } }) {
  const tracking = state.value.ui.listHeroes;
  const synced = owlbearConnection.value.settings?.ringsSync;
  const toggle = () => {
    toggleListHeroes();
    // Two frames: the list settles its scroll and focus on the first.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
        const names = [
          ...(root.current?.querySelectorAll<HTMLInputElement>(".list-hero input") ?? []),
        ];
        find(".list-hero")?.scrollIntoView({ block: "nearest" });
        // Nobody named yet: that's the next thing to do. A touch keyboard
        // would cover the list, so there it waits for a tap.
        if (
          names.length &&
          names.every((input) => !input.value) &&
          matchMedia("(hover: hover)").matches
        )
          names[0]?.focus({ preventScroll: true });
        else if (document.activeElement === document.body)
          find(".list-heroes-toggle")?.focus({ preventScroll: true });
      }),
    );
  };
  return tracking ? (
    <button
      class="list-heroes-toggle hide"
      title={`Names, turns and conditions are kept.${synced ? " Turns stop syncing with Rings Initiative while hidden." : ""}`}
      onClick={toggle}
    >
      Hide heroes
    </button>
  ) : (
    <button
      class="list-heroes-toggle"
      aria-label="Track heroes"
      title={`Track the heroes' turns and conditions here${synced ? ", in step with Rings Initiative" : ""}`}
      onClick={toggle}
    >
      <PlusIcon />
      Heroes
    </button>
  );
}

function SectionHead({
  title,
  counts,
  none,
  children,
}: {
  title: string;
  counts: string[];
  none?: string;
  children?: ComponentChildren;
}) {
  return (
    <header class="list-section-head" data-flow={title}>
      <h2>{title}</h2>
      <span>{counts.filter(Boolean).join(" · ") || none}</span>
      {children}
    </header>
  );
}

const MOVE_MS = 220;

/** When a group or hero changes section, slide everything from where it was,
    keep the scroll where it is, and keep the keyboard on the box just used. */
function useSteadyMoves(root: { current: HTMLElement | null }, order: string) {
  const last = useRef(order);
  const before = useRef<{ tops: Map<string, number>; focus: Element | null; scroll: number }>();
  const parts = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-flow]") ?? [])];
  const list = () => root.current?.querySelector<HTMLElement>(".list-groups");
  if (last.current !== order && root.current)
    before.current = {
      tops: new Map(parts().map((el) => [el.dataset["flow"]!, el.getBoundingClientRect().top])),
      focus: root.current.contains(document.activeElement) ? document.activeElement : null,
      scroll: list()?.scrollTop ?? 0,
    };
  useLayoutEffect(() => {
    last.current = order;
    const was = before.current;
    before.current = undefined;
    if (!was) return;
    list()?.scrollTo({ top: was.scroll, behavior: "instant" });
    if (was.focus && was.focus !== document.activeElement) {
      // A hero's cell is drawn anew in its other section.
      const flow = was.focus.closest<HTMLElement>("[data-flow]")?.dataset["flow"];
      const next = was.focus.isConnected
        ? (was.focus as HTMLElement)
        : parts()
            .find((el) => el.dataset["flow"] === flow)
            ?.querySelector<HTMLElement>(".acted-toggle");
      next?.focus({ preventScroll: true });
    }
    if (prefersReducedMotion()) return;
    const reach = window.innerHeight;
    for (const el of parts()) {
      const from = was.tops.get(el.dataset["flow"]!);
      if (from === undefined) continue;
      const shift = from - el.getBoundingClientRect().top;
      if (Math.abs(shift) < 1) continue;
      el.animate(
        [
          { transform: `translateY(${Math.max(-reach, Math.min(reach, shift))}px)` },
          { transform: "none" },
        ],
        { duration: MOVE_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }, [order]);
}

/** The picked creature's page: what the row leaves out (its name, group,
    captain, map token), then the whole printed statblock. */
function StatblockPage({ instance, onClose }: { instance: CombatInstance; onClose?: () => void }) {
  const encounter = activeEncounter();
  const monster = monsterAt(instance.sourcePath);
  const close = useRef<HTMLButtonElement>(null);
  const squad = instance.kind === "minion-squad";
  const perMinion = squad && monster ? minionStamina(instance, monster) : 0;
  const leads = encounter.combat.instances.find((item) => item.captainId === instance.id);
  const summoner = encounter.combat.instances.find((item) => item.id === instance.summonedBy);
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
  }, [instance.id]);
  return (
    <>
      <div class="list-page-tools" data-group={tinctureOf(instance.groupId)}>
        <input
          class="instance-name"
          value={instance.name}
          aria-label="Creature name"
          onChange={(event) => renameInstance(instance.id, event.currentTarget.value)}
        />
        <select
          class="instance-group"
          aria-label="Activation group"
          title="Activation group"
          value={instance.groupId}
          onChange={(event) => setInstanceGroup(instance.id, event.currentTarget.value)}
        >
          {encounter.groups.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {squad && monster?.withCaptain && !instance.captainId ? (
          <CaptainAdd squad={instance} monster={monster} />
        ) : null}
        <OwlbearTokenActions
          instanceId={instance.id}
          name={instance.name}
          defeated={instance.currentStamina <= 0}
          standingCount={perMinion > 0 ? standing(instance.currentStamina, perMinion) : undefined}
        />
        <button
          class="secondary compact-button"
          title="Remove from the fight · Undo available"
          onClick={() => removeInstance(instance.id)}
        >
          Remove
        </button>
        {onClose ? (
          <button
            ref={close}
            class="icon-button list-page-close"
            aria-label="Close the statblock"
            title="Close (Esc)"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        ) : null}
        {leads ? <span class="captain-note">Leads {leads.name}</span> : null}
        {instance.summonedBy !== undefined ? (
          <span class="summoned-note" title="Summoned during the fight: adds no EV">
            {summoner ? `Summoned by ${summoner.name}` : "Summoned"}
          </span>
        ) : null}
      </div>
      {squad && monster?.withCaptain && instance.captainId ? (
        <SquadCaptain squad={instance} monster={monster} />
      ) : null}
      {monster ? (
        <section class="monster-lane panel" data-path={instance.sourcePath} data-current="">
          <LaneHeader
            monster={monster}
            onLevel={(level) => setLaneLevel(instance.sourcePath, level)}
          />
          <StatblockBody
            monster={monster}
            interactive={true}
            addon={(_feature, index) => abilityMarks(monster, [instance], index)}
            summons={(index) => abilitySummons(monster, [instance], index)}
          />
        </section>
      ) : (
        <p class="lane-loading">
          {isHomebrewMonsterPath(instance.sourcePath)
            ? "Missing homebrew statblock."
            : "Loading statblock…"}
        </p>
      )}
    </>
  );
}

const tinctureOf = (groupId: string) =>
  activeEncounter().groups.findIndex((group) => group.id === groupId) % 6;

export function EncounterList() {
  void monstersVersion.value; // subscribe: names and triggers arrive with the statblocks
  void conditionCatalog.value;
  const { groups, combat } = activeEncounter();
  const root = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(true);
  const view = activeView();
  const empty = !combat.instances.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth) setSplit(el.clientWidth >= SPLIT_WIDTH);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);

  const tracking = state.value.ui.listHeroes;
  const seats = heroRoster(activeEncounter()).map((hero, seat) => ({ hero, seat }));
  const sections = groups
    .map((group, index) => ({
      group,
      tincture: index % 6,
      members: combat.instances.filter((instance) => instance.groupId === group.id),
    }))
    .filter((section) => section.members.length);

  const waiting = ({ group }: { group: Group }) => {
    const { taken, turns } = turnTally(group.id);
    return taken < turns;
  };
  const toAct = sections.filter(waiting);
  const isDown = ({ group }: { group: Group }) => !turnTally(group.id).turns;
  // A group with nobody standing is the last thing to look at.
  const acted = sections
    .filter((section) => !waiting(section))
    .sort((a, b) => Number(isDown(a)) - Number(isDown(b)));
  const allDown = acted.filter(isDown).length;
  const heroesToAct = tracking ? seats.filter(({ hero }) => !hero.acted) : [];
  const heroesActed = tracking ? seats.filter(({ hero }) => hero.acted) : [];
  // With the heroes; without any, on the first line that has room for it.
  const toggleAbove = tracking ? heroesToAct.length > 0 : toAct.length > 0;
  useSteadyMoves(
    root,
    [toAct, acted].map((part) => part.map(({ group }) => group.id).join()).join("|") +
      `|${heroesToAct.map(({ seat }) => seat).join()}|${heroesActed.map(({ seat }) => seat).join()}`,
  );

  const chosen = combat.instances.find((instance) => instance.id === listPick.value);
  // Beside the list the page is never blank, so nothing jumps on the first tap.
  const shown = chosen ?? (split ? sections[0]?.members[0] : undefined);

  const close = () => {
    const id = listPick.value;
    listPick.value = null;
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-list-row="${CSS.escape(id ?? "")}"] .list-name`)
        ?.focus({ preventScroll: true }),
    );
  };

  // A token picked on the Owlbear map finds its row, and its page when there
  // is room for one; it never throws a sheet over the list.
  const pulse = owlbearSelectionPulse.value;
  const followed = useRef(pulse?.seq);
  useEffect(() => {
    if (!pulse || view !== "combat" || pulse.seq === followed.current) return;
    followed.current = pulse.seq;
    if (split) listPick.value = pulse.instanceId;
    root.current
      ?.querySelector(`[data-list-row="${CSS.escape(pulse.instanceId)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [pulse?.seq, view, split]);

  if (empty) return <EmptyFight />;
  const groupSection = ({ group, tincture, members }: (typeof sections)[number]) => (
    <GroupSection
      key={group.id}
      group={group}
      tincture={tincture}
      members={members}
      pickedId={shown?.id}
    />
  );
  return (
    <div
      class={`run-list ${split ? "split" : ""}`}
      data-mapped={owlbearHasTokens() ? "true" : undefined}
      ref={root}
    >
      {/* On a phone the statblock covers the list, so nothing under it takes focus. */}
      <div class="list-groups" inert={!split && !!shown && matchMedia(PHONE).matches}>
        {/* One flat run of siblings, so a group that moves keeps its state. */}
        {[
          <SectionHead
            key="to-act"
            title="To act"
            counts={[count(toAct.length, "group"), count(heroesToAct.length, "hero", "heroes")]}
            none={tracking ? "Everyone has acted" : "Every group has acted"}
          >
            {toggleAbove ? <HeroesToggle root={root} /> : null}
          </SectionHead>,
          heroesToAct.length ? (
            <Heroes key="heroes-to-act" label="Heroes to act" seats={heroesToAct} />
          ) : null,
          <div class="list-ledger" key="ledger">
            <StatHeads />
            <span class="list-stamina-head" aria-hidden="true">
              Stamina
            </span>
          </div>,
          ...toAct.map(groupSection),
          acted.length || heroesActed.length ? (
            <SectionHead
              key="acted"
              title="Acted"
              counts={[
                count(acted.length - allDown, "group"),
                count(heroesActed.length, "hero", "heroes"),
                allDown ? `${allDown} all down` : "",
              ]}
            >
              {toggleAbove ? null : <HeroesToggle root={root} />}
            </SectionHead>
          ) : null,
          heroesActed.length ? (
            <Heroes key="heroes-acted" label="Heroes who acted" seats={heroesActed} />
          ) : null,
          ...acted.map(groupSection),
        ]}
      </div>
      {shown ? (
        <aside
          class="list-page"
          aria-label={`${shown.name} statblock`}
          onKeyDown={(event) => {
            if (split || event.key !== "Escape" || event.defaultPrevented) return;
            event.stopPropagation();
            close();
          }}
        >
          <StatblockPage key={shown.id} instance={shown} {...(split ? {} : { onClose: close })} />
        </aside>
      ) : null}
    </div>
  );
}
