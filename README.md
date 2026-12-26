# Malice Menagerie

A Director-first Draw Steel encounter builder and runner, inspired by FreshCutGrass.

**Live app:** [malice-menagerie.pages.dev](https://malice-menagerie.pages.dev)

No account, no backend — encounters are saved locally in your browser, and the monster statblocks, Malice features, conditions, and linked rules ship with the app as a validated [SteelCompendium](https://github.com/SteelCompendium/data-unified) snapshot. Once the service worker finishes caching on the first visit, the tool works offline without a reload. Homebrew links outside the snapshot can still show previews when online.

## Features

- **Prep & Run views:** Build encounters by dragging monsters into activation groups, balance against your party's EV, then switch to a horizontal kanban board with one always-visible statblock column per monster type.
- **Fast Stamina & turn tracking:** Track individual copies above each statblock, rename creatures inline, enter Stamina as absolute (`20`) or relative (`-12`, `+5`), and mark activations with one click. Advancing the round resets activations and calculates Malice gain automatically.
- **Minions & captains:** Squads share a Stamina pool, show standing minion counts, support adding/removing minions by set or individually (hold `−`/`+` or Shift), attach a creature as captain (applying _With Captain_ benefits and Stamina bonuses), and calculate multi-minion signature damage.
- **Malice features:** Automatically filters Basic and level-eligible family Malice features for the encounter, suggests a balanced 3–4 feature set, and tracks active effects and round expirations.
- **Inline power rolls & conditions:** Click any ability, characteristic, or Malice power roll to roll with edges/banes and highlight the resolved tier in place. Conditions use the SteelCompendium catalog with hover descriptions.
- **Negotiations:** Run Draw Steel social encounters on one screen with Interest (0–5) and Patience (0–5) tracks, all twelve Heroes book archetypes plus one-tap improvised NPCs, motivations and pitfalls, player-first argument resolution (including lies, repeats, Natural 19–20s, and Read the NPC), undoable history, and an inline rules reference.
- **Homebrew Studio & Custom Malice:** Author Draw Steel monsters from scratch, fork/clone any official statblock, or kitbash abilities across the compendium with role-smart starter kits, book baseline math, live statblock preview with test-rolling, inline `@` rule lookup with automatic SteelCompendium linking, custom Malice authoring, and full undo/redo history.
- **Share & import:** Share monsters, custom Malice, encounters (with transitive homebrew bundled automatically), or negotiations via compressed `#s=` URL links or `.json` files (including drag-and-drop import and SteelCompendium JSON support), with revision-aware conflict resolution (`Update`, `Save as copy`, or `Skip`).

## Owlbear Rodeo integration

An optional companion extension connects your encounter directly to an Owlbear Rodeo room — no account or server needed. Malice works identically without it.

**Install:**

1. In Owlbear Rodeo, open **Extensions → Add Custom Extension** and paste:
   `https://malice-menagerie.pages.dev/obr/manifest.json`
2. Enable **Malice Menagerie** in your room.
3. Open the Malice extension in your room and press **Link Malice**, then allow it when the browser asks. From then on, Malice and your room link by themselves whenever both are open in that browser. Browsers that can’t do this show **Connect** instead, which opens Malice in a new tab. You can also start from Malice with a room link (**Settings → Owlbear Rodeo → Use a room link instead**).

**What it does:**

- **Encounter & token sync:** Send a whole encounter or individual combatants to free grid cells (visible or hidden for ambushes), scaled to their Draw Steel monster size. Re-sending is additive and never deletes tokens without asking; defeated or unlinked tokens can be cleaned up from the card or Settings.
- **Token artwork:** Uses readable monster initials by default, with an opt-in toggle in the extension popover for TooManyTokens artwork (custom GM token art is always preserved).
- **Two-way Stamina sync:** Current Stamina and creature maximums stay in sync in both directions, including shared minion squad pools and captain detachment when a captain falls.
- **Map controls:** Hide/reveal tokens (with attached overlays), select, or pan to a creature or squad from its combat card, optionally follow Owlbear token selection back in Malice, and nickname scenes.
- **Compatible OBR extensions:**
  - **Draw Steel Tools:** Automatically links official monster statblocks and minion groups (with a searchable picker for ambiguous matches); homebrew monsters sync tokens, Stamina, squads, conditions, and dice without needing an official statblock entry.
  - **Token Labels / Marked!:** Two-way sync for the nine Draw Steel conditions on creatures (per-minion conditions stay on the map).
  - **Rings Initiative** (opt-in): Two-way sync for activation groups, turns, and rounds. A tracked hero and the player token with the same name share their turn both ways; nothing else on a player's token is changed.
  - **Connected Dice** (opt-in): Rolls Malice ability, characteristic, and Malice power rolls directly in Owlbear (public or GM-only).

## Development & self-hosting

Built with Preact, TypeScript, `@preact/signals`, and Vite 8. Everything compiles to static files in `dist/` (the app at `/` and the Owlbear extension at `/obr/`, with `public/_headers` enabling CORS for `/obr/*`), so you can self-host the whole stack on any static host (e.g. Cloudflare Pages). When hosted over HTTPS, both the app and extension automatically pair with their own origin.

Requires [Bun](https://bun.sh) or pnpm:

```bash
pnpm install
pnpm dev            # app dev server
pnpm dev:obr        # OBR extension dev server (/obr/)
pnpm build          # build app (dist/) + OBR extension (dist/obr/)
pnpm preview        # preview combined production build
pnpm typecheck      # tsc --noEmit
pnpm lint           # oxlint
pnpm fmt:check      # oxfmt --check
pnpm test           # Vitest unit tests
pnpm check          # full typecheck, lint, format, test, and build check
```

For testing the Owlbear bridge locally or running the live-room checklist, see [`obr/HARNESS.md`](obr/HARNESS.md) and [`obr/MANUAL-ACCEPTANCE.md`](obr/MANUAL-ACCEPTANCE.md).

## Compendium data

`public/data/` is generated from SteelCompendium, not hand-edited. A weekly GitHub Actions job runs `pnpm sync:data`, validates the snapshot through the app's own parsers and the invariants in `src/lib/compendium.ts`, then commits and deploys only if everything passes. A schema or meaning change that would break the app fails the job and leaves the last good snapshot in place.

```bash
pnpm sync:data        # snapshot the latest upstream commit (skips when already current)
pnpm sync:data:force  # regenerate even when upstream has not moved
```

The job pushes with `GITHUB_TOKEN`, so `main` must allow that push (or use a PR-based flow instead). A token push does not trigger other Actions workflows, but Cloudflare Pages' Git integration still deploys the commit.

## License and credits

Malice Menagerie is an independent product published under the [DRAW STEEL Creator License](https://www.mcdmproductions.com/draw-steel-creator-license) and is not affiliated with MCDM Productions, LLC.

DRAW STEEL © 2026 MCDM Productions, LLC.

The code is licensed under [AGPL-3.0](LICENSE). Game data comes from [SteelCompendium/data-unified](https://github.com/SteelCompendium/data-unified). The Draw Steel Glyphs font is © 2025 MCDM Productions, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
