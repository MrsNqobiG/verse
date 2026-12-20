# 31 — Full Product Specification

**Product:** 31, the all-in-one Christian hub app (working name)
**Owner:** South African non-profit organisation (NPO)
**Builder:** Claude Code
**Spec version:** 1.0 (12 December 2026)
**Companion file:** `31-copy-library.csv` (encouragement-line library, section 3.11)

---

## Contents

0. How Claude Code should use this spec
1. Product overview
2. Principles (apply everywhere)
3. Platform-wide systems
4. Today tab
5. Bible tab
6. Study tab
7. Games (Play)
8. Content tab
9. Global Connect
10. Admin and moderation console
11. Data model (core entities)
12. Non-functional requirements
13. Build sequence
14. Deferred features
15. Open decisions
Appendix A. Game rules
Appendix B. Theme catalogue
Appendix C. Source and data register

---

## 0. How Claude Code should use this spec

### 0.1 Working rules
1. **Plan before building.** Start in plan mode. Produce the architecture, data model, folder structure and the milestone plan from section 13. List genuine ambiguities. Wait for approval before writing feature code.
2. **Build one milestone at a time** (section 13). At the end of each milestone report: what was built, which spec IDs are complete, what is stubbed, every `NEEDS_SOURCE`, `LEGAL_REVIEW` and `COST_FLAG` item added, and how to run and test it.
3. **Spec IDs.** Every requirement has an ID (for example `BIB-012`). Reference IDs in commit messages, code comments where a decision comes from the spec, and tests.
4. **No invented content.** Never write scripture, Bible facts, history, science, psychology or theology from memory. Scripture comes only from the loaded corpora or licensed APIs. Any content that needs a source gets a placeholder `NEEDS_SOURCE: <what is needed>` and is excluded from production builds until filled and reviewed (`PIPE-001`).
5. **Free or cheapest first.** Use free tiers, open-source, on-device processing and official embeds. Mark anything that can incur cost with `COST_FLAG: <service, trigger, estimate>`.
6. **Legal flags.** Anything that needs a lawyer's confirmation gets `LEGAL_REVIEW: <question>`.
7. **Accessibility is part of "done"** for every screen (section 3.1).
8. **Git identity:** commit as **MrsNqobiG <131915232+MrsNqobiG@users.noreply.github.com>** (decision 20 Dec 2026: never a personal email). No AI co-author lines.
9. Keep a `CLAUDE.md` at the repo root summarising these rules, the stack and the commands, and a `docs/` folder with this spec and decision records.

### 0.2 Definition of done (every feature)
- Meets its acceptance criteria.
- Unit tests for logic; integration tests for flows that touch the backend.
- Accessible: screen reader labels, keyboard and switch navigation, voice-command coverage where listed, no time-limited interaction without an off switch, contrast passes WCAG 2.2 AA.
- Works on phone, tablet and desktop widths, light and dark themes.
- All user-facing strings externalised for translation.
- No `NEEDS_SOURCE` content visible in production builds.
- Privacy: only the data the feature needs, with the consent it requires (`LEG-` items).

---

## 1. Product overview

### 1.1 What 31 is
The coolest, most modern Christian app available: one organised home for a Christian's faith life.

| Area | Summary |
|---|---|
| **Bible** | Every version, verse and chapter comparison with synced navigation, and a much better search ("Shazam for the Bible"). Plain and distraction-free. |
| **Study** | Personal, highly customisable study from Sunday school to theologian level, built on proven learning methods, fully sourced, never interpretive. |
| **Games** | Big party games and mini games, Bible and church-culture themed, for fun, competition and bonding. |
| **Content** | Church live streams and sermons, user-uploaded Shorts, a Christian music discovery hub, podcasts, an art gallery, and watch/listen/view parties. |
| **Global Connect** | Worldwide prayer wall, scripture-based encouragement, needs met through verified partners, volunteering, community, and the State of the Church pulse. |

### 1.2 Audience
Everyone, everywhere: children (with a parent), teens, people new to faith, growing believers, leaders, seminary students, pastors, theologians and scholars, across every Christian tradition. Launch language: English. Global from day one.

### 1.3 Organisation and model
- Run by a South African NPO. No advertising in the first version.
- Funding: donations, church partners, grants, nonprofit technology programmes.
- Non-commercial status matters: Bible licences are free or cheap for ministry use. Nothing in the app may make it commercial without a decision from the owner.

### 1.4 Release
One complete first version. No phased feature rollout, except the items in section 14 and the region-by-region switch-on of Needs (`CON-030`).

---

## 2. Principles (apply everywhere)

| ID | Principle | What it means in practice |
|---|---|---|
| **P-01** | Facilitate, never dictate | The app never interprets scripture or takes a doctrinal side. It shows the text, history and how readings have been held (always attributed). Users and their churches decide. |
| **P-02** | Sourced and verified, no hallucinations | Everything in Bible and Study carries citations and passes automated checks and expert review before going live (`PIPE-`). |
| **P-03** | The app never speaks for God | No "God's message to you". The daily verse is "a verse for today". The app never confirms visions, voices or special missions. |
| **P-04** | The servant (Bible and Study) | Concierge-level service: attentive, anticipating, humble, discreet. Asks before changing anything ("Want me to shorten today's session?"). |
| **P-05** | Leave people better (Bible and Study only) | No guilt or shame mechanics, quiet hours by default, grace days on streaks, welcome-back messaging. |
| **P-06** | Peak engagement, healthily (Content, Games, Connect) | Optimise hard for engagement, with protective defaults for under-18s, no deceptive patterns, and adult wellbeing tools available but opt-in. |
| **P-07** | Accessibility front and centre | Every feature usable by someone who can only speak and move their eyes. Section 3.1. |
| **P-08** | Mental and emotional safety | Support modes, check-in, crisis safety net. The app makes no statements in either direction about medication, therapy or mental illness and is never a medical voice. |
| **P-09** | Neutral, non-promotional | No church is promoted, ranked or endorsed. No self-promotion in Shorts. |
| **P-10** | All online | The app never organises in-person meetups or events. |
| **P-11** | Free or cheap | Section 0.1 rule 5. |
| **P-12** | Legally compliant | South African law first (POPIA, ECTA, Films and Publications Act and others), designed for global standards (section 3.13). |
| **P-13** | Support features never replace God's leading | Random prayer, matched verses and suggestions are starting points; copy says so where relevant. |

---

## 3. Platform-wide systems

### 3.0 Architecture (ARC)

| ID | Requirement |
|---|---|
| **ARC-001** | Single codebase: React + TypeScript (Vite), mobile-first responsive design, installable **PWA**. |
| **ARC-002** | Packaged for **Google Play** and the **Apple App Store** with **Capacitor**. iOS build must use real native capabilities (push, haptics, native share sheet, offline/background audio, native speech and accessibility APIs) so it is not a thin web wrapper. |
| **ARC-003** | Works on phone, tablet, laptop and desktop; **big-screen mode** for TVs and projectors (party games, parties). |
| **ARC-004** | Backend: **Firebase** (Authentication, Firestore, Realtime Database for presence and live game/party state, Cloud Messaging, Hosting, App Check). Cloud Functions and Storage need the pay-as-you-go plan: configure budget alerts from day one. `COST_FLAG`. |
| **ARC-005** | Media storage for Shorts and Gallery: evaluate Cloudflare R2 versus Firebase Storage on cost (storage + egress) and recommend one. Client-side compression before upload. `COST_FLAG`. |
| **ARC-006** | Video (church streams and sermons): official YouTube / Facebook embeds only. No video hosting except Shorts. |
| **ARC-007** | Music: official **YouTube Music** (default) and **Spotify** embeds. No audio hosting. |
| **ARC-008** | Speech-to-text: OS / browser built-in recognition. Text-to-speech: OS built-in. |
| **ARC-009** | Translation of user posts: **Google ML Kit on-device translation** (free, offline) via a Capacitor plugin; **Google Cloud Translation** free tier (500,000 characters/month) as fallback. Bible text is never machine-translated. |
| **ARC-010** | Offline-first for Bible versions (where licensed), plans, journals, memory cards and notes; sync when online. |
| **ARC-011** | Feature flags (remote config) for regional switch-ons and staged features. |
| **ARC-012** | Analytics on a free tier (Firebase Analytics or PostHog), consent-gated, never including mood/health data unless separately consented. |
| **ARC-013** | Real-time multiplayer layer (rooms, presence, turn state, synced media position) shared by games and parties. |

### 3.1 Accessibility (ACC)

| ID | Requirement |
|---|---|
| **ACC-001** | **Two-in, two-out rule:** every feature works with at least two input methods (touch, voice, eyes, switch, keyboard) and at least two output methods (text, audio, captions, haptics). |
| **ACC-002** | WCAG 2.2 AA minimum across the app; aim higher on reading screens. |
| **ACC-003** | **Full voice control:** global commands ("go to Bible", "next verse", "open journal", "answer B", "draw a lot", "pray for this", "share") plus per-screen commands. A voice-command help sheet. |
| **ACC-004** | **Eye tracking and dwell-to-select** using OS accessibility features; large targets; adjustable dwell time. |
| **ACC-005** | Switch access and full keyboard navigation with visible focus. |
| **ACC-006** | Every drag interaction has a tap and a voice alternative (maps, verse builder, sorting games, planner). |
| **ACC-007** | No interaction requires speed: every timer (including games) can be lengthened or switched off per user. |
| **ACC-008** | Screen reader support on every element; meaningful labels; logical order; live-region announcements for game events. |
| **ACC-009** | Read-aloud available on all text content app-wide. |
| **ACC-010** | Mind maps and the cross-reference map navigable as a spoken, nested outline. |
| **ACC-011** | Text or audio equivalents for every image, map, chart and game board; alt text required on user uploads and share cards. |
| **ACC-012** | Captions and transcripts on all audio/video (embedded providers' captions where available; required captions on Shorts). |
| **ACC-013** | Visual alternatives for every sound alert. |
| **ACC-014** | South African Sign Language content prioritised in content sourcing. |
| **ACC-015** | Everything works without speaking: typing, tap-to-answer, symbol boards (AAC); voice games have non-voice modes; text chat beside every voice feature. |
| **ACC-016** | Plain-language mode, dyslexia-friendly font option, reading ruler, reduced motion, predictable layouts, short chunks. |
| **ACC-017** | No flashing content anywhere (seizure safety), including game animations. |
| **ACC-018** | Simple mode, large text, high contrast, data-light mode for older users and low-end phones. |
| **ACC-019** | Accessibility profile set at onboarding ("How do you like to use your phone?"); a carer can complete setup on someone's behalf. |
| **ACC-020** | Automated accessibility tests in CI; manual testing with disabled users before release. |

**Acceptance benchmark:** a user paralysed from the neck down who can only speak and move their eyes can complete onboarding, read and compare Bible versions, run a guided study session with a journal entry, play Lots Ludo with friends, post a prayer request, and watch a church live stream.

### 3.2 Identity and onboarding (ONB)

| ID | Requirement |
|---|---|
| **ONB-001** | Sign-up/sign-in: email, Google, Apple. Age gate at sign-up. |
| **ONB-002** | **"I am…"**: Kid (requires linked parent account), Teen/Youth, New to faith / Curious, Growing believer, Leader (small group, Sunday school, youth pastor), Bible college / Seminary student, Pastor / Theologian / Scholar. Sets tone, examples, design density and safety defaults. |
| **ONB-003** | **"I want to study at…"**: 1 Foundations, 2 Growing, 3 Deep, 4 Scholar, 5 Original Languages. Persona and level are independent. Level can be overridden **per Bible book** and changed anytime. |
| **ONB-004** | Accessibility profile (`ACC-019`). |
| **ONB-005** | Optional support modes (`SUP-`), chosen by the user, never inferred. |
| **ONB-006** | Content interests (worship, comedy, youth, testimonies, music genres…) to seed the feeds. |
| **ONB-007** | Bible canon (Protestant 66, Catholic 73, Orthodox) and default translation. |
| **ONB-008** | Optional 3-minute "Bible study health check" that suggests a starting path. |
| **ONB-009** | POPIA consent flow (`LEG-001`–`LEG-003`) and parent/guardian consent for under-18s (`LEG-004`). |
| **ONB-010** | Onboarding is skippable after the legally required steps; everything can be changed later in Profile. |

### 3.3 Daily check-in (CHK)

| ID | Requirement |
|---|---|
| **CHK-001** | 10–20 seconds, by tap, voice or eye control; available from Today and by notification. Never mandatory. |
| **CHK-002** | **Feeling:** emoji, words or feelings wheel, or spoken ("I'm anxious today"). Includes anxious, low, numb, lonely, guilty, ashamed, unworthy, high energy, racing thoughts, peaceful, joyful, grateful and more. |
| **CHK-003** | **Energy:** low / okay / good. |
| **CHK-004** | Optional **sleep** question. |
| **CHK-005** | Optional **what's on your mind** tags: work, family, money, health, relationships, faith, loneliness. |
| **CHK-006** | **"What would help today?"** Support · Wisdom · Celebrate · Just my plan. |
| **CHK-007** | **Matched verse** from a curated, human-reviewed mapping (feeling × need → verses). Never generated. Support verses reviewed by Christian mental-health professionals so they comfort rather than condemn. `NEEDS_SOURCE` until reviewed. |
| **CHK-008** | **"Let my check-in shape my day"** (on/off): adapts today's study session (length, intensity, format), the Today screen (calmer layout), suggestions, and offers an anonymous prayer request. |
| **CHK-009** | **Send to my trusted person** — user-initiated only. |
| **CHK-010** | **Early-warning plan** (optional, ideally made with a doctor): user lists their own warning signs; if check-ins match (for example several nights of little sleep with very high energy), the app gently suggests contacting their support person. Never diagnoses; never acts without the user. |
| **CHK-011** | Private mood history ("Your week"), exportable. |
| **CHK-012** | If low mood persists for about two weeks, gently suggest talking to someone. No diagnosis. |
| **CHK-013** | Check-in data feeds State of the Church only with separate, explicit consent (`CON-040`). |

### 3.4 Support modes (SUP)

| ID | Mode | Requirements |
|---|---|---|
| **SUP-001** | **Calm** (anxiety) | Soft visuals; no countdowns; no surprise notifications; "what to expect" preview before every session; breathing + verse exercises; competitive features and leaderboards hidden; untimed games. |
| **SUP-002** | **Focus** (ADHD, including inattentive type) | 3–5 minute micro-sessions; visible progress; "Just 2 minutes" start button; study-together (body-doubling) sessions with a partner or Circle; audio with highlighted text; rotating formats; resume exactly where left off; hyperfocus break reminders; streak freezes. |
| **SUP-003** | **Gentle** (depression) | Minimal-effort options (listen only, one verse); every small step acknowledged; psalms of lament offered freely; fewer, gentler reminders; connection nudges ("Want to let your partner know you're having a hard week?"). |
| **SUP-004** | **Grounded** (psychosis / schizophrenia sensitivity) | Clear literal language; no cryptic signs or mysterious prompts; imaginative "Step In" prompts swapped for factual reflective ones; heads-up before demon / spiritual-warfare passages; Wolves in Sheep's Clothing and similar suspicion-themed games excluded from suggestions. |
| **SUP-005** | Bipolar considerations | Check-in captures highs; streaks/challenges can be capped; optional spending limits and cooling-off before large gifts (`CON-034`). |
| **SUP-006** | Guilt and shame | Grace-centred responses (for example Romans 8:1, Psalm 103:12, 1 John 1:9 — references only, text from corpus); Guilt & Grace journal (`STU-074`). |
| **SUP-007** | Religious OCD / scrupulosity | No prayer counting loops; optional limits on repeated prayer/confession prompts. |
| **SUP-008** | Mode-aware copy | Playful copy replaced by gentle variants in Calm, Gentle and Grounded (`COPY-005`). |
| **SUP-009** | **Crisis safety net** | If a journal entry, check-in or post indicates danger or suicidal thoughts, quietly show a crisis line for the user's country (data `NEEDS_SOURCE`, verified before launch). Never blocks the user. |
| **SUP-010** | No clinical labels | Bible characters are never given diagnoses. The app never comments on medication, therapy or mental illness either way; if asked, it points to the user's doctor and church. |

### 3.5 Notifications (NOT)

| ID | Requirement |
|---|---|
| **NOT-001** | Push (FCM / APNs via Capacitor) and in-app inbox. |
| **NOT-002** | Categories with separate toggles: study reminders, partner/Circle, prayer, content (live now, new uploads, trending), games/parties, Connect, **marketing/fundraising (opt-in only, `LEG-008`)**. |
| **NOT-003** | Bible/Study: quiet hours on by default; reminders by time or attached to a habit ("after my morning coffee"); optional gentle second nudge. |
| **NOT-004** | Social sections: engagement-optimised pushes, subject to minors' rules (no late-night pushes to under-18s) and no fake or misleading notifications. |
| **NOT-005** | Support modes override frequency (Calm: no surprises; Gentle: fewer). |

### 3.6 Sharing (SHR)

| ID | Requirement |
|---|---|
| **SHR-001** | Native share sheet everywhere; styled, on-brand cards with alt text. |
| **SHR-002** | Shareable: verses, study insights and maps, streaks, "Your Year in the Word", journal entries (only when the user chooses), game scores and results cards, music, art, Shorts, live-stream links, answered prayers and met needs (with permission). |
| **SHR-003** | Every share deep-links back into the app (installed) or the web version (not installed). |
| **SHR-004** | Creators control whether their work can be shared or downloaded. |
| **SHR-005** | Private content (journals, mood data) is never shared without an explicit per-item action. |

### 3.7 Content pipeline and verification (PIPE)

| ID | Requirement |
|---|---|
| **PIPE-001** | Every content item (study intros, lens content, journals prompts, check-in verse mappings, game questions, "But God" facts, theme plan metadata, copy lines) carries `sources[]`, `reviewStatus` (`draft` → `auto_checked` → `expert_reviewed` → `live`) and version history. Only `live` items appear in production. |
| **PIPE-002** | **Automated verse checker:** every verse reference must resolve in the corpus (respecting versification); every quoted fragment must match the cited verse's text (punctuation-normalised, translation-aware). Runs in CI and on content save. |
| **PIPE-003** | Expert review queues by domain: scripture/theology, church history, Hebrew/Greek/Aramaic, science, psychology/EQ, children's content. Reviewer identity and date recorded. |
| **PIPE-004** | Source register (Appendix C) with licence terms per source. |
| **PIPE-005** | Content cannot go live with any `NEEDS_SOURCE` marker. |

### 3.8 Copy and encouragement lines (COPY)

| ID | Requirement |
|---|---|
| **COPY-001** | Seed from `31-copy-library.csv`: 211 lines, 2–4 variations for 34 moments plus two lines for each of the 66 books, each with reference, KJV text, quote-check result, Gentle/Calm suitability and review status. |
| **COPY-002** | **Never label or judge the person** (no "good and faithful servant", no "heroic"). Compare and tease with Bible moments instead ("Are you sure you're not Daniel?", "If you're Moses, you can just tell us", "That's very Mark 1:35 of you"). Extremely charming tone. |
| **COPY-003** | Tap any line to open its verse. |
| **COPY-004** | Rotate variations; never repeat the same line twice in a row. |
| **COPY-005** | Mode-aware: only Gentle/Calm-suitable lines in those modes; no jokes about lament or suffering passages; never at anyone's expense. |
| **COPY-006** | "Playful messages" on/off switch. |
| **COPY-007** | Add lines for the additional books of Catholic and Orthodox canons (`NEEDS_SOURCE`). |

### 3.9 Moderation and safety (SAFE)

| ID | Requirement |
|---|---|
| **SAFE-001** | Report button on all user-generated content and profiles, with categories matching legal requirements (`LEG-020`): child sexual abuse material, incitement/violence, hate speech, harassment, self-harm risk, scam/fraud, copyright, self-promotion, other. |
| **SAFE-002** | Human moderation queue with priority levels and target response times; urgent queue for child safety and violence. |
| **SAFE-003** | Automatic blocking of phone numbers and bank details in posts, prayer requests and needs. |
| **SAFE-004** | Minors: private accounts by default; no DMs between adults and minors unless connected through the same church with parent approval; no late-night notifications; parent controls. |
| **SAFE-005** | Block, mute and restrict for users; repeat-offender removal. |
| **SAFE-006** | Hash-matching for known child sexual abuse material where available; evidence preservation and reporting path to authorities; moderators shielded from unnecessary exposure. `LEGAL_REVIEW`. |

### 3.10 Internationalisation (I18N)

| ID | Requirement |
|---|---|
| **I18N-001** | All UI strings externalised from day one; ICU message format; locale-aware dates, numbers, currencies. |
| **I18N-002** | English at launch. RTL-ready layout. |
| **I18N-003** | User posts translatable on demand (`ARC-009`). |

### 3.11 Discreet mode (DISC)

| ID | Requirement |
|---|---|
| **DISC-001** | For believers where Christianity is restricted or dangerous: no location shown anywhere; hidden activity; **neutral app icon and name**; one-tap history clearing; on-device translation only; no social discoverability. |

### 3.12 Payments and donations (PAY)

| ID | Requirement |
|---|---|
| **PAY-001** | "Support the mission" donations (once-off and monthly) via a licensed payment service provider. Comply with each app store's rules for nonprofit donations (in-app versus link-out). `LEGAL_REVIEW`. |
| **PAY-002** | Section 18A tax receipts generated automatically when the NPO holds PBO/18A status (`LEG-030`). |
| **PAY-003** | Needs funding and supplier payouts (`CON-031`) through the same licensed provider; the app never holds third-party funds itself. Multi-currency. `COST_FLAG`. |
| **PAY-004** | Optional spending limits and cooling-off (`SUP-005`). |

### 3.13 Legal compliance (LEG) — South Africa first

A South African attorney (technology and privacy) must review before launch. Every uncertain item carries `LEGAL_REVIEW`.

**POPIA (Protection of Personal Information Act 4 of 2013)**

| ID | Requirement |
|---|---|
| **LEG-001** | Religious beliefs and health information (check-in, moods, support modes, early-warning plan) are **special personal information**. Process only with explicit consent (or another lawful exception confirmed by counsel). |
| **LEG-002** | Granular consent: separate toggles for faith activity, check-in/mood data, support modes, State of the Church contribution, analytics, marketing. Plain language; no pre-ticked boxes; consent records with timestamp and policy version; withdraw anytime. |
| **LEG-003** | Special personal information encrypted at rest; strict access control; admin access audited; never used for advertising. |
| **LEG-004** | **Children (under 18):** parent/guardian ("competent person") consent required; linked parent account; parent controls. |
| **LEG-005** | Data subject rights in-app: access/export, correction, deletion, objection; request log in admin. |
| **LEG-006** | Security safeguards: encryption in transit and at rest, least privilege, secrets management, audit logs, regular security review. |
| **LEG-007** | Breach response process and admin tooling to notify the Information Regulator and affected users. |
| **LEG-008** | Direct marketing (fundraising appeals, newsletters, promotional pushes) opt-in only; unsubscribe in every message. |
| **LEG-009** | Cross-border transfers disclosed; providers bound by adequate data-protection terms; `LEGAL_REVIEW` on prior authorisation for special/children's information sent to countries without adequate protection. |
| **LEG-010** | Operator agreements with every data processor; register kept in admin. |
| **LEG-011** | Plain-language privacy notice and cookie/tracking notice (web). |
| **LEG-012** | Data minimisation: purpose documented for every stored field. |

**ECTA (Electronic Communications and Transactions Act 25 of 2002)**

| ID | Requirement |
|---|---|
| **LEG-015** | Take-down workflow (section 77): intake form, required details, response timeline, counter-notice, records. |
| **LEG-016** | Organisation details (legal name, NPO/PBO numbers, address, contacts, Terms, privacy notice) reachable from settings on every platform. |
| **LEG-017** | Click-to-accept agreements with stored evidence (who, when, version) for Terms and partner agreements. |
| **LEG-018** | Display the designated take-down agent once the NPO joins a recognised industry representative body (organisation task). |

**Films and Publications Act (as amended 2019), hate speech, child protection**

| ID | Requirement |
|---|---|
| **LEG-020** | Prohibited-content handling for user uploads (child sexual abuse material, incitement, propaganda for war, hate speech): removal, evidence, reporting. Registration as a distributor applies to commercial online distributors: `LEGAL_REVIEW` that the NPO is exempt, including for the games. |
| **LEG-021** | Community guidelines aligned with the Prevention and Combating of Hate Crimes and Hate Speech Act and the Promotion of Equality and Prevention of Unfair Discrimination Act, including respect for other faiths and denominations. |
| **LEG-022** | Anti-grooming protections and escalation path (`SAFE-004`, `SAFE-006`). |
| **LEG-023** | Age ratings on games and content filters (Kid / Teen / Adult). |

**Money, copyright, consumer fairness**

| ID | Requirement |
|---|---|
| **LEG-030** | Licensed payment provider for all money; no holding third-party funds; `LEGAL_REVIEW` of the Needs flow against payment-system and anti-money-laundering rules; 18A receipts. |
| **LEG-031** | Games award points and badges only: no money, no prizes of monetary value, no wagering anything of value. Prizes ever added → `LEGAL_REVIEW` (Consumer Protection Act promotional competitions). |
| **LEG-032** | Copyright: Bible text only under licence with notices; music/video only via official embeds; originality attestation for uploads; take-down workflow. |
| **LEG-033** | Plain-language, fair Terms of Use with clear disclaimers (Church Finder "listed, not endorsed"; community use at own risk). |

**Organisation tasks (track in `docs/legal-checklist.md`, never fake in code)**
- NPO registration with the Department of Social Development (mandatory if donating to or serving people/organisations outside South Africa).
- PBO status and section 18A approval from SARS.
- Register the Information Officer and deputies with the Information Regulator; compile a PAIA manual if required.
- Join a recognised industry representative body (such as ISPA) and designate a take-down agent.
- Attorney-drafted Terms, privacy notice, partner agreement, operator agreements, take-down policy, community guidelines.
- Bible, content and music licences; app-store developer accounts (check Apple's nonprofit fee waiver).
- Global launch: GDPR (EU), COPPA (US under-13s) and others; design to the strictest common standard and review per region.

---
## 4. Today tab (TOD)

| ID | Requirement |
|---|---|
| **TOD-001** | Personal home made of cards, ranked by usefulness right now (not engagement): check-in → verse for today → continue studying → memory cards due → today's plan → prayer list → coming up (followed churches' live streams, scheduled parties, game nights, partner check-ins). |
| **TOD-002** | Quick **Play** button. |
| **TOD-003** | Verse for today: from the check-in mapping if completed, otherwise from a curated daily list. Labelled "a verse for today". |
| **TOD-004** | Calm layout when the check-in indicates a hard day and the user has enabled `CHK-008`. |
| **TOD-005** | **Prayer journal:** personal prayer list; mark as answered with a note and date; **"Answered" timeline**; gratitude log; link prayers to verses; one-tap share of a prayer to the Connect Prayer Wall (anonymous by default). |
| **TOD-006** | Nightly one-line reflection prompt ("Where did you see God today?"), optional. |
| **TOD-007** | Home and lock-screen widgets: today's reading, streak, verse. |

---

## 5. Bible tab (BIB)

Plain, distraction-free, YouVersion-like, with a far better search.

### 5.1 Versions and licensing

| ID | Requirement |
|---|---|
| **BIB-001** | Load public-domain corpora locally: KJV, ASV, WEB, Young's Literal, Douay-Rheims, Bishops', Geneva, Tyndale. |
| **BIB-002** | **Provider abstraction layer** so any version from any source plugs into the same reader: local corpus, **YouVersion Platform API**, **API.Bible**, **Bible Brain**. Target: as many versions and languages as licensing allows (NIV, NLT, NKJV, NASB, CSB, Amplified, Message, GNT and more). |
| **BIB-003** | Licence compliance per version: copyright notice displayed; offline/caching rules honoured; provider usage reporting implemented (for example API.Bible's FUMS). |
| **BIB-004** | No use of copyrighted Bible text to train AI. AI-assisted matching (search, Shazam) runs on public-domain text unless a publisher permission flag is set in config. `LEGAL_REVIEW`. |
| **BIB-005** | **Canon selection:** Protestant (66), Catholic (73), Orthodox; additional books appear when chosen. The app never decides. |
| **BIB-006** | **Versification alignment table** keeps references and comparisons aligned across traditions (for example English Malachi 4 = Hebrew Malachi 3:19–24). |
| **BIB-007** | Offline downloads where licences allow. |

### 5.2 Reader

| ID | Requirement |
|---|---|
| **BIB-010** | Book → chapter → verse navigation; swipe/arrow to next/previous chapter; jump by reference. |
| **BIB-011** | Reading options: theme (light/dark/sepia), font, size, line spacing, margins; paragraph or verse-per-line; scroll or page-turn; distraction-free mode; verse numbers on/off; section headings on/off; words of Jesus in red on/off. |
| **BIB-012** | Highlights (custom colours), bookmarks, notes; all synced and exportable. |
| **BIB-013** | **Listen mode:** narrated audio from Bible Brain with word highlighting where recordings exist; OS text-to-speech for all other versions; speed control; sleep timer; background playback on native builds. |
| **BIB-014** | Long-press a verse: copy, share card, highlight, note, compare, open in Study, add to memory cards. |

### 5.3 Compare

| ID | Requirement |
|---|---|
| **BIB-020** | **Verse Compare:** one verse stacked across user-chosen versions; pick versions and drag to reorder (tap/voice alternatives). |
| **BIB-021** | In Verse Compare, **one arrow moves every version to the next/previous verse together**. |
| **BIB-022** | **Chapter Compare:** the same chapter in side-by-side columns (2 on phone, 3–4 on tablet/desktop) or stacked mode on phone (each verse in every version before the next verse). |
| **BIB-023** | In Chapter Compare, **one arrow moves every column to the next/previous chapter together**, and **scrolling is synced verse-by-verse**. |
| **BIB-024** | Alignment uses the versification table; missing verses in a version shown as a clear gap with an explanation. |
| **BIB-025** | **Parallel Accounts:** the same event side by side (for example the feeding of the 5,000 in all four Gospels; Kings and Chronicles). Data from a curated parallel-passages table (`NEEDS_SOURCE` for the table). |

### 5.4 Search ("Shazam for the Bible")

| ID | Requirement |
|---|---|
| **BIB-030** | Every search mode returns **all plausible matches, ranked, with version labels and surrounding context**. Never a single guess when uncertain. |
| **BIB-031** | **Type a reference** in any format ("John 3:16", "jn3 16", "Jn 3 16", "1 cor 13", "Ps 23"), resolved through the versification table. |
| **BIB-032** | **Type words** (keyword search) and **themes** ("verses about fear", via Nave's and semantic retrieval). |
| **BIB-033** | **Say it:** speak a verse, even half-remembered, in any version's wording → speech-to-text → fuzzy and semantic matching. |
| **BIB-034** | **Tell the story:** describe an event in your own words ("the guy who climbed a tree to see Jesus" → Luke 19) → semantic retrieval over passage summaries and text. |
| **BIB-035** | **Browse:** book → chapter → verse menu. |
| **BIB-036** | **Live Shazam:** listen mode during a sermon; detect verses being read (any translation, including paraphrase); show a live, timestamped list the user can save to Sermon Notes or memory cards. Runs on-device speech recognition where possible. |
| **BIB-037** | Semantic search uses free/open-source embedding models; index built from public-domain text and summaries (`BIB-004`). `COST_FLAG` if any hosted model is used. |

### 5.5 Sharing

| ID | Requirement |
|---|---|
| **BIB-040** | Verse cards: choose background/style, include reference and version, alt text, deep link (`SHR-`). |

---

## 6. Study tab (STU)

Banner: *"Study to shew thyself approved unto God, a workman that needeth not to be ashamed, rightly dividing the word of truth"* (2 Timothy 2:15, KJV).

### 6.1 Learning backbone (built in quietly)

| ID | Requirement |
|---|---|
| **STU-001** | Based on Dr Justin Sung's learning methods, applied **only** to Study (never to Games). |
| **STU-002** | Encoding over rote: grouping, comparing, connecting, judging what matters most; higher-order thinking from the start at every level (simpler content at lower levels, not lower-order thinking). |
| **STU-003** | Session shape: **Preview → read in passes (ladder: big picture → relationships → details) → digest as you go → map → review**. |
| **STU-004** | Content handled by type: **reference** (memory verses, book order → spaced repetition), **evidence** (stories illustrating a theme → rehearse by using), **conceptual** (themes, covenants, storyline → mapping), **analogous** (parables, Old/New Testament parallels → critique), **procedural** (how to study → practice). |
| **STU-005** | Microlearning units of 3–7 minutes; balance taking in and digesting (digest prompts); introduce 1–2 new skills at a time. |
| **STU-006** | Optional **"How to Study the Bible"** course teaching the method openly. |
| **STU-007** | **The user thinks first; the app checks after.** Users group, connect and rank before seeing sourced feedback (cross-references, topic index, curated maps). Links the data doesn't back are shown as "your idea — explain it", never "wrong". |
| **STU-008** | No AI study companion in this version (section 14). |

### 6.2 Ways to study

| ID | Requirement |
|---|---|
| **STU-010** | **Guided Session:** choose 5 / 15 / 30 minutes or Deep Dive; follows Before → Through → After (`STU-030`). |
| **STU-011** | **Reading Plans:** book by book, topical, chronological, Bible in a Year, **Proverbs a day (31 chapters)**, theme lenses (`STU-060`). |
| **STU-012** | **Topic Study** via Nave's and search. |
| **STU-013** | **Character Study:** timeline, key passages, compare with others (David and Saul; Peter and Judas). |
| **STU-014** | **Word Study:** Hebrew, Aramaic and Greek via Strong's and the interlinear; every occurrence with context. |
| **STU-015** | **Book Overviews:** who wrote it, when, to whom, why, structure map. Sourced. |
| **STU-016** | **Smart Memory Cards** (spaced repetition): 3 correct in a row → suggest merging with a related card (found through cross-reference/topic data) and the **user writes the linking question**; 3 wrong in a row → Deep Dive (context + cross-references) or drop the card; cap around 150 reviews a week with a nudge toward understanding activities beyond that. |
| **STU-017** | **Sermon Notes:** "listen first, jot after" mode with gentle prompts every few minutes ("What's the main point so far?"); integrates Live Shazam (`BIB-036`). |
| **STU-018** | **Group Study:** shared session, shared map, shared question log; leader controls the pace. |
| **STU-019** | **Find the verses in a document:** upload sermon notes, an article or notes (PDF, DOCX, TXT, image via OCR); detect explicit references and quoted/paraphrased verses (show all candidates when uncertain); output a linked verse list; open in reader, compare, add to a session, or **turn the document into a reading plan**. |
| **STU-020** | **Compare view:** two passages or characters side by side, noting similarities and differences. |
| **STU-021** | **Question log:** capture questions while studying; highlight "why" and "how does this connect" questions; feeds group discussion. |
| **STU-022** | **Map canvas:** group, connect, mark the key verse ("backbone"); icons and arrows; tap/voice alternatives to drag; spoken outline view (`ACC-010`). |

### 6.3 The flow: Before → Through → After

| ID | Requirement |
|---|---|
| **STU-030** | **Before:** 1–3 minute intro (read or listen): what's happening, who, where in history, what to watch for. From the History lens; sourced. |
| **STU-031** | **Through:** passage in short sections; beautiful type; tap a word → Language lens; tap a person/place → History lens and map; "Step in" moments (Human lens prompts); short digest pauses; "But God" cards on miracle passages (`STU-080`). |
| **STU-032** | **After:** guided journal (write, voice note, draw, pray). Then **Keep private (default) · Share with my partner · Share with my Circle · Post anonymously to Connect**. |
| **STU-033** | Any step skippable; progress dots; full-screen calm design; optional soft background audio; resume exactly where left off. |

### 6.4 Lenses (depth set by level; any user can open any lens)

| ID | Requirement |
|---|---|
| **STU-040** | **The Text** always first. |
| **STU-041** | **History lens:** author, audience, date, purpose; place in the book and genre; culture and customs; maps; **Judean history** (Second Temple, Maccabees, Herods, Rome; who the Pharisees, Sadducees and Samaritans were); **church history** (how the passage has been read through the centuries, each reading credited). Sources: Josephus (Whiston), Ante-Nicene Fathers translations, Eusebius's *Church History* (public domain), licensed scholarship later. Where scholars disagree (for example the date of the Exodus), show the range and who holds each view. All `NEEDS_SOURCE` until filled. |
| **STU-042** | **Language lens:** Hebrew, Aramaic, Greek; word studies; grammar breakdowns (morphology); manuscript differences (for example the longer ending of Mark; John 7:53–8:11); translation-choice notes; versification and canon differences. |
| **STU-043** | **Human lens:** people as real people: feelings, needs, relationships; their society (status, family, honour and shame, money, religion); where the user sees themselves. Prompts ask; they never assert feelings as fact. |
| **STU-044** | **"Where am I?" timeline bar** on every book and passage: Patriarchs → Exodus → Judges → Kings → Exile → Return → Between the Testaments → Jesus → Early Church; tap to see what else was happening. |
| **STU-045** | **Cross-reference map ("Connections"):** tap a verse → visual web (TSK). Labels: Quotes (New Testament quoting Old), Parallels, Shared themes, and "fulfilment" **only** where the Bible itself says so ("that it might be fulfilled…"). Spoken list view (`ACC-010`). |
| **STU-046** | **Thread Plans:** a reading plan following one connected thread across the Bible. |
| **STU-047** | No denominational positions on matters outside scripture. Interpretation appears only as attributed historical readings in the History lens. |

### 6.5 Journals (all use Before → Through → After)

| ID | Journal | Requirement |
|---|---|---|
| **STU-070** | **Step In** ("In Their Sandals") | Two clearly separated zones: **What the text says** (sourced facts) and **What I imagine** (user reflection). The app asks ("What do you think Peter felt?"); it never asserts. Grounded mode swaps to factual reflective prompts. |
| **STU-071** | **Reflection** | What stood out; what it shows about God; what it shows about people; what to carry today. |
| **STU-072** | **Pray the Passage** | Turn the text into prayer line by line. |
| **STU-073** | **Lectio Divina** | Read, reflect, respond, rest, with gentle pacing. |
| **STU-074** | **Guilt & Grace** | Separates guilt ("I did something wrong" → repair, apologise, talk to a pastor) from shame ("I am something wrong" → grace). |
| **STU-075** | **Letters** | To a Bible character, to God, to yourself in a year. |
| **STU-076** | **Life Journal** | Starts from the check-in; matched to a passage and a person in the Bible who lived it (for example feeling unseen → Hagar, Genesis 16:13). Curated mapping, reviewed. |
| **STU-077** | **Gratitude** | Short daily practice with a verse. |
| **STU-078** | **Sermon Reflection** | What you heard, what challenged you, what you'll do. |
| **STU-079** | **Series** | Character journals (Hannah, Joseph, Ruth, David, Peter, Thomas, Martha, Zacchaeus, Mary at the cross…); everyday life (a day as a fisherman, shepherd, widow, Roman soldier, Pharisee, slave); shared experiences (waiting, betrayal, grief, starting over, doubt, being left out); group journals; kids' version (emoji + drawing). |

All journals: private by default; every prompt skippable; voice, text, drawing input; export.

### 6.6 "But God" cards and Beyond Nature

| ID | Requirement |
|---|---|
| **STU-080** | On miracle passages only, at most about once a week: flip card. Front **"By the laws of nature"** (accurate, sourced scientific fact). Back **"But God"** (reflection prompt). Anchor verse Matthew 19:26. |
| **STU-081** | Framing: "beyond nature", never "science is wrong". Respectful of science and scientists. |
| **STU-082** | **Beyond Nature journal series** by discipline: Physics (calming the storm; the floating axe head, 2 Kings 6:6; walking on water), Chemistry (water into wine; Elijah's altar, 1 Kings 18:38; the fiery furnace), Biology (man born blind seeing immediately, John 9; Lazarus after four days; Sarah at 90; the virgin birth), **By the numbers** (feeding the 5,000 with more left over; 153 fish). |
| **STU-083** | Excluded: "god of the gaps" arguments, fake proofs ("NASA missing day", "Noah's Ark found", prophecy-probability statistics). Ancient units marked approximate. Every fact reviewed by someone with a science background. |
| **STU-084** | Kids: safe at-home experiments (a nail sinks in water → Elisha's axe head). |
| **STU-085** | Optional 30-day "Impossible" series. |

### 6.7 Theme plans

| ID | Requirement |
|---|---|
| **STU-060** | Every theme built one of three labelled ways, shown in a **"How this plan was built"** note: (1) **word-based** (every occurrence, original Hebrew/Greek shown, for example *ruach* = spirit/wind/breath); (2) **named in the text** (people/things the Bible labels, for example Abraham "the Friend of God"); (3) **topic index, credited** (Nave's; edge passages marked "included by the index"). |
| **STU-061** | Formats: **theme sprint** (7 / 30 / 90 days / custom; Bible order or chronological), **Bible in a Year with a theme lens** (theme highlighted and reflected on where it appears), **Thread**. |
| **STU-062** | Catalogue of 60+ themes at launch (Appendix B). |
| **STU-063** | Symbols shown as where they appear only; no hidden-meaning decoding. |

### 6.8 Planner and productivity

| ID | Requirement |
|---|---|
| **STU-090** | **Standard plans:** Bible in a Year (~10 min/day), 6 months (~20), 3 months (~40–45), 30 days (~2 hours), plus books and topics. Speed plans labelled "big picture read-through" with a suggestion to pair with a slower study track. |
| **STU-091** | **Build your own:** goal, minutes per day, days per week, format mix, pace, rest days → generated plan the user can reorder, swap and pause. |
| **STU-092** | **Time estimates everywhere** (words in the chosen version ÷ reading speed; audio durations from Bible Brain); personalised from the user's measured pace with permission. Reference: KJV ≈ 780,000 words, 1,189 chapters. |
| **STU-093** | Weekly planner view (drag/tap to schedule sessions). |
| **STU-094** | Reminders by time or attached to a habit; optional second nudge. |
| **STU-095** | **Focus timer / Pomodoro:** 25/5 default, adjustable; focus mode silences other notifications. |
| **STU-096** | **Deep Study Day:** chained focus rounds with longer breaks and break reminders. |
| **STU-097** | **Auto-adjusting plans** after missed days: user chooses spread catch-up or move the end date. Never a wall of overdue items. |
| **STU-098** | **Busy-week mode** lightens the plan. |
| **STU-099** | Calendar sync (Google, Apple); widgets (`TOD-007`); offline downloads. |

### 6.9 Accountability (Strava for Bible study, with substance)

| ID | Requirement |
|---|---|
| **STU-100** | **Partners** (1:1) and **Circles** (3–12). |
| **STU-101** | Activity logs **substance, not minutes**: "Studied Romans 8 · 25 min · mapped 12 connections · 3 questions · 5 cards". |
| **STU-102** | Study feed with **"Amen"** reactions and comments; share insights or maps optionally. |
| **STU-103** | Challenges ("Mark in 30 days", "Psalms in a month", Lent, Advent); shared plans to copy; Circle group goals; **"Your Year in the Word"** recap. |
| **STU-104** | Nudge a partner; weekly partner check-in question; pray for each other from the feed; passage-linked discussion threads with voice notes. |
| **STU-105** | Notes private by default; no public leaderboards ranking minutes; grace days on streaks. |
| **STU-106** | Partners default to people you know / your church; optional matching via Connect. Minors matched only within their own church with parent approval. |
| **STU-107** | Study-together (body-doubling) live quiet sessions (`SUP-002`). |

### 6.10 Levels, growth and kids

| ID | Requirement |
|---|---|
| **STU-110** | Levels per `ONB-003` change lens depth, session defaults and question types (who/what → why → how does this connect → which matters most). |
| **STU-111** | Skills unlock gradually: grouping → connecting → mapping → judging; practised across genres (story, poetry, letters, prophecy). |
| **STU-112** | Weekly reflection prompt ("What helped you study this week? What will you try next?"). |
| **STU-113** | Refresher rounds against skill decay. |
| **STU-114** | Progress = real learning: verses memorised, connections made, maps built, books studied. |
| **STU-115** | **Kids:** Kid setting inside Study, linked to a parent account; story-first sessions; narration; pictures; simpler journals. |
| **STU-116** | **Leaders:** lesson prep, group session builder, discussion questions drawn from sourced material. |

### 6.11 Emotional support inside Study

| ID | Requirement |
|---|---|
| **STU-120** | Tone never guilts: "Welcome back", never "You broke your streak". |
| **STU-121** | **Hard day mode:** one tap swaps today's plan for something gentle (a psalm read aloud, a short comforting passage, sitting with one verse). |
| **STU-122** | Optional heads-ups before difficult passages (violence, abuse; for example parts of Judges). |
| **STU-123** | Burnout check: hours every day plus struggling check-ins → gentle suggestion to rest. |
| **STU-124** | Rest days logged as rest, not failure. |

---
## 7. Games — Play (GAM)

Lives under **Connect → Play**, with a quick Play button on Today. Games are fun, competitive and bonding. Study learning methods do **not** apply here.

### 7.1 Game platform

| ID | Requirement |
|---|---|
| **GAM-001** | **Jackbox model:** one shared screen (TV, laptop, projector) runs the game; players join on their phones with a **room code**. Also a **fully online mode** for remote players. Built on `ARC-013`. |
| **GAM-002** | **Lots mechanic** replaces dice everywhere: animated, visible draws so nobody suspects cheating. Tagline: *"The lot is cast into the lap; but the whole disposing thereof is of the LORD"* (Proverbs 16:33, KJV). Fair, auditable randomness (server-side or commit-reveal for online play). |
| **GAM-003** | **Difficulty levels:** Seed → Sprout → Root → Branch → Cedar. |
| **GAM-004** | **Game Night mode:** host builds a lineup (icebreaker → competitive → chaos → funny → closer); teams and scores carry across games; ends with MVP, awards ("Biggest Bluffer", "Most Faithful Guesser") and a shareable recap card. |
| **GAM-005** | Room features: lobby, team assignment, host controls (kick, pause, skip, settings), spectators, reconnect after drop, reactions. |
| **GAM-006** | **Rules for all games:** humour from shared church culture, never mocking a person; depth opt-in; age settings so deep and connection decks never reach kids' games; no scored questions on contested doctrine; no flashing; every game playable by voice and eye control; every timer adjustable or off. |
| **GAM-007** | All question content (trivia, obscure facts, bingo clues, quiz packs) comes from the corpus or verified data, passes `PIPE-002`, and reveals its verse after answering. |
| **GAM-008** | Engagement (`P-06`): seasons, ranked divisions (opt-in), badges, friend leaderboards, shareable results cards. Points and badges only (`LEG-031`). |
| **GAM-009** | Players can create their own decks/question packs (churches, youth groups); reviewed before going public. |
| **GAM-010** | Original names for every game that spins a trademarked title (open decision). |

### 7.2 Big games (full rules in Appendix A)

| ID | Game | Summary |
|---|---|---|
| **GAM-020** | **Party card game** (Cards Against Humanity–style, healthy) | Two decks: **Church Culture** and **Bible**; prompt + answer cards; rotating judge; write-in blanks (Quiplash-style); expansion decks (Christmas, Youth Camp, Wedding Season). Name ideas: *Holy Moly*, *Amen Corner*, *Selah*. |
| **GAM-021** | **Biblical adventure RPG** (D&D-style; not named D&D) | Lots instead of dice; background-figure classes; prayer instead of spells; scripted branching campaigns; live or turn-based; "Read the real story" ending. |
| **GAM-022** | **Armour of God trivia board** | Six categories, six armour pieces (Ephesians 6); ranked seasons. |
| **GAM-023** | **Wolves in Sheep's Clothing** | Social deduction; app narrates; roles on phones. |
| **GAM-024** | **Bible Quiz Night** | Pub-quiz rounds, joker card, final wager, host packs. |
| **GAM-025** | **Bible Bingo** | Know-the-answer bingo; cross and "Full Ark" patterns; AMEN! button; variants. |

### 7.3 Mini games

| ID | Game | Spin on | Summary |
|---|---|---|---|
| **GAM-040** | **Lots Ludo** | Ludo | Draw lots 1–6; short straw = "Jonah" (lose a turn or a piece goes home); bases: four tabernacle camps or four cities. |
| **GAM-041** | **Serpents & Ladders** | Snakes and ladders | Biblical climbs and serpents; Paul's viper power-up; one-line story per landing. |
| **GAM-042** | **Never Have I Ever: Christian Edition** | Never Have I Ever | Secret "I have / Never" taps; simultaneous reveal; lamps of oil; story moment; Open/Anonymous modes; decks. |
| **GAM-043** | **Two Truths and a Lie: Obscure Bible Facts** | Two truths and a lie | Spot the lie; verse reveals; Bluff Mode (Fibbage-style). |
| **GAM-044** | **Most Likely To: Church Edition** | Most likely to | Phone voting; affectionate prompts only. |
| **GAM-045** | **Testimony or Tall Tale** | Two truths and a lie (personal) | Spot the made-up story. |
| **GAM-046** | **Broken Telephone: Parables** | Gartic Phone | Draw → describe → draw. |
| **GAM-047** | **Church Announcements Improv** | Quiplash | Funniest notice for a scenario; group vote. |
| **GAM-048** | **Frogs & Locusts** | Exploding Kittens | Avoid plague cards; Moses' staff defuses; funny plagues only. |
| **GAM-049** | **Sword Drill Battle** | Church sword drill | 1v1 live; first to find the reference wins. |
| **GAM-050** | **Spies of Canaan** | Codenames | Two teams; one-word clues; Bible word grid. |
| **GAM-051** | **Tribes** | NYT Connections | Daily: sort 16 Bible words into 4 groups of 4; friends leaderboard. |
| **GAM-052** | **Flock Mentality** | Herd Mentality | Answer like the group; odd one out holds the "lost sheep". |
| **GAM-053** | **Martha or Mary** | Wavelength | Spectrum guessing ("Your Sunday morning: Martha ↔ Mary"). |
| **GAM-054** | **Stranger in the Camp** | Spyfall | Same Bible location for all except one bluffer. |
| **GAM-055** | **Where in the Bible?** | GeoGuessr | Pin events on a map of Bible lands; distance scoring. |
| **GAM-056** | **Bible Charades** | Heads Up | Phone on forehead; tilt to pass (button/voice alternatives). |
| **GAM-057** | **Bible Pictionary** | Skribbl.io | Draw and guess live (non-drawing alternatives: describe with words/emoji). |
| **GAM-058** | **Hot Seat Blessing** | — | Anonymous encouragement for one person, revealed one card at a time. |
| **GAM-059** | **Connection Cards** | We're Not Really Strangers | Light → real → deep; editions; free pass on every card; ends with an encouragement round. |
| **GAM-060** | **Versle** | Wordle | Daily hidden word/reference; spoiler-free share grid. |
| **GAM-061** | **Verse Builder** | — | Drag word tiles into order; words fade progressively. |
| **GAM-062** | **Speak It** | — | Say a verse aloud; scored by speech recognition; typing alternative. |
| **GAM-063** | **Book Order** | — | Sort the books, then the sections. |
| **GAM-064** | **Tiered Quiz** | — | Multiple choice by level. |
| **GAM-065** | **Connect the Verses** | — | Link a verse to its cross-references. |
| **GAM-066** | **Word Detective** | — | Follow one Hebrew/Greek word through the Bible. |
| **GAM-067** | **Spot the Difference** | — | One verse in three translations; find what changes. |
| **GAM-068** | **Who Said It?** | — | Speaker attribution. |
| **GAM-069** | **Timeline Sort** | — | Put events in order. |
| **GAM-070** | **Story Mode (kids)** | — | Narrated stories; picture sequencing and character matching. |
| **GAM-071** | **Live Group Quiz** | Kahoot | Host on screen, players on phones. |
| **GAM-072** | **Church Leagues** | — | Church vs church, youth group vs youth group; cooperative group scores. |

### 7.4 Sermon games (appear only after a service)

| ID | Requirement |
|---|---|
| **GAM-080** | **Sermon Challenge:** Kahoot-style quiz on the day's message; solo or church vs church. |
| **GAM-081** | **Did Pastor Say It?** post-service sermon bingo ("Did Pastor say 'turn to your neighbour'?"). |
| **GAM-082** | **Sermon in 5 Words:** everyone sums up the message; group votes for the best. |
| **GAM-083** | **Finish the Key Verse:** speed round on the day's main verse. |
| **GAM-084** | Built only from that service's transcript/notes and detected verses; a church admin approves before release; available only after the service end time. |

---

## 8. Content tab (MED)

Peak engagement, healthily (`P-06`). All online, all devices, global.

### 8.1 Watch

| ID | Requirement |
|---|---|
| **MED-001** | **Live now** and **on demand** (sermons, series, conferences, testimonies) via official YouTube/Facebook embeds. |
| **MED-002** | Church channels link their existing YouTube/Facebook streams; live status detected via provider APIs where free, else scheduled times. |
| **MED-003** | Search by church, preacher, theme, Bible verse, Bible book. |
| **MED-004** | **Automatic verse tagging** of sermons using captions/transcripts and the Shazam detector (`BIB-036`). |
| **MED-005** | Follow churches; service-time reminders; moderated live chat; reactions. |
| **MED-006** | Big-screen / cast support. |

### 8.2 Shorts

| ID | Requirement |
|---|---|
| **MED-010** | **Users upload** vertical clips from churches and life groups: impactful moments, lessons, fun and funny moments. **Churches do not upload.** |
| **MED-011** | **No self-promotion from anyone** (churches, leaders, members). Upload guidance and a "self-promotion" report category; moderation test: shared for impact, not to promote a church or person. |
| **MED-012** | Captions required (auto-generated with on-device speech recognition, editable). |
| **MED-013** | Length cap and client-side compression (`ARC-005`). |
| **MED-014** | **For You** and **Following** feeds; video replies; reactions, comments, shares, saves. |
| **MED-015** | Rights: churches can **opt in** ("our messages may be clipped"); takedown on request (`LEG-015`); small source credit line (no logo or call to action). |
| **MED-016** | DMs with safety rules (`SAFE-004`). |

### 8.3 Music

| ID | Requirement |
|---|---|
| **MED-020** | Official embedded players: **YouTube Music (default**, plays full tracks, syncs for parties) and **Spotify** (may play previews only for listeners not logged in). |
| **MED-021** | **Christian music discovery hub:** curated playlists, browse by **theme, genre** (gospel, worship, amapiano gospel, hip-hop, choral, acoustic…) and **mood**; charts; new this week; artist pages. |
| **MED-022** | In-app play/open/share/dwell data drives recommendations (with consent). |
| **MED-023** | Follow provider terms: no downloading, no ad removal, no audio extraction. |

### 8.4 Podcasts

| ID | Requirement |
|---|---|
| **MED-030** | RSS-based podcast directory and player; follow, queue, share, chapters where available; discovery by theme. |

### 8.5 Gallery

| ID | Requirement |
|---|---|
| **MED-040** | **Open to anyone.** Still art, photography, fashion, sculpture, anything that uploads as an image. |
| **MED-041** | Organised by **theme** (biblical scenes, worship, creation, lament, hope, grace, the cross, Christmas, Easter, life of Jesus, Psalms…), **style** (classical, iconography, realism, abstract, surreal/experimental, digital, photography, sculpture, fashion) and **mood**. Uploaders must pick theme and style. |
| **MED-042** | Viewer filters: **Traditional** and **Experimental** lanes. |
| **MED-043** | **Sensitivity labels** (classical nudity, graphic crucifixion imagery): blurred until tapped; hidden by default for under-18s. |
| **MED-044** | Originality attestation at upload; **AI-generated art must be labelled** (undisclosed AI art removed). |
| **MED-045** | **Strict takedown:** report on everything; human review within a set time; repeat offenders removed. |
| **MED-046** | Artist controls for share/download. |
| **MED-047** | Curated features: artwork of the week; themed exhibitions ("Psalms in colour", Easter gallery). |

### 8.6 Creators

| ID | Requirement |
|---|---|
| **MED-050** | One creator profile for musicians, artists, filmmakers, podcasters and church media teams. |
| **MED-051** | Creator stats, follower milestones, featured-creator slots, playlist placements. |

### 8.7 Parties (all online)

| ID | Requirement |
|---|---|
| **MED-060** | **Watch Parties:** synced playback of streams, sermons or Shorts playlists (YouTube IFrame Player API); chat; reactions; **"pin this moment"**. |
| **MED-061** | **Listen Parties:** synced shared queue; host as DJ or **group votes on the next song**; requests; reactions. |
| **MED-062** | **View Parties:** host-guided exhibitions with everyone on the same artwork; **Artist Talks** (artist live Q&A); comments pinned to a spot on the artwork. |
| **MED-063** | Anyone can host; public or invite link; scheduling, reminders, RSVP; can be part of Game Night lineups. |
| **MED-064** | Host tools: mute, remove; minors protected (no private parties between adults and minors unless connected through the same church); reports. |
| **MED-065** | Chat + reactions at launch; voice/video rooms deferred (section 14). |
| **MED-066** | Accessibility: captions, screen-reader-friendly chat, text alternatives to voice. |

### 8.8 Feed and engagement

| ID | Requirement |
|---|---|
| **MED-070** | **For You / Following** across Shorts, music, art and podcasts. |
| **MED-071** | Ranking signals: watch time, completion, replays, shares, saves, follows, comments, skips; freshness; user interests. Start with a weighted heuristic; evolve to a learned model as data grows. `COST_FLAG` for any hosted ML. |
| **MED-072** | Cold start from onboarding interests and first swipes. |
| **MED-073** | Infinite scroll, autoplay, smooth cross-format swiping. |
| **MED-074** | Habit loops: pushes (live now, new from follows, trending, your work getting plays); listening and creating streaks; trends and challenges (worship-song challenges, seasonal trends); social proof ("trending in your city", "your friends liked this"). |
| **MED-075** | Growth loops: shares deep-link back; cross-section discovery (song → artist; clip → full stream; artwork → artist). |
| **MED-076** | Metrics: DAU/MAU, time spent, completion rate, shares per user, D1/D7/D30 retention. |
| **MED-077** | Healthy minimum: under-18 protective defaults; no fake notifications; opt-in wellbeing tools (quiet hours, screen-time check) for adults; crisis safety net. |

---

## 9. Global Connect (CON)

### 9.1 Prayer Wall

| ID | Requirement |
|---|---|
| **CON-001** | Post **anonymously or with your name**; optional theme tag; optional link to a verse. |
| **CON-002** | Feed opens on a **blended For You** (Circles and church → city → world); tabs **Near Me · My Church · World**. |
| **CON-003** | Open, uncategorised scrolling by default; **combinable filters**: date, country, region, theme. |
| **CON-004** | **Random prayer button ("Cast Lots"):** one tap pops up a random request; **weighted toward requests with the fewest prayers**. Copy: *"The lot is cast into the lap; but the whole disposing thereof is of the LORD"* (Proverbs 16:33). First-use note: *"This is just a starting point. Pray as the Spirit leads."* |
| **CON-005** | **"I prayed"** button. The requester sees **how many people prayed and from which countries/regions, never who** ("31 people in 8 countries prayed for you"). |
| **CON-006** | **Live Prayer Map:** globe lighting up in real time at city level only (disabled for users in discreet mode). |
| **CON-007** | **Answered Prayers wall**; requester can post an update. |
| **CON-008** | **24/7 Prayer Room:** hourly sign-up slots across time zones; reminders. |
| **CON-009** | **Pray for the Nations:** country of the day with real requests from there. |
| **CON-010** | **Private badges** (visible only to the user and whoever they choose): First to Pray, Answered Prayer Witness, prayer streaks. |
| **CON-011** | **Prayer Passport** (tentative, open decision): each country's stamp levels up (bronze → silver → gold → …) the more the user prays for it. |
| **CON-012** | One-tap share from the personal prayer journal (`TOD-005`). |

### 9.2 Verse Drop

| ID | Requirement |
|---|---|
| **CON-015** | Someone shares what they're facing; replies **must include a valid Bible reference** (validated against the corpus) plus a short encouragement. |

### 9.3 Partner Network

| ID | Requirement |
|---|---|
| **CON-020** | **Application:** NGOs, NPOs and churches apply with registration documents (South Africa: NPO/PBO numbers; equivalents abroad) and references. |
| **CON-021** | **Partner agreement** (click-to-accept, `LEG-017`): code of conduct, safeguarding, data-processing obligations. |
| **CON-022** | Admin approval → **Verified Partner** badge. |
| **CON-023** | **Partner dashboard:** need-verification queue for their region; post volunteer opportunities; impact stats (needs verified, needs met, volunteer hours). |
| **CON-024** | Accountability: random spot-checks, fraud monitoring, suspension. |
| **CON-025** | **Founding Partner programme** and waitlist from launch; "Invite an organisation you trust" sharing. |

### 9.4 Needs (goes live region by region)

| ID | Requirement |
|---|---|
| **CON-030** | **Region unlock:** Needs switches on per city/region once a configurable number of verified partners are active there (feature flag). Before that: "Needs is coming to your city. Invite an organisation you trust." Advertised as a rollout feature. |
| **CON-031** | Categories: food, school fees, medical, transport, rent, work, counselling, practical help, emergencies. |
| **CON-032** | Flow: posted anonymously → **assigned to a verified partner in that region** → requester **consents** to that partner contacting them via **secure in-app messaging** (partner sees only what's needed) → partner verifies (call, video, documents, existing relationship, or home visit **only if the person agrees; never required**) → **verified** or **declined with a reason** → verified needs go live. Requester can withdraw anytime. |
| **CON-033** | Givers fund through the app; **the app pays the supplier directly** (school, clinic, grocery store) via the payment provider; **never cash to individuals**. Progress bar; receipt; thank-you update; both sides can stay anonymous. |
| **CON-034** | Spending protections (`SUP-005`) apply to giving. |
| **CON-035** | **Offers:** volunteer skills, time or items. |
| **CON-036** | **Disaster response:** pooled funds through local partners. |
| **CON-037** | **Transparency report:** where funds went. |
| **CON-038** | Admin fee: configurable (0% to a set percentage), shown clearly (open decision). |

### 9.5 Volunteering

| ID | Requirement |
|---|---|
| **CON-039** | Opportunities posted by verified partners; users contact the partner and arrange details directly; hours logged; badges ("First 10 hours served"). |

### 9.6 State of the Church

| ID | Requirement |
|---|---|
| **CON-040** | Aggregates **everything the app records, with per-type permission**: moods, energy, check-in choices (Support / Wisdom / Celebrate), prayer topics, reading trends, needs. |
| **CON-041** | Anonymous; **groups below a minimum size are never shown** (k-anonymity threshold configurable). |
| **CON-042** | Global and country views for everyone; churches see their own congregation's aggregate. |
| **CON-043** | Weekly **"Pulse"** report ("This week the world prayed most about jobs and family. The most-read chapter was Psalm 23."). |
| **CON-044** | Always framed as **"among app users who chose to share"**, never as a measure of "the church". |

### 9.7 Community

| ID | Requirement |
|---|---|
| **CON-050** | Circles, partners (`STU-100`), **interest groups** (young adults, creatives, men, women, couples, parents, students), **DMs** with minors' safety rules. |
| **CON-051** | **Church Finder:** global neutral listing (name, denomination as self-described, address, service times, live-stream links); sorted by distance or alphabetically; **no paid placement, featured churches or ratings**; "Listed, not endorsed. Churches describe themselves." Claim-your-listing flow for church admins. |
| **CON-052** | Community use **at the user's own risk** (Terms, `LEG-033`). |
| **CON-053** | No in-person event organising (`P-10`). |
| **CON-054** | **Play** (section 7) lives here. |

### 9.8 Engagement and safety

| ID | Requirement |
|---|---|
| **CON-060** | Notifications: "Someone just prayed for you", "Your need is 80% funded", "Your Verse Drop helped 12 people". |
| **CON-061** | Shareable answered-prayer and met-need cards (with permission). |
| **CON-062** | Verified badges for partners and claimed church listings; `SAFE-` rules throughout; translation on demand (`ARC-009`); discreet mode (`DISC-001`). |

---
## 10. Admin and moderation console (ADM)

Web-only, role-based (super admin, moderator, content reviewer by domain, partner manager, church admin, legal/privacy officer). All actions audited.

| ID | Requirement |
|---|---|
| **ADM-001** | Reports queue with priorities, SLAs, evidence view, actions (remove, restore, warn, suspend, ban, escalate). |
| **ADM-002** | Take-down workflow (`LEG-015`) and copyright claims. |
| **ADM-003** | Content review queues by domain (`PIPE-003`); verse-checker results; publish to `live`. |
| **ADM-004** | Copy library manager (`COPY-`): edit, review status, gentle-mode flag. |
| **ADM-005** | Check-in verse mapping manager (`CHK-007`). |
| **ADM-006** | Game content manager: decks, question packs, user-submitted decks review. |
| **ADM-007** | Partner applications, approvals, spot-checks, suspensions; need verification oversight; region unlock thresholds. |
| **ADM-008** | Church listings: claims, verification, church admin roles, sermon-game approvals. |
| **ADM-009** | State of the Church thresholds and Pulse report preview. |
| **ADM-010** | Feature flags and remote config. |
| **ADM-011** | Privacy: data subject requests, consent records, operator register, breach response (`LEG-005`, `LEG-007`, `LEG-010`). |
| **ADM-012** | Licence register: Bible versions, providers, terms, usage reports. |
| **ADM-013** | Cost dashboard: service usage against budgets and alerts. |

---

## 11. Data model (core entities)

Claude Code to refine during planning. Every entity holding special personal information is marked **[SPI]** (`LEG-001`); every child-related record follows `LEG-004`.

- **User**: id, auth providers, display name, avatar, persona, levels (global + per book), canon, default translation, locale, country/region (optional; hidden in discreet mode), age band, parentId (minors), accessibility profile, support modes **[SPI]**, consents[], notification settings, discreet mode flag, privacy settings.
- **Consent**: userId, type, granted, timestamp, policy version, source screen.
- **CheckIn [SPI]**: userId, timestamp, feeling(s), energy, sleep, tags, need (support/wisdom/celebrate/plan), matched verse ref, shareToStateOfChurch flag.
- **EarlyWarningPlan [SPI]**: userId, signs[], support contact, triggers.
- **BibleVersion**: id, provider, language, canon, licence, offline allowed, copyright notice.
- **Verse / Passage** (local corpora): versionId, book, chapter, verse, text, alignment key (versification).
- **StudyContent**: type (intro, lens entry, journal prompt, theme plan, but-god card, book overview), refs[], body, sources[], level range, reviewStatus, reviewers[], version.
- **Highlight / Bookmark / Note**: userId, ref, colour/text, timestamps.
- **Plan**: id, type (standard, custom, theme, thread, document), items[], schedule, estimates; **UserPlan**: progress, adjustments.
- **Session**: userId, planItem, steps completed, durations, substance metrics (connections, questions, cards).
- **Map**: userId, passage, nodes[], edges[], backbone, feedback.
- **JournalEntry [SPI where faith/health content]**: userId, journal type, passage, prompts, responses (text/voice/drawing), visibility.
- **MemoryCard**: userId, ref, prompt, answer, SR state, streak counts, merged-from[].
- **Partnership / Circle**: members, goals, challenges, feed items, threads.
- **CopyLine**: moment/book, text, ref, gentle flag, reviewStatus.
- **GameRoom**: code, gameType, host, players, state, lineup, scores; **GameContent**: decks, cards, questions (with refs, reviewStatus).
- **Church**: listing fields, claimed by, admins, channels (YouTube/Facebook IDs), service times, opt-in to clipping.
- **Stream / SermonItem**: churchId, provider ids, times, transcript ref, detected verses.
- **Short**: uploaderId, media ref, captions, source credit, churchId (optional), moderation state, metrics.
- **Track / Playlist**: provider, provider id, theme/genre/mood tags.
- **Podcast / Episode**: RSS fields, tags.
- **Artwork**: uploaderId, image ref, theme, style, mood, sensitivity labels, AI-generated flag, share/download permissions, moderation state.
- **Party**: type, host, media queue, sync state, chat, schedule, visibility.
- **PrayerRequest**: authorId (hidden if anonymous), text, theme, country/region, createdAt, prayerCount, countries[], status (open/answered), update.
- **PrayerAction**: requestId, userId (never exposed), country, timestamp.
- **VerseDrop / Reply**: text, ref (validated).
- **Partner**: org details, documents, agreement version, status, region, team members.
- **Need**: requester (private), category, region, assigned partner, consent, verification status/reason, supplier, amount, funded, payouts, updates.
- **Donation / Payout**: provider refs, currency, receipts (18A).
- **VolunteerOpportunity / VolunteerLog**.
- **Badge**: userId, type, level, visibility.
- **Report / ModerationAction / TakedownNotice**.
- **AggregateSnapshot** (State of the Church): metric, scope, period, value, sample size (suppressed below threshold).

---

## 12. Non-functional requirements (NFR)

| ID | Requirement |
|---|---|
| **NFR-001** | **Performance:** first meaningful paint under 2.5 s on a mid-range Android phone on 4G; Bible chapter open under 500 ms from cache; game/party sync latency under 300 ms in-region. |
| **NFR-002** | **Offline:** Bible (licensed downloads), plans, journals, memory cards, notes work offline; conflict-safe sync. |
| **NFR-003** | **Data-light mode:** lower image quality, no autoplay, text-first. |
| **NFR-004** | **Security:** Firebase security rules with least privilege; App Check; input validation; rate limiting; secrets never in client code; dependency scanning; encryption at rest for [SPI]. |
| **NFR-005** | **Privacy by design:** minimal collection, purpose-tagged fields, retention schedules, deletion propagation to backups within a defined period. |
| **NFR-006** | **Reliability:** graceful degradation when a Bible/music/video provider is down; retries; offline queues. |
| **NFR-007** | **Scalability:** design for millions of users; Firestore data layout avoids hotspots (for example sharded prayer counters). |
| **NFR-008** | **Cost:** budget alerts per service; monthly cost report in admin (`ADM-013`); prefer client-side/on-device processing. |
| **NFR-009** | **Observability:** error tracking (free tier), performance monitoring, audit logs. |
| **NFR-010** | **Quality:** unit, integration and end-to-end tests; accessibility tests in CI; visual regression for core screens. |
| **NFR-011** | **App-store readiness:** store listings, privacy labels / data-safety forms accurate to actual data use, age ratings, review guidelines compliance. |
| **NFR-012** | **Design:** premium, modern, "coolest app on the block"; calm in Bible/Study; energetic in social sections; design tokens; light/dark/sepia; no flashing. |

---

## 13. Build sequence (internal milestones toward one launch)

1. **M1 Foundations:** repo, `CLAUDE.md`, stack (`ARC-001`–`ARC-004`), design system, auth, profiles, onboarding (`ONB-`), consent system and parent consent (`LEG-001`–`LEG-005`), privacy centre, legal disclosures (`LEG-016`), i18n (`I18N-`), accessibility layer (`ACC-`), notifications base (`NOT-001`), analytics with consent, admin console skeleton (`ADM-`), feature flags.
2. **M2 Bible core:** corpora ingestion, versification, Strong's, TSK, Nave's; provider abstraction (`BIB-002`); reader (`BIB-010`–`BIB-014`); compare (`BIB-020`–`BIB-025`); listen mode; search incl. voice, story and live Shazam (`BIB-030`–`BIB-037`); verse sharing.
3. **M3 Content pipeline:** `PIPE-` system, verse checker, review queues; load and check the copy library (`COPY-`).
4. **M4 Today, check-in and support:** `TOD-`, `CHK-`, `SUP-`, crisis safety net, prayer journal.
5. **M5 Study:** planner and estimates (`STU-090`–`STU-099`); plans and themes (`STU-011`, `STU-060`–`STU-063`); guided sessions and flow (`STU-010`, `STU-030`–`STU-033`); lenses, timeline, connections, threads (`STU-040`–`STU-047`); journals (`STU-070`–`STU-079`); But God (`STU-080`–`STU-085`); memory cards; document verse-finder; map canvas; accountability (`STU-100`–`STU-107`); levels/kids/leaders; emotional support (`STU-120`–`STU-124`).
6. **M6 Games:** real-time room platform (`ARC-013`, `GAM-001`–`GAM-010`); mini games; big games; Game Night; sermon games.
7. **M7 Content:** Watch; Shorts with moderation and feed; Music hub; Podcasts; Gallery; Creators; Parties; engagement systems (`MED-`).
8. **M8 Global Connect:** Prayer Wall and map; random prayer; Verse Drop; community and Church Finder; Partner Network; Volunteering; Needs with region unlock and payouts; State of the Church; discreet mode; translation (`CON-`, `DISC-001`, `PAY-`).
9. **M9 Hardening and launch:** full accessibility audit with disabled testers; security and privacy review; load and cost review; `LEGAL_REVIEW` list handed to counsel; app-store packaging and submission (`NFR-011`).

Each milestone ends with the report described in 0.1.

---

## 14. Deferred features (not in this version)

| Feature | Note |
|---|---|
| **AI study companion** | A sourced, citation-only study concierge. |
| **Global emergency services** | "I need help now" for fire, physical danger, safety, medical and crisis help worldwide, under Profile. Advertise as coming soon. Until then: crisis safety net only (`SUP-009`). |
| **Voice/video rooms** | For parties and games; chat + reactions at launch. |
| **Mainstream music licensing deals** | Start with embeds. |
| **Further UI languages** | After English is right. |

---

## 15. Open decisions (raise these; never decide silently)

1. Final app name and brand identity ("31" is the working name; "the all-in-one Bible hub").
2. Needs admin fee (configurable) vs 100% to the need.
3. Prayer Passport: keep with levels, or drop.
4. Original names for games spinning trademarked titles (card game, Never Have I Ever, Codenames-style, Wordle-style and others).
5. Bible licensing agreements per provider/publisher; permission for AI matching over licensed text.
6. Payment service provider for donations and multi-currency supplier payouts.
7. Media storage provider (R2 vs Firebase Storage).
8. Legal drafts: Terms, privacy notice, partner agreement, operator agreements, take-down policy, community guidelines.
9. App-store accounts; Apple nonprofit fee-waiver eligibility.
10. Minimum partner count per region for Needs unlock; State of the Church k-anonymity threshold.

---

## Appendix A. Game rules

### A.1 Lots mechanic (all games)
- A hand of digital lots/straws replaces dice. Values configurable per game (Ludo: 1–6).
- Draw animation is visible to all players; result logged; online play uses server-side or commit-reveal randomness.
- Short straw outcomes are game-specific (Ludo: "Jonah").

### A.2 Party card game (GAM-020)
- 3–12 players; each holds 7 answer cards.
- Each round a rotating judge reads a prompt card; others play one answer card (or a **write-in blank**); judge picks the winner; winner gets the prompt card as a point.
- Decks: **Church Culture** (the 3-hour service, the church WhatsApp group, the aunties, the bring-and-share, the worship leader's key change…) and **Bible** (the talking donkey, Elijah mocking the prophets of Baal, Ehud, the 969-year-old…).
- Prompt examples: "The real reason the sermon went 40 minutes over: ___"; "What the aunties are actually discussing in the church WhatsApp group: ___"; "The bring-and-share dish nobody touches: ___".
- No crude content; humour from shared church life; never mocking a person. Expansion decks; user decks reviewed (`GAM-009`). Bible-deck facts verified (`GAM-007`).

### A.3 Biblical adventure RPG (GAM-021)
- **Party:** 2–5 players + app narrator (scripted branching story).
- **Classes:** Shepherd (protector, sling), Scribe (knowledge, reading ancient texts), Fisherman (resourceful, water), Levite (blessing, healing), Judge (Gideon-style warrior-leader), Nazirite (great strength, bound by vows).
- **Stats:** Courage, Wisdom, Faith, Strength, Grace. Checks resolved by drawing lots + stat.
- **Prayer** is a group action; the story decides the outcome. No player-controlled magic.
- **Campaigns:** Scouting Jericho alongside Rahab's household; 40 days in the wilderness; exile in Babylon; shipwrecked with Paul on Malta.
- **Modes:** live session (60–90 min) or turn-based across the week (group-chat style).
- Labelled fiction; characters never put words in the mouths of Moses, Jesus or other central figures beyond the scripture text; each campaign ends with **"Read the real story"** linking the passage.

### A.4 Armour of God trivia board (GAM-022)
- 2–6 players or teams; roll lots to move; land on a category; answer to progress.
- Six categories → six pieces: belt, breastplate, shoes, shield, helmet, sword (Ephesians 6). Categories: Old Testament, Gospels, Bible People, Bible Places, Early Church, Church Culture.
- First to collect the full armour and answer a final question wins. Ranked seasons and divisions (opt-in).

### A.5 Wolves in Sheep's Clothing (GAM-023)
- **Players:** 6–15. App narrates on the shared screen; secret roles on phones.
- **Roles:** Sheep (majority); Wolves (1 per 4–5 players; know each other); Shepherd (protects one player per night); Watchman (Ezekiel 33; learns one player's role per night); Hireling (John 10:12; wins alone if still in at the end).
- **Round:** Night (on phones: wolves vote to scatter a sheep; Shepherd protects; Watchman checks) → Morning (story-style reveal: "At dawn, Thomas was found wandering far from the flock…") → Day (timed discussion 2–4 min, adjustable/off; voice in room or text online) → Vote (send one player out of the fold; role revealed).
- **Twist:** once per game the Shepherd can bring one scattered sheep back (Luke 15).
- **Win:** sheep when all wolves are out; wolves when they equal the sheep. Scattered players spectate and react.

### A.6 Bible Quiz Night (GAM-024)
- Teams of 3–6, one phone per team; host on laptop/projector; live leaderboard between rounds.
- Rounds: General Bible → Church Culture → Obscure Facts (bluff round) → Picture (maps, places, objects) → Finish the Verse (speed) → Emoji (🐳🏃‍♂️🌿😤 = Jonah) → **Final Wager** (bet any or all points).
- **Joker card:** doubles one round's points per team. Ready-made packs plus host-written questions (host questions not verse-checked must be marked "host-written").

### A.7 Bible Bingo (GAM-025)
- Cards on phones; caller gives clues; mark only if you know the answer ("Lived 969 years" → Methuselah; "Outran a king's chariot" → Elijah).
- Patterns: line, four corners, **cross**, full card (**"Full Ark"**). Winner presses **AMEN!**; shared screen celebrates; host validates.
- Variants: kids' picture/emoji bingo; Church Life Bingo ("someone's phone rings during prayer", "Pastor says 'one last thing' twice"); Did Pastor Say It? (`GAM-081`).

### A.8 Lots Ludo (GAM-040)
- Standard Ludo rules with lots 1–6 instead of a die.
- **Short straw = "Jonah":** thrown overboard (lose a turn, or one piece returns home; host setting).
- Bases: the four camps around the tabernacle, or four cities (Jerusalem, Bethlehem, Nazareth, Capernaum).

### A.9 Serpents & Ladders (GAM-041)
- Climbs: Jacob's ladder (Gen 28:12; classic climb), Elijah's whirlwind (2 Kings 2:11; big jump), Zacchaeus's sycamore (Luke 19:4; short climb), the bronze serpent on the pole (Num 21:8–9; a serpent that lifts you).
- Falls: Eden serpent (big fall), Pharaoh's magicians' staff-serpents (small slides).
- Power-up: Paul's viper (Acts 28) — shake off your next serpent.
- Each landing shows a one-line story with a tappable reference.

### A.10 Never Have I Ever: Christian Edition (GAM-042)
- Prompt on the shared screen; everyone secretly taps "I have" or "Never"; simultaneous reveal.
- Everyone starts with **5 lamps of oil** (Matthew 25); each "I have" burns one; last person with a lit lamp wins.
- **Story moment:** anyone who tapped "I have" may take 60 seconds to tell the story (optional).
- Reveal modes: **Open** (who answered what) or **Anonymous** ("6 of 9 people have…"); the deep deck defaults to anonymous.
- Decks: Church Life (funny: "…pretended to know the new worship song", "…clapped on the wrong beat and fully committed", "…left during the altar call to beat the parking rush", "…said 'I'll pray for you' and forgot", "…fallen asleep during a sermon", "…muted the church WhatsApp group on the day I joined", "…eaten the communion bread too early", "…Googled a verse mid-argument to win it"); Youth Camp; Worship Team; Couples; Small Group; Faith Journey (deep: "…doubted God was listening", "…felt lonely in a full church", "…forgiven someone who never apologised", "…had a prayer answered so exactly it scared me").
- Prompts invite stories, never confessions of sin or anything shaming. Deep deck adult-only by default.

### A.11 Two Truths and a Lie: Obscure Bible Facts (GAM-043)
- Three statements; players pick the lie; reveal shows each truth's reference and a correction for the lie.
- Seed examples (verified): Acts 20:9 (Eutychus fell from a window during Paul's long sermon); Genesis 7:2 (clean animals were taken "by sevens", not just two; translations differ on whether that means seven pairs or seven animals); Mark 14:51–52 (young man fled naked); 2 Samuel 14:26 (Absalom's hair weighed about 200 shekels); 2 Samuel 21:20 (six fingers and six toes); Esther never names God; Judges 3:31 (Shamgar's ox goad); Acts 5:15 (Peter's shadow). Lies built from popular myths: Jonah "seven days" (it was three, Jonah 1:17), Eve's "apple" (text says fruit), "three wise men" (number not given), "God helps those who help themselves" (not in the Bible).
- **Bluff Mode:** a real fact with a blank ("Ehud hid his sword on his ___ thigh"); players write convincing fakes; all answers shuffled; points for finding the truth and for each player fooled.

### A.12 Connection Cards (GAM-059)
- Rounds: Light ("Which Bible character would you go on holiday with?") → Real ("When did someone at church show up for you without being asked?") → Deep ("What's something you're believing God for that you haven't told anyone here?").
- Editions: small group, couples, family, reconnecting friends.
- **Free pass** on every card, no penalty. Ends with an **encouragement round** (each person names something they appreciate about the person on their left).

### A.13 Martha or Mary (GAM-053)
- A spectrum between two poles ("Your Sunday morning: Martha ↔ Mary"; "Your faith this week: Doubting Thomas ↔ Peter stepping out of the boat"); one player gives a clue; the team places the needle; points by closeness.

### A.14 Sermon games (GAM-080–084)
- Generated from the service transcript/notes and detected verses, approved by a church admin, released after the service end time.
- Sermon Challenge (timed or untimed quiz), Did Pastor Say It? (bingo of phrases/moments), Sermon in 5 Words (write + vote), Finish the Key Verse (speed fill-in).

---

## Appendix B. Theme catalogue (STU-062)

- **God:** the Father; the Son / the Word; the Holy Spirit; names of God (Jehovah Jireh, El Shaddai and others); God's promises; covenants.
- **Spiritual beings:** angels; cherubim and seraphim; demons and spiritual warfare (heads-up option).
- **People by role:** kings; queens; prophets; prophetesses (Miriam, Deborah, Huldah, Anna); priests; judges; apostles; evangelists; pastors; teachers; servants; scribes; shepherds; fishermen; soldiers.
- **People by group:** women; men; children and youth; older people; Jews; Gentiles; widows and orphans; foreigners and immigrants; the poor; people with disabilities (Mephibosheth, the man born blind, the man lowered through the roof).
- **Relationships:** friends; God's friends; couples; lovers; marriage; parents and children; siblings (Cain and Abel, Mary and Martha, Jacob and Esau); mentors and mentees (Moses–Joshua, Elijah–Elisha, Paul–Timothy); conflict and reconciliation.
- **Audience studies:** men's; women's; couples'; youth; singles; family; leaders.
- **Life themes:** prayer; faith; fear and courage; grief; forgiveness; waiting; money and work; leadership; rest; hospitality; justice; joy; healing.
- **Story threads:** creation to new creation; the lamb; the temple; the kingdom; exile and return.
- **Places:** Egypt; the wilderness; Jerusalem; Galilee.
- **Passage types:** miracles; parables; prayers in the Bible; songs in the Bible; sermons in the Bible (Peter at Pentecost, Stephen, Paul in Athens); dreams and visions.
- **Symbols (where they appear only):** water; bread; light; oil; wells; mountains; recurring numbers (7, 12, 40).

Each theme records its build method (`STU-060`) and is reviewed before going live.

---

## Appendix C. Source and data register (PIPE-004)

| Source | Use | Licence status |
|---|---|---|
| KJV, ASV, WEB, Young's Literal, Douay-Rheims, Bishops', Geneva, Tyndale | Local Bible corpora | Public domain (confirm per edition/source file) |
| YouVersion Platform API | Licensed versions | Free for non-commercial use; terms per version |
| API.Bible (American Bible Society) | Licensed versions, audio | Free Starter (PD/CC + limited licensed, non-commercial); paid tiers; FUMS reporting; **no AI training on copyrighted content** |
| Bible Brain (Faith Comes By Hearing) | Narrated audio, text in many languages | API licence agreement |
| Strong's numbers, morphology, interlinear | Language lens, word studies | Open/public-domain datasets (confirm per source) |
| Treasury of Scripture Knowledge | Cross-references | Public domain |
| Nave's Topical Bible | Topics and themes | Public domain |
| Versification mapping | Alignment across traditions | Open dataset (confirm) |
| Josephus (Whiston translation) | History lens | Public domain |
| Ante-Nicene Fathers (19th-century translations) | Church history readings | Public domain |
| Eusebius, *Church History* (public-domain translation) | Church history | Public domain |
| Google ML Kit on-device translation | User-post translation | Free |
| Google Cloud Translation | Fallback translation | Free first 500,000 characters/month, then paid (`COST_FLAG`) |
| YouTube / Facebook / Spotify embeds | Video and music | Provider terms |
| Licensed scholarship, maps, archaeology | History lens depth | `NEEDS_SOURCE` / to be licensed |
| Crisis lines by country | Crisis safety net | `NEEDS_SOURCE` (verify before launch) |
| Check-in verse mappings, journal prompts, game content, copy library | App content | Created in-house; verse-checked; expert-reviewed |
