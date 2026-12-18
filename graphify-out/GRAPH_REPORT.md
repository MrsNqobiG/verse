# Graph Report - gab  (2026-12-18)

## Corpus Check
- 72 files · ~67,539 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .rules 1)

## Summary
- 753 nodes · 1575 edges · 29 communities (27 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.85)
- Token cost: 232,825 input · 0 output

## Community Hubs (Navigation)
- App shell and cloud sync
- Voice and read-aloud
- Study notes data
- Game spec updates (Dec 16)
- App routes and screens
- Decisions overriding spec
- Build and asset scripts
- Study plans and sessions spec
- Spec rules, check-in, admin
- Runtime dependencies
- Games and accessibility spec
- Content tab and platform spec
- Sound tests
- Vibe Check quizzes code
- Bible tab spec
- Data model and prayer spec
- TypeScript config
- Lint and test tooling
- Onboarding, Connect, payments spec
- Partners, Circles, safety spec
- Package metadata
- Support modes and journals spec
- npm scripts
- Sound wiring tests
- End-to-end tests
- Natural voice worker
- Vite build
- Speech recognition

## God Nodes (most connected - your core abstractions)
1. `31 Spec Updates 15-16 December 2026` - 38 edges
2. `31 Full Product Specification` - 32 edges
3. `Study Tab (STU)` - 30 edges
4. `usePersist()` - 28 edges
5. `Bible()` - 28 edges
6. `You()` - 26 edges
7. `Study()` - 22 edges
8. `play()` - 20 edges
9. `Games - Play (GAM)` - 20 edges
10. `tap()` - 19 edges

## Surprising Connections (you probably didn't know these)
- `Verse description: Bible, study, games, content and global connect` --conceptually_related_to--> `App name Verse, tagline To Shameless Workmen (2 Tim 2:15)`  [INFERRED]
  index.html → docs/spec/decisions.md
- `Game names are LEGAL_REVIEW (no Hasbro/Mattel names)` --semantically_similar_to--> `Legal note: Hasbro and Mattel trademarks`  [INFERRED] [semantically similar]
  docs/spec/decisions.md → docs/spec/31-spec-updates-2026-12-16.md
- `App()` --calls--> `CloudBoot()`  [EXTRACTED]
  src/App.tsx → src/components/CloudBoot.tsx
- `App()` --calls--> `Shell()`  [EXTRACTED]
  src/App.tsx → src/components/Shell.tsx
- `App()` --calls--> `Bible()`  [EXTRACTED]
  src/App.tsx → src/screens/Bible.tsx

## Import Cycles
- 2-file cycle: `src/lib/bible.ts -> src/lib/offlineBible.ts -> src/lib/bible.ts`

## Hyperedges (group relationships)
- **Bible Reading Plan System** — docs_spec_31_product_spec_reading_plans, docs_spec_31_product_spec_standard_plans, docs_spec_31_product_spec_build_own_plan, docs_spec_31_product_spec_theme_plans, docs_spec_31_product_spec_thread_plans, docs_spec_31_product_spec_auto_adjust_plans, docs_spec_31_product_spec_time_estimates [EXTRACTED 1.00]
- **Sourced Content Verification** — docs_spec_31_product_spec_pipeline, docs_spec_31_product_spec_verse_checker, docs_spec_31_product_spec_review_status, docs_spec_31_product_spec_needs_source, docs_spec_31_product_spec_source_register [EXTRACTED 1.00]
- **Lots as Randomness Mechanic** — docs_spec_31_product_spec_lots_mechanic, docs_spec_31_product_spec_lots_ludo, docs_spec_31_product_spec_armour_trivia, docs_spec_31_product_spec_adventure_rpg, docs_spec_31_product_spec_cast_lots_prayer [INFERRED 0.85]
- **Vibe Check quiz system (engine, builder, guardrails, privacy)** — spec_gam_109, spec_gam_110, spec_gam_111, spec_gam_112, spec_gam_114 [EXTRACTED 1.00]
- **Study lens content model (decisions implemented via study data files)** — docs_spec_decisions_inside_the_story, docs_spec_decisions_meanwhile_in_the_world, docs_spec_decisions_family_tab, docs_study_writing_guide_world_ts, docs_study_writing_guide_people_ts, docs_study_writing_guide_passages_ts [INFERRED 0.85]
- **Game naming legal compliance** — spec_gam_010, docs_spec_31_spec_updates_2026_12_16_legal_review, docs_spec_31_spec_updates_2026_12_16_trademark_note, docs_spec_31_spec_updates_2026_12_16_open_decision_4, docs_spec_decisions_game_names_legal_review [EXTRACTED 1.00]

## Communities (29 total, 2 thin omitted)

### Community 0 - "App shell and cloud sync"
Cohesion: 0.07
Nodes (66): firebase, CloudBoot(), Shell(), TABS, Tabs(), announceVoice(), canHear(), setDwell() (+58 more)

### Community 1 - "Voice and read-aloud"
Cohesion: 0.07
Nodes (66): vitest, bestVoice(), GOOD, hearOnce(), listenRate(), speak(), speakVerses(), stopSpeaking() (+58 more)

### Community 2 - "Study notes data"
Cohesion: 0.06
Nodes (63): Custom, GENESIS_27, LUKE_19, NOTES, notesFor(), Perspective, Point, Sourced (+55 more)

### Community 3 - "Game spec updates (Dec 16)"
Cohesion: 0.05
Nodes (58): Classic card games cheeky bios (Appendix A.19), 31 Spec Updates 15-16 December 2026, Forgive me? button, LEGAL_REVIEW status for game names, Lots Ludo (replaced game), Open decision 4: game names and trade dress, Pilgrim mode (Bunyan's The Pilgrim's Progress), PIPE content review pipeline (+50 more)

### Community 4 - "App routes and screens"
Cohesion: 0.10
Nodes (44): react@^19.1.0, react, react-router-dom, App(), Avatar(), BRAND_ORANGE, Icon(), LIPS_PATH (+36 more)

### Community 5 - "Decisions overriding spec"
Cohesion: 0.07
Nodes (30): Decisions that change the spec, Open decision 1: app name, Rule 0.1.8 git identity, Copy-voice note, Custom schema (name, what, inPassage, refs), Writing a Study chapter (guide), Family entry rules (stated relationships, only list), History points (+22 more)

### Community 6 - "Build and asset scripts"
Cohesion: 0.05
Nodes (25): sharp@^0.35.6, sharp, JOBS, S, jobs, JOBS, veil, wash (+17 more)

### Community 7 - "Study plans and sessions spec"
Cohesion: 0.09
Nodes (26): Auto-adjusting Plans and Busy-week Mode (STU-097/098), Before -> Through -> After Flow (STU-030..033), Beyond Nature Journal Series (STU-082), Build Your Own Plan (STU-091), 'But God' Cards (STU-080), Cross-reference Map 'Connections' (STU-045), Find the Verses in a Document (STU-019), Plan / UserPlan Entity (+18 more)

### Community 8 - "Spec rules, check-in, admin"
Cohesion: 0.10
Nodes (22): Admin and Moderation Console (ADM), 31 Christian Hub App (working name), Build Sequence M1-M9, Daily Check-in (CHK), 31-copy-library.csv, Copy and Encouragement Lines (COPY), COST_FLAG Marker, Early-warning Plan (CHK-010) (+14 more)

### Community 9 - "Runtime dependencies"
Cohesion: 0.10
Nodes (19): dependencies, firebase@^12.19.0, @fontsource/josefin-sans@^5.3.1, @fontsource-variable/atkinson-hyperlegible-next@^5.3.1, @fontsource-variable/inter@^5.3.2, @fontsource-variable/lora@^5.3.1, @fontsource-variable/montserrat@^5.3.1, lucide-react@^1.92.0 (+11 more)

### Community 10 - "Games and accessibility spec"
Cohesion: 0.10
Nodes (19): Accessibility (ACC), Biblical Adventure RPG (GAM-021), AI Study Companion (deferred), Armour of God Trivia Board (GAM-022), Bible Bingo (GAM-025), Deferred Features, Difficulty Levels Seed->Cedar (GAM-003), Game Night Mode (GAM-004) (+11 more)

### Community 11 - "Content tab and platform spec"
Cohesion: 0.09
Nodes (21): Architecture (ARC), Capacitor Native Packaging (Play / App Store), Church Finder (CON-051), Content Tab (MED), Creator Profiles (MED-050/051), ECTA Take-down Workflow (LEG-015), For You Feed and Ranking (MED-070..077), Firebase Backend (+13 more)

### Community 12 - "Sound tests"
Cohesion: 0.13
Nodes (8): FakeCtx, FakeGain, FakeNode, FakeOsc, FakeParam, load(), started, store

### Community 13 - "Vibe Check quizzes code"
Cohesion: 0.19
Nodes (16): CHARACTER, DISCIPLE, groupRead(), Quiz, QUIZ_OF_THE_WEEK, QUIZZES, Result, score() (+8 more)

### Community 14 - "Bible tab spec"
Cohesion: 0.20
Nodes (15): API.Bible, Bible Brain (Faith Comes By Hearing), Bible Tab (BIB), Chapter Compare with Synced Scroll (BIB-022/023), Listen Mode (BIB-013), Nave's Topical Bible, Parallel Accounts (BIB-025), Public-domain Bible Corpora (BIB-001) (+7 more)

### Community 15 - "Data model and prayer spec"
Cohesion: 0.12
Nodes (14): Random Prayer 'Cast Lots' (CON-004), Data Model (Core Entities), Discreet Mode (DISC-001), CheckIn Entity [SPI], GameRoom Entity, PrayerRequest / PrayerAction Entity, StudyContent Entity, User Entity (+6 more)

### Community 16 - "TypeScript config"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+7 more)

### Community 17 - "Lint and test tooling"
Cohesion: 0.17
Nodes (14): devDependencies, @eslint/js@^9.39.5, eslint-plugin-jsx-a11y@^6.10.2, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript@^5.8.0, typescript-eslint@^8.76.0, vitest@^3.2.0 (+6 more)

### Community 18 - "Onboarding, Connect, payments spec"
Cohesion: 0.16
Nodes (14): Canon Selection (BIB-005), Feature Flags / Remote Config, Global Connect (CON), Granular Consent (LEG-002), Needs with Region Unlock (CON-030..038), Identity and Onboarding (ONB), Partner Network (CON-020..025), Payments and Donations (PAY) (+6 more)

### Community 19 - "Partners, Circles, safety spec"
Cohesion: 0.18
Nodes (11): Accountability: Partners and Circles (STU-100..107), Challenges and Your Year in the Word (STU-103), Community: Circles, Interest Groups, DMs (CON-050), Partner Nudges and Passage-linked Discussion Threads (STU-104), Partnership / Circle Entity, Films and Publications Act Handling (LEG-020), Focus Mode (SUP-002), Minors Protection (SAFE-004) (+3 more)

### Community 20 - "Package metadata"
Cohesion: 0.17
Nodes (11): description, eslint@^9.39.5, @types/react@^19.1.0, @types/react-dom@^19.1.0, name, private, type, version (+3 more)

### Community 21 - "Support modes and journals spec"
Cohesion: 0.20
Nodes (10): Calm Mode (SUP-001), Crisis Safety Net (SUP-009), Gentle Mode (SUP-003), Grounded Mode (SUP-004), Guilt & Grace Journal (STU-074), Hard Day Mode (STU-121), Study Journals (STU-070..079), Step In Journal (STU-070) (+2 more)

### Community 22 - "npm scripts"
Cohesion: 0.18
Nodes (11): scripts, build, check, check-copy, corpus, dev, e2e, lint (+3 more)

### Community 23 - "Sound wiring tests"
Cohesion: 0.28
Nodes (4): f(), Fake, nav, Spec

### Community 24 - "End-to-end tests"
Cohesion: 0.29
Nodes (5): SCREENS, @axe-core/playwright@^4.14.1, @playwright/test@^1.66.0, @axe-core/playwright, @playwright/test

### Community 25 - "Natural voice worker"
Cohesion: 0.40
Nodes (3): kokoro-js@^1.2.1, kokoro-js, In

### Community 26 - "Vite build"
Cohesion: 0.40
Nodes (4): vite@^7.0.0, @vitejs/plugin-react@^5.0.0, vite, @vitejs/plugin-react

## Knowledge Gaps
- **69 isolated node(s):** `31 Christian Hub App (working name)`, `Spec ID Convention (e.g. BIB-012)`, `COST_FLAG Marker`, `React + TypeScript (Vite) PWA`, `Capacitor Native Packaging (Play / App Store)` (+64 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 248 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `sharp` connect `Build and asset scripts` to `Package metadata`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `31 Christian Hub App (working name)`, `Spec ID Convention (e.g. BIB-012)`, `COST_FLAG Marker` to the rest of the system?**
  _69 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App shell and cloud sync` be split into smaller, more focused modules?**
  _Cohesion score 0.06518987341772152 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App routes and screens` to `App shell and cloud sync`, `Voice and read-aloud`, `Study notes data`, `Runtime dependencies`, `Vibe Check quizzes code`, `Package metadata`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `Voice and read-aloud` be split into smaller, more focused modules?**
  _Cohesion score 0.06631578947368422 - nodes in this community are weakly interconnected._
- **Why does `react-router-dom` connect `App routes and screens` to `App shell and cloud sync`, `Voice and read-aloud`, `Study notes data`, `Runtime dependencies`, `Vibe Check quizzes code`, `Package metadata`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `Study notes data` be split into smaller, more focused modules?**
  _Cohesion score 0.05664568678267309 - nodes in this community are weakly interconnected._