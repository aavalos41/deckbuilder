# Tasks

Work top to bottom. Each task should be one small, shippable change (tests + build pass, then push).
Move finished tasks to **Done** with the date. Add new ideas to **Backlog**.

## Up next
(nothing queued — pull from Design or Backlog)

## Design (decide in a project chat, not code)
- **Core identity / twist.** The current base (3 energy, Strike/Defend, intents, Vulnerable/Weak/Poison,
  relics, branching map) is very close to Slay the Spire. Pick 1–2 signature mechanics that make this game
  its own *before* adding lots of content, and rename generic terms to fit a theme.
  - **Candidate: fixed 4-card hand, draw-on-play** (Wildfrost-style) instead of discard-all/draw-5 each
    turn. Always exactly 4 cards; playing one immediately draws its replacement. A real identity shift,
    not just a UI tweak — reworks Focus/Commune (useless or OP against a hard cap; needs a different
    effect) and changes deck-cycling math (enough energy lets you cycle most of the deck in one turn).
    2026-12-11: shelved for now in favour of just fixing the hand's visual jump (below); still worth
    a proper look whenever this item gets picked up for real.
- **Setting and tone.** Leaning Nahua: the last night of the 52-year cycle, travel to light the New Fire
  before the tzitzimimeh descend. Codex-style art, glyph icons, bar-and-dot counters. Levers: Class
  (Warrior, Shaman — Shaman prioritised over Tlacuilo, which felt harder to grasp) + Patron (Jaguar, Eagle).
  Names/mechanics locked in task 5b; still no art/full theme pass.

## Backlog
- Warrior has no class-only card pool yet (all old cards are neutral). Consider moving Strength cards
  (Inflame, Flex, Bash, Cleave) into it so Shaman runs don't see them.
- Show dodge/crit chance as chips when a this-turn boost is active.
- **Card and enemy art.** Pick one consistent style first (e.g. single-colour silhouettes/icons) and an asset
  pipeline with clear licensing (own work, commissioned, or generated with rights you're happy to sell under).
  Cards keep working without art; art is an optional `image` field on card/enemy data.
- Card upgrades at rest sites (unblocked once task 6 lands)
- Real shop: gold economy, buying cards/relics, card removal (node already exists in task 6, stubbed)
- Mystery/event nodes — needs a branching-choice event system, bigger than the map itself
- Elite tiers / mini-bosses as a distinct step up from regular elites
- Run history / stats screen (best floor, wins, seed)
- Share a seed via URL (`?seed=123`)
- Simple sound effects (toggleable)
- More characters
- Play Store wrapper (Capacitor or TWA)

## Done
- 2026-12-11 — Animation pass (combat): `App.tsx`'s `Combat` diffs the player/enemy HP and
  block before vs. after `playCard`/`endTurn` and turns the deltas into floating `-N`/`+N`/
  `+N 🛡` numbers (`.fx-number`, floats up and fades, `styles.css`) plus a brief shake on
  whichever side got hit (`.shake`, reset via `onAnimationEnd` so it can replay). The HP bar
  already eased width; bumped to 0.3s to match. Enemy intent gets a scale pulse when `c.turn`
  changes. New cards in hand (drawn, not just re-rendered) play a slide-up `cardIn` on mount,
  since React only mounts genuinely new `card.uid` keys. Playing a card spawns a short-lived
  fixed-position ghost (`.card-fly`, `Card` now `forwardRef` so its DOM rect can be measured)
  that flies from the card's on-screen position to the enemy section via a JS-measured,
  CSS-transitioned transform (data-driven, so plain `@keyframes` can't do it — still no
  animation library). A blanket `prefers-reduced-motion: reduce` override collapses every
  animation/transition duration to ~0. All net-per-action, not a step-by-step replay of
  multi-hit turns — enough feedback for a hobby-scale change, not a combat log replayer.
- 2026-12-11 — Map layout + icon pass: `.map__layer` is now a CSS grid with `--slots`
  (the widest layer's node count, set from JS) fixed-width columns shared by every layer;
  each node gets an explicit `grid-column-start` from its index, centered within the shared
  slots, so columns stay aligned top to bottom instead of each row centering independently
  (`MapView.tsx`, `styles.css`). Replaced the full emoji `ICONS` set (incl. the 🏺 quick-fix)
  with a small flat single-colour SVG glyph set, one file (`src/ui/MapIcons.tsx`,
  `NodeIcon`), consistent weight/style across fight/elite/rest/shop/treasure/boss. Rough
  first pass, not a full art pass (still backlogged) — easy to refine later since each
  icon is one `path` string.
  **Reverted 2026-12-11**: didn't read better than the emoji on-device, back to `ICONS`
  (incl. 🏺), `MapIcons.tsx` deleted. The grid layout fix stays — also centered
  `.map__layers` itself (`margin: 8px auto`, it was hugging the left edge on-device since
  `.screen` doesn't center a narrower flex child by default). Custom icons are still
  backlogged under "Card and enemy art" if revisited later.
- 2026-12-11 — Map lines + visited markers: `MapView.tsx` measures each rendered node's DOM
  position (via refs, recalculated on resize) and draws an SVG overlay of lines for every
  `node.next` edge — dim for locked, brighter accent for already-walked, bold accent for the
  edges currently choosable from `run.position`. Visited (non-current) nodes get a small ✓
  badge in `.map__node-check` instead of relying on `opacity` alone. Confirmed via a headless
  screenshot at phone width that the data was already correct (an edge crossing from one side
  to the other, e.g. elite-right to fight-left, is a real connection, just unreadable without
  a line) — the remaining visual drift is `.map__layer` centering independently per row, left
  for task "Map layout + icon pass" below.
- 2026-12-10 — Branching map: `src/engine/map.ts` (new) generates a seeded `GameMap` — a single
  fight entry node, 6 branching layers (2-4 nodes each, 1-2 edges forward, every node has an
  incoming edge), then a boss node fed by the whole last layer. Node types: fight, elite, rest,
  shop, treasure, boss. A rest node is guaranteed in the back two layers; no shop/treasure in the
  layer right before boss. `RunState.map/position/visited` replace `encounters`/`floor`; `RunPhase`
  gains `map`/`rest`/`shop`. `chooseNode` walks the map, `rest`/`leaveShop` resolve their nodes.
  Elites deal ×1.25 attack damage and have ×1.5 HP (`ELITE_*_MULT` in `combat.ts`) and always grant
  a relic choice on win, replacing the old floor-based `RELIC_FLOORS`; treasure grants one relic
  outright. Shop is a stub screen ("nothing to buy yet") — real shop is backlogged. Save version 7.
  `MapView.tsx` renders the layers bottom-to-top as tappable icons. A full-run smoke test
  (`engine.test.ts`) auto-plays every seed 0-19 to victory, which caught `chooseNode` forgetting to
  set `phase: 'combat'` before starting a fight.
- 2026-11-17 — Loadout sources (Class + Patron): `src/data/loadouts.ts` (Warrior, Shaman, Jaguar, Eagle),
  `LOADOUT_KINDS` config, `buildRunLoadout` merges starter decks / pools / passive relics; run stores
  `loadout`. Neutral `REWARD_POOL` = non-starter cards no source claims. New effects: `damage.lifesteal`,
  `gainChance`, `chanceThisTurn` (lasts until your next turn, so dodge covers the enemy turn). Dodge/crit
  rolled per hit, only when the chance is > 0. Passives are relics, never offered as rewards. Title-screen
  picker. Save version 6.
- 2026-11-17 — Exhaust + exile pile: `exhaust?: boolean` on `CardDef`; played exhaust cards go to
  `combat.exile` (never reshuffled, fresh each combat). Cards show "Exhaust.", combat shows Exile count.
  No cards use it yet (5b). Save version 5.
- 2026-11-02 — Relics: data in `src/data/relics.ts` (Whetstone, Iron Ring, Lantern, Ember Heart, Spiked Glove),
  hooks combatStart / turnStart / cardPlayed / combatEnd via `fireRelics`. Pick 1 of 2 after floors 1 and 3
  (`RELIC_FLOORS`), relic chips under player HP. Save version 4.
  Later: `damageTaken` hook, counter relics, relic rarity, shop.
- 2026-11-02 — Rarity-weighted rewards: each slot rolls common 60 / uncommon 30 / rare 10 (`RARITY_WEIGHTS`
  in `cards.ts`), no duplicates, falls back to the most common rarity left. `weightedIndex` in `rng.ts`.
- 2026-11-02 — Strength cards: Inflame (1, rare until Exhaust/powers exist) and Flex (0, common). New effect
  `gainStrength` (`temporary` flag) and `strengthDown` status that removes temp Strength at end of your turn.
  Save version bumped to 3.
- 2026-10-28 — Status cards: Expose, Cripple, Toxin, Venom Strike, Brace, Catalyst (cost 2 / rare until Exhaust
  exists). New effects `multiplyStatus` and `removeStatus`. Enemies: Spore Toad (applies Weak, tiers 1–2),
  Hex Archer (applies Vulnerable, tiers 3–5).
- 2026-10-25 — Status effects: Vulnerable, Weak, Poison on player and enemies. `applyStatus` card effect,
  `debuff` enemy intent, shared `attackDamage` (strength → weak → vulnerable, round down), tappable status chips.
  Timing: Vuln/Weak lose 1 stack at end of round (after the enemy acts); stacks an enemy applied that round
  skip their first tick, so n = n turns where it matters for either side. Poison ticks at start of owner's turn.
- 2026-10-24 — Initial game: combat engine, 12 cards, 6 enemies, 5 fights + boss, rewards, saves, PWA, deployed.
