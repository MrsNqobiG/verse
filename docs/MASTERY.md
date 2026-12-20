# The mastery standard

Every change to Verse meets this standard: work by people, sessions, Claude and CodeRabbit alike (user decision, 20 Dec 2026).
Each discipline has a test: what a reviewer looks for. A change that fails one is not done, however well the rest works.
Where a discipline does not apply to a change, it is skipped, not argued.

Companion rules: `CLAUDE.md` (how to work), `docs/spec/` (what to build, with IDs), `docs/spec/decisions.md` (where the user overrode the spec).

## Computer science and engineering

1. **Architecture.** Small modules with one job each; screens hold no business logic; data access goes through `src/lib/`. *Test:* could you change this feature without touching unrelated files?
2. **Algorithms and data structures.** Pick the structure for the job and know its cost: search, ranking, spaced repetition, game logic. *Test:* no quadratic loop over a Bible-sized list; no work repeated on every render.
3. **Distributed systems and concurrency.** Offline edits sync without loss; writes are idempotent; last-write-wins is a choice, not an accident. *Test:* what happens if this runs twice, or with no signal, or on two phones at once?
4. **Data modelling.** Firestore shape follows the queries; every query has its index; reads are counted against the free plan. *Test:* the query count per screen is known and small.
5. **Security engineering.** `firestore.rules` is the only enforcement and every rule has an emulator test (`npm run test:rules`). Least privilege; nothing trusted from the client. *Test:* a new collection or field ships with rules and a test that tries to break them.
6. **Privacy engineering.** POPIA first: collect the minimum, optional processing off by default, export and delete work. *Test:* the change names what personal data it touches and why (`LEG-` IDs).
7. **Performance.** Built for a cheap Android phone on prepaid data: small bundles, lazy loading, no jank, battery-aware motion. *Test:* new dependencies justify their size; heavy features load only when opened.
8. **Reliability and observability.** Fails gracefully offline; errors are caught where they can be explained to the person; nothing fails silently. *Test:* every network call has an offline or error state with useful copy.
9. **Testing and QA.** Unit tests for logic, rules tests for security, Playwright for flows, axe for accessibility (contrast on). *Test:* `npm run check` and `npm run test:rules` pass; new behaviour has a test that would fail without it.
10. **Release engineering.** Every change reaches `main` by pull request, CI green, CodeRabbit reviewed. Deploys to the live Firebase project need the user's yes. *Test:* no direct pushes; no unreviewed deploys.
11. **Mobile platform.** Works as an installed web app now and under Capacitor later: safe areas, back button, deep links, touch targets of 44px or more. *Test:* checked at 375px wide.
12. **Internationalisation.** English first, written to be translated: no text baked into images, right-to-left scripts render correctly, dates and numbers use the locale. *Test:* new strings are not concatenated from fragments.

## Communications technology

13. **Networking for real conditions.** Data is expensive and signal is patchy: cache what was opened, show what is cached, never redownload. *Test:* the feature works offline after one look, or says clearly that it needs a connection.
14. **Real-time messaging.** Chat survives dropped connections, keeps order, and never double-sends. *Test:* send with no signal, reconnect, one message arrives.
15. **Push notifications.** Free Web Push (Cloudflare Worker, VAPID), quiet hours by default, every type can be switched off (`NOT-`). *Test:* no notification the person did not choose.
16. **Media delivery.** Audio and video stream at low bitrates, with captions or transcripts. *Test:* nothing autoplays with sound; every video has captions.
17. **Speech technology.** Text-to-speech and voice commands work end to end, with a non-voice path for everything. *Test:* each voice command is listed and has a button equivalent.

## Design and human factors

18. **Typography.** Type chosen for Scripture and long reading; one clear scale; no default-font-by-habit; Hebrew and Greek in proper fonts and direction. *Test:* no all-caps labels added for decoration, no single word coloured in a headline.
19. **Spacing and layout.** Spacing carries hierarchy, so boxes do not have to; no wall of identical rounded cards. *Test:* remove the borders and the grouping still reads.
20. **Visual storytelling.** Imagery specific to this app and this content, one memorable element per screen. *Test:* would this screen look the same in any other app?
21. **Data visualisation.** Charts about the reader, with a one-line takeaway, direct labels, never colour alone. *Test:* the chart reads correctly in greyscale and to a screen reader.
22. **Interaction design.** Actions say exactly what they do; the same action has the same name everywhere; undo where possible. *Test:* button text matches the toast that follows it.
23. **Information architecture.** Everything has one obvious home and is reachable in a few taps. *Test:* a new screen is linked from where people would look for it.
24. **Motion design.** Motion answers what the person did; nothing moves for decoration; reduced motion respected. *Test:* `prefers-reduced-motion` removes it all.
25. **Sound and haptics.** Sounds are short, optional and meaningful; haptics confirm, never nag. *Test:* both can be switched off and stay off.
26. **Iconography and illustration.** One icon family; icons have labels or accessible names; no sparkle icons. *Test:* every icon-only button has an `aria-label`.
27. **Colour.** Contrast passes WCAG 2.2 AA (4.5:1 text, 3:1 large text and controls) in every theme. *Test:* axe with the contrast rule on.
28. **Accessibility and assistive technology.** Screen readers, voice and switch control, keyboard, text scaling, captions, reduced motion; usable by someone who can only speak and move their eyes (P-07, `ACC-`). *Test:* reachable by keyboard, labelled for screen readers, follows `--type-scale`.
29. **UX research.** Decisions come from how people actually use the app, including disabled people. *Test:* assumptions are written down so they can be checked.

## Learning and behaviour

30. **Learning science.** Retrieval before rereading, spaced practice, small steps, feedback that teaches. *Test:* the feature asks people to recall, not just to view.
31. **Productivity tools.** The planner, plans and focus mode behave like a quiet servant: anticipate, then ask before changing anything (P-04).
32. **Ethical behavioural design.** Engagement without dark patterns; no guilt, shame or fake urgency in Bible and Study; grace days on streaks (P-05, P-06). *Test:* missing a day costs nothing but the day.
33. **Game design.** Fun first, fair, playable together and alone, with accessible modes. *Test:* a game can be finished without precise timing or colour vision.

## Bible and church domain

34. **Original languages.** Hebrew, Aramaic and Greek come from named, licensed data, never memory.
35. **Textual criticism and versification.** Verse-numbering differences between translations are handled, not hidden.
36. **Hermeneutics with neutrality.** Show the text, its history and how it has been read, attributed; never take a doctrinal side (P-01). The app never speaks for God (P-03).
37. **History, geography and archaeology.** Named sources only, with the source line on screen.
38. **Pastoral and mental-health safety.** Support modes and the crisis safety net; no claims either way about medication, therapy or mental illness (P-08).

## Content, community and trust

39. **UX writing.** The user's voice: warm, cheeky, witty, grace-filled; plain for settings, privacy and errors. No "Unlock", "Elevate", "Seamless", no filler triplets. Verse references checked.
40. **Content sourcing and verification.** No invented content. Anything unsourced is a draft with a sources line or `NEEDS_SOURCE` (P-02, `PIPE-001`).
41. **Trust and safety.** Report, hide and review flows for anything people post; moderators see only what a report opens (`SAFE-`).
42. **Community design.** Online only, neutral, no church promoted or ranked (P-09, P-10).

## Law, money and running the organisation

43. **Legal compliance.** POPIA, ECTA, the Films and Publications Act and consumer law. Anything a lawyer must confirm is marked `LEGAL_REVIEW:`.
44. **Licensing.** Every Bible text, dataset, font, library and image has a licence that allows this use, and is credited on screen where the licence asks.
45. **Cost engineering.** Free tiers and open source first; anything that could cost money is marked `COST_FLAG: <service, trigger, estimate>`.
46. **Payments and donations.** Only through a payment provider's own pages; no card data touches the app (`PAY-`).
47. **Analytics.** Only with consent, aggregated, never sold.
48. **Product management.** Every change names its spec IDs; `docs/spec/status.json` says honestly what is built, partial or not built, and why.
49. **Documentation.** Decisions go in `docs/spec/decisions.md`; `npm run spec` rebuilds the index and vault after status changes.
50. **Web presence and app stores.** Store listings and the website follow the same voice, accessibility and honesty rules.

## Never in the repo

- Personal email addresses or phone numbers. They live in `.env.local` (names in `.env.example`) and docs refer to them by name. Commits use `MrsNqobiG <131915232+MrsNqobiG@users.noreply.github.com>`.
- Secrets: service-account keys, VAPID private keys, tokens. Firebase web config lives in `.env.local`, which is not committed.
- AI co-author lines (spec rule 0.1.8), or anything that reveals an AI tool built the app.
