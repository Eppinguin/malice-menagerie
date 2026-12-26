---
version: 1
slug: "src-components-app-tsx"
primary_target: "src/components/App.tsx"
related_targets: ["src/styles.css"]
---

# Surface brief: Malice Menagerie app (Prep + Run)

Scope: whole app shell, Prep view, Run view, drawers/menus. Visitor mode: Operate.
Audience: Draw Steel Directors at the table (laptop, tablet touch, VTT-side monitor), mid-combat, often dim light.
Task: build and balance an encounter; run it with Malice, rounds, stamina, conditions, rolls.
Constraints: every function, state, and copy preserved; light page default with a night page variant for dim rooms.

## Direction contract

THESIS: The app is the Monsters book lying open on the Director's table: printed statblocks set exactly in the Monsters book's grammar (grey header panels, slab-serif names, glyph icons), and the Director's live marks (stamina, ticks, rolls) written on top in blue ballpoint and yellow highlighter. Refuses the dark SaaS dashboard of boxed cards and a single neon accent.

OWN-WORLD: User-pinned book fidelity (from the user's Ajax page scans): white stock, black ink, grey gradient header panels, thin rules with a centred V-notch, bold slab-serif (Bitter) for names, labels and rules text in normal case; Poppins ExtraBold capitals only where the book uses its black page tab (running head, nav, buttons, small labels). MCDM's Draw Steel Glyphs (CC BY-SA 4.0) for tier badges, ability icons, distance/target marks, characteristic blocks and potency blocks. App layer on top: ballpoint blue for everything the Director writes, one yellow highlighter swipe for the rolled tier, crimson reserved for Malice. Flat black spine with the active tab cut from page stock. Night page: same roles on charcoal stock.

STORY: The Director recognises a Draw Steel statblock instantly, finds the round and Malice pool at a glance in the running head, marks acted creatures and stamina in "their pen", and sees the rolled tier highlighted as if marked by hand.

FIRST VIEWPORT: Run view. Left: cloth spine (wordmark, Prep/Run ribbons, encounters). Top: running head with "ROUND 3" in tab capitals left; right, a crimson Malice cartouche with -/+ and "+N next", the acted tally, and a solid ink "Next round" button; a double rule beneath. Below: collapsible Encounter Malice strip, then statblock columns side by side separated by vertical rules, each opening with the book's grey header panel.

FORM: The Bestiary Page, position 1 on my ordered list (my pick, chosen by the user over the roll). Seed key a1742ee7.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Settings and optional integrations

Remove dedicated Owlbear navigation. Group the page theme and optional integrations under one Settings entry, including collapsed and mobile navigation. Settings opens a compact non-modal popover; Owlbear starts collapsed for disconnected users. The running head shows Connecting… while pairing, then a direct Send tokens action when connected (Sending… while busy). Keep its action label visible on phones. Connection setup remains in Settings. Expand connection and token controls on demand; retain controller behavior. Use existing page tokens and Bitter typography. Bound expanded content to the viewport with scrolling.

## Run list view

A second Run layout beside the statblock board, switched with `Board | List` in the Run strip (`ui.runLayout`, Board is the default). Same fight, same undo history.

- Job: one glance answers who still acts, who is hurt, what is on them, what can react. One tap for each common action.
- Two sections, `To act` and `Acted`, each in Prep order. A group moves once, when its last turn is marked, and back on undo or a new round; rows inside it never re-sort. No "acting now": it would add a step to every turn. The group box marks every turn the group has left, a solo's later ones too; ticked again, it clears them. Done groups and acted creatures step back; the downed are struck through in place.
- Row: turn boxes, name, stats, Stamina, + condition; under it Winded and conditions, then triggered actions, then exceptions. Rename, group, captain, map token and remove live on the statblock side.
- Stats read as a ruled ledger: letter blocks and bold labels once, on a pinned line shared with `To act`; under them the values in the statblock's light 16px figures on the name's line, on every standing creature (skipping duplicates read as missing data). Never a label repeated per row. Immunities, weaknesses and unusual movement share one line below, only when present. Stats are hidden when the list is 580px or narrower. Level and effect changes are in pen.
- Turn counts everywhere leave out the downed. A downed row is only its struck name and 0; its conditions return if it does. Groups with nobody standing sort last.
- Quiet until something happens: an untouched creature is all print (ink name, plain figure, grey Stamina bar). Pen blue appears only for what the Director changed: damage, conditions, ticks, a new name. The Stamina bar always stands and never changes on hover. The + shows on hover, focus or the picked row (always, borderless, on touch). A group's tally shows only while it is part way through.
- A solo's turn boxes stack in the list, so every name starts on one edge.
- Every triggered action has its own line, never "+N": a boxed "!" to tick (it spends the creature's use for the round) or a bare "!" and `free`, the name (opens it in the statblock; the box alone marks, with its reach grown to the name, and a right-click anywhere on the line takes back), then the trigger on one line (a tap unfolds it when cut; two lines under the name when narrow). When the creature has none left, the used name is struck and its counting lines step back; free ones stay, unless it is Dazed. Triggers start on the figures' left edge wherever the name fits before it. Only a creature with several uses a round (Ajax) gets a count. Lines never re-sort.
- The picked creature's statblock is the facing page from 860px of list width; below that it slides over the list, full screen on phones.
- Malice features sit in the strip as price + name (pay / read and roll); `Choose` opens the full Malice dock. Villain actions stay one numbered line for the whole fight.
- Tracking heroes is optional and off by default ("+ Heroes" on the "To act" line, where they open; "Hide heroes" stays on the line above them and keeps names, turns and conditions). When on, heroes sit first in each section: name, turn, conditions; no Stamina. Names carry to new encounters and are never included in share links. With Rings sync on, a hero and the one token in Rings with the same name (or label) share their turn, both ways; Malice writes nothing else to a player's token. Only changes are passed on, and a new round gives turns back. A quiet note under the name says when no token, or more than one, matches.
- On the map: a creature with a token shows Select and Locate beside the +, on the hovered or picked line, and only while Owlbear is connected. The room comes from the figures' slack and the page, never from the names. Where that room is missing, and on touch, they are with the statblock. Hide, send and remove always are. A hero matched to a token shows the same two over the end of its name (on touch, under it).
