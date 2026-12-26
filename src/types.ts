// ---------- Persisted app state ----------

export interface Party {
  heroes: number;
  level: number;
  victories: number;
  bonusMalice: number;
}

/** One hero in the Run list: a name, a turn and conditions. Players keep
    their own Stamina. */
export interface Hero {
  /** The party member this is, when the encounter uses a saved party. */
  id?: string;
  /** "" until the Director names them; shown as "Hero 1", "Hero 2", … */
  name: string;
  acted: boolean;
  conditions: string[];
}

/** Someone in a saved party. Whether they are here is the encounter's to say. */
export interface PartyMember {
  id: string;
  name: string;
}

/** A group the Director plays with, kept for the next encounter. Optional:
    an encounter without one just has a number of heroes. */
export interface SavedParty {
  id: string;
  /** "" until named; then its heroes' names stand in for it. */
  name: string;
  members: PartyMember[];
  /** As last set in one of its encounters, for when it is picked again. */
  level: number;
  victories: number;
}

export interface Group {
  id: string;
  name: string;
}

export interface EncounterItem {
  id: string;
  sourcePath: string;
  groupId: string;
  count: number;
  /** A minion entry: the entry is one squad of `count` minions (at most
      eight). Absent on older minion entries until they are dealt into
      squads (see `normalizeEntries`). */
  squad?: boolean;
  /** Legacy (pre-squad-entry) squad sizes, read only to split old saves. */
  squads?: number[];
}

export type InstanceKind = "creature" | "minion-squad";

export interface CombatInstance {
  id: string;
  sourcePath: string;
  groupId: string;
  /** The prep entry this instance was dealt from. */
  entryId?: string;
  kind: InstanceKind;
  count: number;
  name: string;
  currentStamina: number;
  maxStamina: number;
  /** Turns this creature takes each round; starts from the statblock, adjustable. */
  turns: number;
  /** Turns already taken this round, 0..turns. */
  turnsTaken: number;
  conditions: string[];
  /** Triggered actions used this round (one, for nearly every creature), each
      with the Malice it cost, so taking it back refunds exactly that. */
  reactions: { name: string; malice: number }[];
  /** The round each villain action (1–3) was used in, or 0 while unused. */
  villainRounds: number[];
  /** A minion squad's attached captain (another instance's id). */
  captainId?: string;
  /** Brought onto the board by an ability rather than dealt from a prep
      entry: the id of the creature that summoned it. It has no `entryId`,
      so it adds no EV and prep edits leave it be. */
  summonedBy?: string;
}

export interface ActiveEffect {
  id: string;
  name: string;
  expiresRound: number;
  sourcePath: string;
}

export interface CombatState {
  active: boolean;
  round: number;
  malice: number;
  instances: CombatInstance[];
  activeGroupFilter: string | null;
  activeEffects: ActiveEffect[];
  selectedMaliceFeatureIds: string[];
  maliceSelectionInitialized: boolean;
}

export type SectionName = "encounters" | "negotiations";
export type EncounterView = "builder" | "combat";
/** How Run lays out the fight: statblock columns, or one list by group. */
export type RunLayout = "board" | "list";
export type ViewName = "builder" | "combat" | "talk";
export type SortKey = "name" | "level" | "ev";
export type FacetKey = "roles" | "sizes" | "keywords";

export interface UIState {
  section: SectionName;
  role: string;
  search: string;
  maliceDockOpen: boolean;
  watchOpen: boolean;
  runLayout: RunLayout;
  /** The Run list shows the heroes under the groups. */
  listHeroes: boolean;
  sort: SortKey;
  filtersOpen: boolean;
  sidebarCollapsed: boolean;
  roles: string[];
  sizes: string[];
  keywords: string[];
  levelMin: number | null;
  levelMax: number | null;
  evMin: number | null;
  evMax: number | null;
  fitsBudget: boolean;
  inEncounter: boolean;
  homebrewOnly: boolean;
}

// ---------- Homebrew & future-ready identity metadata ----------

export type HomebrewOriginKind = "local" | "official-fork" | "imported";

export interface HomebrewOrigin {
  kind: HomebrewOriginKind;
  /** Original official SteelCompendium path or upstream canonical UUID. */
  sourceId?: string;
  /** Human-readable name of the source statblock or bundle item. */
  sourceName?: string;
  /** Optional creator attribution preserved across exports and future sharing. */
  author?: string;
  /** Optional license note (e.g. "CC BY-SA 4.0"). */
  license?: string;
}

/**
 * Shared identity & sync envelope on user-authored entities so local records
 * map 1:1 to future backend rows without a schema or ID migration.
 */
export interface EntityMeta {
  /** Globally unique canonical ID (RFC 9562 UUIDv7 for all new records). */
  id: string;
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
  /** Monotonic edit counter for optimistic concurrency & import comparison. */
  revision: number;
  origin?: HomebrewOrigin;
  visibility?: "private" | "unlisted" | "public";
  tags?: string[];
  packId?: string;
}

export interface HomebrewMonster extends EntityMeta {
  name: string;
  level: number;
  organization: string;
  role: string;
  /** Printed EV string (e.g. "12", or "3 for four minions" for minions). */
  ev: string;
  size: string;
  speed: string;
  movement: string;
  stamina: number;
  stability: string;
  freeStrike: string;
  immunities: string[];
  weaknesses: string[];
  withCaptain: string;
  /** Optional explicit override for solo/custom turns per round (defaults from features/1). */
  turnsPerRound?: number;
  chars: Characteristics;
  keywords: string[];
  /** Official SteelCompendium family slug (e.g. "goblin") to inherit official Malice,
      a custom family slug, or "" for none. */
  familyPath: string;
  features: MonsterFeature[];
  /** Canonical UUIDs of custom HomebrewMalice features attached to this monster. */
  maliceIds?: string[];
}

export interface HomebrewMalice extends EntityMeta {
  name: string;
  cost: number;
  costText: string;
  icon: string;
  distance: string;
  target: string;
  keywords: string[];
  effects: FeatureEffect[];
  /** Official or custom family slug, or "" for general / encounter-wide Malice. */
  family: string;
  familyLabel: string;
  minLevel: number;
}

/**
 * A single saved encounter document: party parameters, monster roster,
 * groups, and any in-progress combat. The app holds a library of these
 * and points at one active encounter at a time.
 */
export interface Encounter {
  id: string;
  name: string;
  schemaVersion?: 1;
  createdAt?: number;
  updatedAt: number;
  revision?: number;
  origin?: HomebrewOrigin;
  /** The lens (Prep/Run) this encounter was last left on. */
  view: EncounterView;
  party: Party;
  /** Heroes by seat. `party.heroes` is the count: a missing seat reads as an
      unnamed hero, and seats past the count are kept but not shown. With a
      saved party both follow it, and those seats are the heroes away. */
  heroes?: Hero[];
  partyId?: string;
  /** Members of the saved party who miss this encounter. */
  away?: string[];
  /** When its fight was last under way, to offer the same heroes to the next. */
  playedAt?: number;
  groups: Group[];
  activePrepGroupId: string;
  items: EncounterItem[];
  combat: CombatState;
}

export interface AppState {
  encounters: Encounter[];
  parties: SavedParty[];
  activeEncounterId: string;
  negotiations: Negotiation[];
  activeNegotiationId: string;
  homebrewMonsters: HomebrewMonster[];
  homebrewMalice: HomebrewMalice[];
  ui: UIState;
}

// ---------- Negotiation ----------

/** A motivation the heroes can appeal to, or a pitfall they can stumble
    into. Both live on the NPC; the Director reads them, the players don't. */
export interface NegotiationTrait {
  id: string;
  /** The book's motivation or pitfall name ("Greed", "Higher authority"). */
  name: string;
  /** What it means for this NPC, in the Director's own words. */
  note: string;
  /** Already appealed to: a motivation can only be used once. */
  used: boolean;
  /** Revealed to the heroes by a successful read, or written in from prep. */
  revealed: boolean;
}

/** How the heroes are known to this NPC, if at all. */
export type Renown = "unknown" | "famous" | "infamous";

export interface NegotiationLogEntry {
  id: string;
  /** What the hero did. */
  kind: "argument" | "read";
  title: string;
  /** Optional short memo of what the party offered or said. */
  memo?: string;
  /** The movement it caused, as it was printed when it was applied. */
  result: string;
  /** The roll that decided it, if there was one. */
  roll: string;
  /** The two tracks before it was applied, so it can be taken back. */
  before: {
    interest: number;
    patience: number;
    usedIds: string[];
    revealedPitfallIds?: string[];
  };
  at: number;
}

/** Starting native-language patience bonus (0, +1 for one hero, +2 for 3+). */
export type LanguageBonus = 0 | 1 | 2;

/** One saved negotiation: an NPC the party is trying to move. */
export interface Negotiation {
  id: string;
  name: string;
  /** What the heroes came for, in the Director's words. */
  ask: string;
  /** The archetype it was built from, or "" for a custom NPC. */
  archetype: string;
  attitude: AttitudeKey;
  /** Native-language patience bonus applied at the start of the negotiation. */
  languageBonus: LanguageBonus;
  interest: number;
  patience: number;
  /** How much Renown it takes to move this NPC with fame alone. */
  impression: number;
  renown: Renown;
  motivations: NegotiationTrait[];
  pitfalls: NegotiationTrait[];
  /** What the NPC offers at each interest level, 0–5, in the Director's words. */
  outcomes: [string, string, string, string, string, string];
  log: NegotiationLogEntry[];
  /** Set when the two tracks have reached an end the book describes. */
  ended: Ending;
  /** True when the Director chose "Keep talking" past a terminal track value. */
  overrideEnded?: boolean;
  schemaVersion?: 1;
  createdAt?: number;
  updatedAt: number;
  revision?: number;
  origin?: HomebrewOrigin;
}

// ---------- SteelCompendium source data ----------

/** Shape of a raw unified statblock JSON record. Every field is defensive. */
export interface RawStatblock {
  name?: string;
  level?: number | string;
  organization?: string;
  role?: string;
  ev?: number | string;
  /** A summoned minion's own price, e.g. "2 Malice for two minions". */
  cost?: string;
  keywords?: unknown;
  features?: unknown;
  size?: string | number;
  speed?: string | number;
  stamina?: number | string;
  stability?: string | number;
  free_strike?: string | number;
  freeStrike?: string | number;
  movement?: string;
  immunities?: unknown;
  weaknesses?: unknown;
  with_captain?: string;
  might?: number;
  agility?: number;
  reason?: number;
  intuition?: number;
  presence?: number;
}

export interface FeatureEffect {
  /** A printed label such as "Effect", "Special" or "End Effect". */
  name?: string;
  /** An extra cost printed before the text, e.g. "2 Malice". */
  cost?: string;
  effect?: string;
  roll?: string;
  tier1?: string;
  tier2?: string;
  tier3?: string;
}

export interface MonsterFeature {
  name?: string;
  /** The book's printed icon, as an emoji. */
  icon?: string;
  feature_type?: string;
  ability_type?: string;
  cost?: string | number;
  usage?: string;
  keywords?: string[];
  distance?: string;
  target?: string;
  trigger?: string;
  effects?: FeatureEffect[];
}

export interface Characteristics {
  M: number;
  A: number;
  R: number;
  I: number;
  P: number;
}

export interface Monster {
  id: string;
  path: string;
  book: string;
  familyPath: string;
  slug: string;
  name: string;
  level: number;
  organization: string;
  role: string;
  ev: number;
  evLabel: string;
  defaultQty: number;
  keywords: string[];
  ancestry: string;
  size: string | number;
  speed: string | number;
  stamina: number;
  stability: string | number;
  freeStrike: string | number;
  /** Movement modes beyond walking ("Fly, hover"), or "" when none. */
  movement: string;
  immunities: string[];
  weaknesses: string[];
  /** A minion's bonus while led by a captain, or "". */
  withCaptain: string;
  /** Turns per round, read from a solo's "Solo Turns" trait; 1 otherwise. */
  turnsPerRound: number;
  chars: Characteristics;
  features: MonsterFeature[];
  source: string;
  raw: RawStatblock;
  /** On a statblock at another level, the statblock as printed. */
  printed?: Monster;
  /** Set on user-authored or imported homebrew statblocks. */
  isHomebrew?: boolean;
  homebrewId?: string;
  origin?: HomebrewOrigin;
  customMaliceIds?: string[];
}

export interface CatalogEntry {
  path: string;
  book: string;
  familyPath: string;
  slug: string;
  derivedName: string;
  monster: Monster | null;
  error: boolean;
  isHomebrew?: boolean;
}

// ---------- Malice ----------

export interface RawMaliceSection {
  label?: string;
  text?: string;
  body?: string;
  effect?: string;
}

export interface RawMalicePowerRoll {
  roll?: string;
  tiers?: { low?: string; mid?: string; high?: string };
}

export interface RawMaliceItem {
  name?: string;
  icon?: string;
  cost?: string | number;
  malice?: string | number;
  body?: string;
  intro?: string;
  usage?: string;
  distance?: string;
  target?: string;
  power_roll?: RawMalicePowerRoll;
  effects?: FeatureEffect[];
  sections?: RawMaliceSection[];
  keywords?: string[];
}

export interface RawMaliceRecord {
  name?: string;
  level?: number | string;
  features?: unknown;
  content?: string;
}

export type MaliceScope = "basic" | "family";

export interface MaliceFeature {
  id: string;
  path: string;
  name: string;
  cost: number;
  costText: string;
  /** The book's printed icon, as an emoji. */
  icon: string;
  effects: FeatureEffect[];
  distance: string;
  target: string;
  keywords: string[];
  source: string;
  tokens: string[];
  scope: MaliceScope;
  family: string;
  familyLabel: string;
  minLevel: number;
  blockName: string;
  isHomebrew?: boolean;
  homebrewId?: string;
  origin?: HomebrewOrigin;
}

export interface MaliceGroup {
  id: string;
  label: string;
  subtitle: string;
  /** Another family's features, open to a family in this encounter. */
  borrowed?: boolean;
  features: MaliceFeature[];
}

// ---------- Conditions ----------

export interface ConditionEntry {
  path: string;
  name: string;
  slug: string;
  description: string | null;
}

// ---------- Misc ----------

export interface PowerRollResult {
  total: number;
  tier: 1 | 2 | 3;
  bonus: number;
  label: string;
  edge: EdgeState;
  dice: [number, number];
  /** A natural 19 or 20: always tier 3, whatever the bonus, edges or banes. */
  critical: boolean;
}

export type EdgeState = "double-bane" | "bane" | "normal" | "edge" | "double-edge";

export interface ParsedEv {
  unit: number;
  label: string;
  suggestedQty: number;
}

export interface Difficulty {
  label: string;
  tier: "trivial" | "easy" | "standard" | "hard" | "extreme";
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** A track the negotiation runs on: how eager the NPC is, and how much
    arguing they will sit through. Imported from the rules module so the
    saved state and the printed rules can never disagree. */
export type AttitudeKey = "hostile" | "suspicious" | "neutral" | "open" | "friendly" | "trusting";
export type Ending = "interest-5" | "interest-0" | "patience-0" | null;
