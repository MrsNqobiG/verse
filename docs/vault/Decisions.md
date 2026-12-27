# Decisions that change the spec

Newest first. Each one names the spec IDs it changes.

## 25 Dec 2026: getting someone to real help ([[SUP-009]], made while building, open to the user's change)
- When a journal page, note, prayer, Prayer Wall request or Verse Drop sounds like suicide, self-harm or being hurt by someone, a card appears with a number to call. It never stops anyone writing, keeping or posting.
- The words are checked on the phone against a list of phrases. What is found is never saved, counted or sent ([[LEG-001]]), and staff are not told. The card says so. Opening Get help now is never counted either, even with usage counts on: not as a visit, a day of use, a screen, a failure or a crash. The page's address never says why someone came.
- The card stays until it is put away or they leave that screen, whichever box, note or step it came from. When two things are noticed, wanting to die comes before being hurt by someone, and putting that card away brings up the other.
- A card put away stays away for ten minutes: on that screen whatever is written, and on other screens for the same words. New words on another screen still bring it up. Only the sentences that brought it up are kept, in memory, for those ten minutes. They are never stored.
- The words are also checked when someone leaves a page or tab straight after typing, and the card stays with them on every Show tab inside Connect. Opening another part of Connect, such as Verse Drop, is leaving that screen.
- The card's number is for the country the phone's clock is set to, which can be wrong for someone travelling. So the button names the country, and picking another on Get help changes the card too, until the app closes. That choice is never kept or sent.
- An old install now opens the newest version with no signal, once all of that version's start files are saved. If signal goes half-way, it carries on when signal comes back, and an older version can't replace a newer one. The one exception is an old browser without Web Locks, when two copies of the app's background worker are saving at once. If they save at the same moment, or the server gave both versions the same time or none, the older one may open with no signal until the next visit online. A version that already opens with no signal is kept until the next is complete. The first update from an install made before Get help needs one visit long enough to download it: until then the old version opens with no signal, and Get help isn't in it. Study may need opening once more online after an update.
- It is a list of phrases, not a judgement. It will miss things, and will sometimes show for nothing. Things believers write often ("die to myself", "take my life and let it be") are left out on purpose.
- English only. Phrases in other languages must come from people who speak them.
- Every number was read on the service's own site on 25 December 2026, and src/lib/care/lines.ts names the page. Where no official page confirmed something it is left out: US and Irish emergency numbers, Lifeline's hours, and other African countries, which go to findahelpline.com. Childline's own pages show both 116 and an older 0800 number; 116 is used because its crisis-line page says so.
- The country comes from the phone's clock and is not stored. The person can change it on the page.
- BEFORE LAUNCH: ring every number, have a mental-health professional read the wording, and check the numbers again every few months.

## 22 Dec 2026: Usage counts by country and city ([[ARC-012]], [[LEG-002]], [[LEG-012]], [[NFR-009]])
- The user: "we should be able to track everything happening on the app, especially, the location, basically by city, for our analytics and improvements". The spec allows this only with consent, so it is off until someone says yes. The app asks once, on the second day. Usage and crash reports are separate yeses.
- Replaces Firebase Analytics and PostHog in [[ARC-012]] with our own Cloudflare Worker (`workers/usage`), because both of those put an ID on the phone and this doesn't.
- What is counted, and why: visits (at most one a day, new or returning), screens opened and games finished (what to improve), opening time (slow countries), "didn't go through" messages (where flows break), crashes (error type and line of our code, never the message). The full list is `src/lib/usage/events.ts`, and the Worker refuses anything else.
- Never counted: anything typed, prayers, moods, notes, verses read, names, account or phone IDs, IP addresses, exact location. Discreet mode ([[DISC-001]]) stops all of it.
- City and country come from Cloudflare's reading of the connection. Places under five visits are grouped before the team sees them, counting only visits really kept, never Cloudflare's estimate. Every number for a place is rounded down to the nearest five, so comparing 7, 30 and 90 days can't reveal a small one. Entries go after three months.
- A yes counts only once it's recorded, and only for wording that names the city and country (23 Dec 2026 or later). If the phone can't record a yes, nothing turns on. After discreet mode, sharing stays off through a sign-out or a restored backup until someone turns discreet mode off, or says yes again, on that phone.
- Anyone can send the Worker false counts, because proving a visit is real would need an ID. So these numbers guide fixes; nothing is decided or awarded on them.
- Super admins see it under Admin, Usage. It is a sample of people who said yes, never a headcount.
- LEGAL_REVIEW: data handled outside South Africa (POPIA section 72) and under-18s (section 35).
- Not live until the Worker is deployed. The user said yes on 23 Dec 2026, once PR 12 has merged. It counts visits from the app's main address and from the test link.

## 22 Dec 2026: the Arena ([[GAM-001]], [[GAM-008]], [[STU-105]], [[LEG-002]])
- The user: "allow for random members to be able to play against each other. Kind of like chess or chess.com." This lifts the 18 Dec "no matching with strangers yet" for games only. Partner matching stays closed.
- The user: a leaderboard "opted in by default, but you have the option to opt out". Overrides [[GAM-008]]'s opt-in ranked divisions. The join screen shows both switches, on, and says what each one shows. LEGAL_REVIEW: [[LEG-002]] says no pre-ticked boxes, and 13 to 17 year olds can join (POPIA section 35).
- Players are strangers, so nobody types anything to anyone. Names are rolled from two fixed lists. No real names, ages, photos or messages, for adults too. Online play is 13 and up. CodeRabbit asked about a parent's consent for 13 to 17 year olds (POPIA section 35). Asked again on 23 Dec 2026, the user kept it at 13 and up, before a lawyer has checked it. LEGAL_REVIEW stays open.
- A duel is ten questions from one seed, played whenever each person can. A rival who takes more than a day forfeits.
- Points: 5 for a win, 3 for a draw, 1 for a loss, 1 for finishing any other game. Ten results a day count. Playing the computer never counts.
- Scores come from the phone and there is no server to replay a game. The rules stop invented totals, double claims and more than ten results a day. They can't stop someone faking the answers in one duel, so nothing of value may ever hang on a rank ([[LEG-031]]).
- Countries: the user asked for country tournaments and standings. The Nations Cup is one game a week, Monday to Sunday UTC. Standings show totals, or points per player once a country has three players.
- Study by country: the user asked for "a public view thing that's country-based for the study sessions". [[STU-105]] bars public boards that rank people by minutes, so only country totals are public, from three people up. The rules refuse to open a smaller total, not only the screen. One limit without a server: a modified app that adds minutes can still work out its own country's small total, so with two people it could learn the other's weekly minutes, though not whose they are. LEGAL_REVIEW: move the sums to a server when Firebase pay-as-you-go is on.
- Discreet mode ([[DISC-001]]) takes the country off the player card and off every board row, and marks the card so no other phone can put it back without asking. Duels never store a country at all.
- Deleting an account leaves a few empty markers ("already counted", each named after a country), today's limits, and the retired random player id. Without the markers one person could leave, rejoin and be counted twice; without the retired id a newcomer could take it and open old duels. LEGAL_REVIEW: [[LEG-005]].
- Not live until the new Firestore rules and indexes are deployed, which needs the user's yes.

## 20 Dec 2026: Spell or Sink, and the look
- The user asked for **Spell or Sink**, a solo and multiplayer Christian spelling game. It has no spec ID; it lives in the games shelf as a solo game with a pass-the-phone mode. Online play comes with the Firestore rooms ([[GAM-001]]/005). The name is LEGAL_REVIEW.
- How it plays: Peter walks on the water (Matthew 14:29); each wrong letter sinks him a step, and at six Jesus catches him (Matthew 14:31). Words come only from verse-checked lists, and each phrase must sit in its cited verse.
- The look: the user picked the reference board's galaxy sheet ("lean more stellara"). They want real renders from 21st.dev, not drawn scenes, starting with the Milky Way component (Hyperiux Vault, 21st id 27009; licence LEGAL_REVIEW). The quality bar is above the RAAYL preview site: "it needs to be cool".

## 20 Dec 2026: Name
- The app is now **Gabr** (the user: "app name is Gabr"), replacing Verse. Game copy reads the name from `src/lib/brand.ts`. The app-wide rename (UI, wordmark, storage keys, events, CSS names) is still to do; LEGAL_REVIEW for the trademark search.

## 18 Dec 2026: Partner chat ([[STU-100]], [[STU-104]], [[SAFE-004]], [[LEG-004]])
- **No voice notes for now** (changes [[STU-104]]). Firebase file storage needs the pay-as-you-go plan. **Reminder for later:** bring voice notes back once the owner turns on pay-as-you-go ([[ARC-004]], COST_FLAG). Text chat beside every voice feature stays required ([[ACC-015]]).
- **Invite links only** ([[STU-106]]). Partners (1 on 1) and Circles (3 to 12) are started by link between people who know each other. No matching with strangers yet.
- **Teen safety built now** ([[SAFE-004]], [[LEG-004]], [[ONB-001]] age gate):
  - Birth month and year asked once before first chat; only support can change it. Under 13: no chat.
  - Teens (13 to 17) link a parent or guardian, who must be 18+ on their own Verse account.
  - Every group a teen joins needs that parent's approval and must be a church group (church named by its creator).
  - Once a teen is in a group, no new adults can join it. New adults mean a new Circle and fresh approval.
  - Parents see their teen's groups and members and can take the teen out. Parents do not read messages.
  - For everyone: report on every message ([[SAFE-001]]), leave and block ([[SAFE-005]]), phone numbers and bank details blocked from messages ([[SAFE-003]]).
  - Verse cannot verify ages or churches yet: LEGAL_REVIEW before launch.
  - Build detail: adults start groups and teens join them, so no group exists without a parent's yes. A parent's yes is used up by joining, and a parent link works once.

## 18 Dec 2026: Study
- **Original languages wherever they apply** ([[STU-042]], [[STU-014]], [[BIB-002]]). The user asked for Hebrew, Greek and Aramaic in the Language lens. The spec already requires this:
  - Hebrew for the Old Testament.
  - Aramaic where the text is Aramaic: Daniel 2:4b–7:28, Ezra 4:8–6:18 and 7:12–26, Jeremiah 10:11, two words in Genesis 31:47, and Aramaic words quoted in the New Testament (for example Talitha cumi, Ephphatha, Abba, Eloi, Eloi, lama sabachthani).
  - Greek for the New Testament.
  - Words, Strong's numbers and morphology come from open tagged datasets, never written from memory. Candidates are STEPBible TAHOT and TAGNT, and OpenScriptures Hebrew; confirm each licence first ([[PIPE-004]]).
- **Human lens becomes "Inside the story"** (changes [[STU-043]] and [[STU-070]]'s "prompts ask, never assert"). The lens offers rich imagined perspectives on what events might have done to each person, mentally, emotionally and socially. Each is labelled "Imagined, not recorded", tied to what the text says, often paired with "Another way to see it", and reviewed by theology and psychology reviewers ([[PIPE-003]]). Grounded mode ([[SUP-004]]) must still swap this for factual reflection.
- **History lens adds "Culture and customs"** and **"Meanwhile in the world"**: who ruled and what else was happening, for every dated chapter ([[STU-041]], [[STU-044]]).
- **No Symbols tab** (consistent with [[STU-063]]: symbols appear only where they are mentioned).
- **Family tab**: a family tree of the people named in each chapter (supports [[STU-013]]).

## 16 Dec 2026: Design and voice
- Keep the original violet and gold mockups. The app is international, English first.
- The user's copy examples set the voice for all copy. No AI design tells.

## 15 Dec 2026: Name
- The app is **Verse**. This settles Open decision 1.
- Tagline (21 Dec 2026, replaces "To Shameless Workmen"): **Approved. Unashamed. Entertained.** The first two words echo 2 Timothy 2:15 ("approved... a workman who does not need to be ashamed"); the third is for the games and content. On the splash it is set in capitals, as the mockup sets the old one.

## Standing
- Git identity (18 Dec 2026): commits for this repo come from **MrsNqobiG**, as spec rule 0.1.8 says. The user chose this over the global nqobile-arch default.
- Game names ([[GAM-010]], Open decision 4): all are LEGAL_REVIEW. Never use Hasbro or Mattel names or look-alike designs.

## 18 Dec 2026: Moderation console ([[ADM-001]], [[SAFE-002]])
- Response targets: urgent within 1 hour, everything else within 24 hours. Urgent = sexual content, asking to meet or move apps, violence or threats, self-harm.
- First super admin: the founder's Verse account, whose address is `VERSE_FOUNDER_EMAIL` in `.env.local` (kept out of the repo). Super admins add moderators by their account ID; nobody changes their own role.
- Moderators see a group's messages only while a report about it is open; closing the last report ends access. A report must quote the real message from its real sender (checked by the rules), so that copy is the evidence. Removing blanks the text for every member; restoring puts back the reported copy.
- One sanction per person: a ban or running suspension can only be lifted or made stronger. Every sanction rests on a report about that person, and they are told the report's category, never a moderator's note. Staff can't see or handle reports about themselves.
- Rules and app must ship together: reports from the new app fail against the old rules, and old cached apps can't file reports against the new rules until they update.
- Every staff action writes an audit entry in the same step, and the rules refuse the action without it. Only super admins read the log.
- Console lives at /admin in the same app, linked from You for staff only. LEGAL_REVIEW: evidence retention period and the path to report to SAPS / the Film and Publication Board ([[SAFE-006]]).

## 18 Dec 2026: Chat account deletion clean-up ([[LEG-005]], [[SAFE-004]])
- Deleting an account now removes the person's parent link, invite links, requests and approvals, whether they were the teen or the parent in them.
- Groups record which parent each teen joined with. A parent stops watching a group once none of their teens is left in it.
- A parent who deletes their account takes their teens out of the groups they watched, because nobody would be left to oversee them. The teens' own accounts stay.
- Reports and sanctions are kept after an account is deleted, as safety records. LEGAL_REVIEW: how long to keep them (POPIA section 14).

## 18 Dec 2026: Partner chat is adults only (overrides the teen safety design above)
- The user: "we don't need all the parental stuff, it's a bible app." Chat is now for adults, 18 and up. Under-18s use everything else in Verse.
- Removed: parent links, per-group parent approval, watchers, the church-only rule for teens, and the "closed to new adults" rule.
- Kept: the birth month and year check (now 18+), invite links only, phone and bank number blocking, report, hide, delete, and the moderation console.
- Why 18+ rather than teens without parents: POPIA section 35 needs a parent's consent to process a child's personal information. LEGAL_REVIEW: age is self-declared.

## 20 Dec 2026: Connect choices ([[CON-001]], [[CON-015]], [[CON-021]], [[CON-030]])
- The Prayer Wall, Verse Drop and replies are for 13 and up. The user's answer to "posting is adults only?" was "13+". Chat stays 18+.
- Adults post with their chat profile. 13 to 17 year olds get a Connect-only record with the same birth month and year check. It never opens chat.
- Under-18 posts and replies are always anonymous. The rules enforce this. (Added after a security review, to keep children from being located.)
- Partner applications and church listings stay 18+, because the person speaks for an organisation.
- LEGAL_REVIEW: under POPIA section 35, processing a child's personal information needs a parent's consent. Prayer requests can reveal religious belief, which is special personal information (section 26). Ages are self-declared.
- The draft partner agreement (version draft-2026-12-20) is accepted as the working text. LEGAL_REVIEW stays on it.
- Needs opens in a city at 3 verified partners (open decision 10). A super admin can change the number.
- Deleting an account now also removes the person's Connect posts, replies, church listings and member record. An approved partner application stays, as the organisation's record.

## 21 Dec 2026: the wall and Needs are searched worldwide or by nation only ([[CON-002]], [[CON-003]], [[CON-030]])
- The user: prayer requests and need requests are "not searchable by church. It should just be either like completely global, public, random, or by nation."
- The wall has two views, World and My nation, plus Cast Lots for a random request. For You, Near Me and My Church are gone, and so is the region filter. Filters are date, country and theme.
- A post carries a country and nothing finer, for adults too. The app no longer asks for a town or church in "Where you are", and the rules refuse a post with a church, town or region on it.
- When Needs posting is built, givers browse needs worldwide or by nation, the same way. Needs still opens region by region: your region only shows how close it is to opening, and is never attached to a need people can search.
- Overrides [[CON-002]]'s "church → city → world" blend and the Near Me and My Church tabs, and [[CON-003]]'s region filter. Church Finder stays: it finds churches, not prayer requests.

## 21 Dec 2026: Content sources ([[MED-001]], [[MED-020]], [[MED-030]], [[ARC-005]])
- Uploads: the user asked for "a free alternative" to paid Firebase Storage (Storage now needs the Blaze plan). The proposal is Cloudinary's free plan behind a Worker that signs uploads. It is not built yet: it needs the user to create the account.
- Music: "Spotify and Youtube music". Only official embeds, which load when someone taps play. Staff list playlists in Admin > Content; titles come from each platform's oEmbed. Spotify's own Top Christian & Gospel playlist is the only built-in pick. Replaced on 22 Dec 2026, below: YouTube only.
- Podcasts: a Cloudflare Worker is fine ("coolio"). It fetches only feeds found through Apple's directory by id, never an arbitrary address. Which shows appear is Apple's Christianity chart for the person's country, plus Apple's search. LEGAL_REVIEW: Apple's terms for directory data.
- Watch: verified Church Finder streams "and YouTube videos that are already on Youtube", chosen by staff.

## 22 Dec 2026: the whole app gets the Stellara look ([[ACC-016]], [[ACC-018]])
- The user: "push the ui, ux, graphics, gui, design, visual design and graphic design to perfect mastery of the latest state of the art". Shown Welcome, Today and Connect first, they answered "Yes, roll it out".
- The live 3D Milky Way (from 21st.dev, chosen earlier by the user) is gone, and three.js with it. It drew an almost empty sky even on a good graphics card. In its place: a galaxy and star field we render ourselves (`scripts/render-sky.mjs`).
- The user: "more galaxy photos with the same colour composition as our current one". Each part of the app looks out on a real galaxy, recoloured to match ours (`scripts/grade-sky-photos.mjs`): Study has Messier 81, Content NGC 1300, Connect Messier 83, Play Messier 106, and Search, Notifications and You the Sombrero. Only colour, background and edges are changed.
- The user: "new earth photo". The Prayer Wall shows Earth at night instead of the old prayer map: NASA Earth Observatory image by Robert Simmon, using Suomi NPP VIIRS data from Chris Elvidge (NOAA NGDC). NASA Image Library id GSFC_20171208_Archive_e001591.
- Galaxy photo ids: PIA09579, GSFC_20171208_Archive_e002154, GSFC_20171208_Archive_e001262, GSFC_20171208_Archive_e001558, PIA15226. Credits are in You, About. LEGAL_REVIEW: NASA's image guidelines, for photos credited to partners outside NASA (R. Gendler on Messier 106).
- The sky setting in You is now Moving or Still.
- One header everywhere: the title on the left, actions on the right, text tabs underneath. Violet to blue marks what is chosen; gold marks places and progress. The Bible keeps its paper, and its passage is the title.
- Study, Bible, Play, Quiz and Partners changed through styles only, so some capital-letter labels written into those screens remain.

## 22 Dec 2026: music and videos play inside the app, on YouTube only ([[MED-001]], [[MED-020]], [[MED-021]])
- The user: "use youtube". Songs and videos play in full inside the app and nothing of ours sends people out to YouTube. Spotify is gone: its embed plays previews only without a login. Accepted for now: YouTube may show ads. Its own controls, branding and ads are left alone, as its terms require. LEGAL_REVIEW: the line under the player, against the POPIA notice.
- Starter music is six videos from the artists' own or verified channels (CeCe Winans, Joyous Celebration, Elevation Worship, Soweto Gospel Choir, Lecrae, Fountainview Academy). Each was played in the app's player on 22 Dec 2026. A draft until the team reviews it ([[PIPE-001]]).
- Staff can add a video or playlist only after it has played in the form, so nobody lists something its owner keeps off other apps.
- Play, pause, seek and position sit behind one interface, `src/lib/content/player.ts`. Watch and listen parties ([[MED-060]], [[MED-061]]) will use it. They are not built.
- The `media` rules accept YouTube only. LIVE: deployed 22 Dec 2026 with the user's yes. The app ignores any Spotify item listed before that.
- Podcasts are unchanged. A verified church's stream that isn't on YouTube still opens on the church's own page.

## 22 Dec 2026: the Earth turns, things move as one, and the app shows before it tells ([[CON-001]], [[CON-004]], [[ACC-016]], [[BIB-033]], [[BIB-035]])
- The user: "I want it to like actually rotate", with "pulsating lights" for every place with a prayer request and the brightest for the one brought to you, and "the globe needs to be must more high res". The Prayer Wall Earth is now live: 4096-pixel map, drawn by one small shader with no 3D library. Lights are real open requests, by country only. Cast Lots turns the Earth to the request's country, that light outshines the rest, then the request appears. Phones that can't keep up draw fewer frames first, then fewer pixels.
- Its maps are Solar System Scope's day and night Earth (CC BY 4.0, based on NASA imagery), with Natural Earth coastlines and country positions (public domain). `scripts/build-earth.mjs` rebuilds them. No borders are drawn, because some are disputed. Credits are in You, About.
- The user: "show, don't tell". Explanations moved behind one ⓘ (`src/ui/Tip.tsx`) that opens on hover, keyboard focus or a tap; steps are pictures (`Steps`). Consent, age, safety and money wording stays in plain sight.
- The user: "I want the Bible version selection to kind of behave like the chapter selection by popping up at the bottom." Both are matching buttons now and open the same sheet.
- Speech to text uses the browser's own recogniser (free). `src/lib/spoken.ts` reads how people say verses, `src/lib/hearing.ts` shares the microphone. LEGAL_REVIEW: Chrome and Safari may send the sound to Google or Apple; the app says so on first use and beside Voice control. The notice lives in `hearing.ts`, so every button that opens the microphone gives it, and voice control switches off when you leave the main screens or delete everything.
- Screens and tabs change with the browser's View Transitions where it has them. Reduced motion gets none of it.
## 22 Dec 2026: Inside the story becomes Empathy ([[STU-043]], [[STU-070]])
- The user: "I think the humanity section should be the empathy section." The lens is now called Empathy everywhere in the app.
- The user asked for depth: how Isaac must have felt, deceived by his son and his wife; how Esau felt, betrayed by his brother and his mother; what influenced Rebekah and what it cost; Adam and Eve after the serpent; and "so many Bible stories we can think about as like just human beings."
- So each story is told from every side. For each person: what the text says, what had shaped them, what it might have felt like, another way to see it, and what it cost. Then how one choice led to the next, and a page for the reader's own thoughts.
- What the text says and what is imagined always sit in separate, labelled places. This replaces the 18 Dec "Inside the story" tab. All stories stay drafts until theology and psychology review ([[PIPE-001]], [[PIPE-003]]).

## 22 Dec 2026: Study build choices (made while building, open to the user's change)
- Study notes, journals, cards, maps and logs live on the phone, and in the person's own backup if they turned it on. Nothing in Study is posted anywhere.
- Group study, the study feed and live study rooms ([[STU-018]], [[STU-102]], [[STU-107]]) are left out, because they need new Firestore rules and the user's yes to deploy them.
- Skills are suggested in order but never locked ([[STU-111]]), and there are no streaks to lose: days are counted, and rest days count ([[STU-105]], [[STU-124]]).
- LEGAL_REVIEW: `people.json` and `books.json` are adapted from CC BY-SA 4.0 works (Theographic, Tyndale Open Study Notes), so those two files carry the same licence.

## 22 Dec 2026: Compare is verse by verse and chapter by chapter ([[BIB-020]] to [[BIB-023]])
- The user: "Bible Hub has the verse by verse comparison that I want us to model after", with its cross references and "anything from Bible Hub that will help us", adapted to our look and purpose, not copied. "Blue Letter Bible is the chapter by chapter. Don't say side by side, say chapter by chapter, like a normal Bible app."
- Verse by verse: each verse has one page with every version by full name, the verses around it, cross references with their words written out, the same event elsewhere, the original words and its themes. The layout idea is Bible Hub's. The texts and data are ours, from the open sources named on the page.
- Chapter by chapter, confirmed by the user on 23 Dec 2026 ("Yes, version tabs"): on a phone, the whole chapter in one version, with the compared versions one tap away at the same place, instead of [[BIB-022]]'s two columns. Screens of 1024px and wider still show the chapters next to each other, lined up by verse ([[BIB-023]]).
- The app never says "side by side" for comparing versions.

## 23 Dec 2026: Study build choices for studying together (made while building, open to the user's change)
- This replaces two lines from 22 Dec: "Nothing in Study is posted anywhere", and the one leaving out group study, the feed and live rooms. Studying alone still sends nothing. A person can now share one thing at a time, by hand, after seeing and editing exactly what goes ([[STU-032]], [[STU-102]]).
- It uses the Partners and Circles people already have, so it is 18 and up and by invite link only, like the chat. No matching and no under-18s ([[STU-106]], decided 18 Dec).
- Group goals count chapters between everyone. No name is stored with a chapter, so nobody can be ranked or chased ([[STU-105]]).
- The quiet room stores who is there and until when, for two hours at most, and no minutes. COST_FLAG: Firestore reads.
- The Prayer Wall option in Study sends no name and no country.
- LEGAL_REVIEW: the partner chat consent now also covers what someone shares in Study together.
- LIVE since 23 Dec 2026: the Firestore rules and indexes for Study together, as reported by the session that deployed them.

## 23 Dec 2026: Study together, after a review ([[STU-018]], [[STU-102]], [[SAFE-005]]; made while building, open to the user's change)
- A leader who leaves the group no longer ends the study for everyone. Their id comes off it, the word "left" goes in its place, and anyone in the group can pick it up.
- Leaving a group now asks whether to delete what you put in Study together first, because nobody can reach it from the app afterwards.
- If the app closes before that is finished, the phone remembers which group it was and finishes the next time it opens. The note stays on that phone, never in a backup. If the person has joined the group again by then, it leaves everything alone. Anything newer than the moment they tapped Leave is never guessed about: the Partners screen asks whether it goes too. If the phone can't store the note, the leave with deletion doesn't start. The time is this phone's own clock. An Amen or a prayer has no time of its own, so one given later to an older share can still go.
- "Delete everything" on a shared phone keeps one thing: the note for another account's unfinished leave, which has ids and a time but no names, because nothing else would finish what that person asked for. The app says so first.
- Known limit: a comment someone adds to a share in the last moments of a leave, or of deleting an account, can stay stored after the share is gone, though it doesn't show in the feed. The app says so before either one starts. Clearing it needs another database rule. On 25 Dec 2026 the user chose to leave that as it is for now.
- Someone a moderator has paused sees why in Study together, and can still delete, report and leave.
- NOT LIVE yet: the user has said yes to this rule going live together with the Arena rules. Until then a leader who leaves still ends the study, as before.

## 23 Dec 2026: A closed group stays closed ([[STU-100]], [[LEG-005]], [[SAFE-002]])
- The user's go-ahead, passed on by another working session: "yes, fix it now". Before this, deleting a group left other people's messages behind, and anyone who kept its id could make it again and read them.
- When the last person leaves, the group closes for good. Its messages are deleted, whoever wrote them, and an empty marker with no personal data stops the id being used again. The app says so before they confirm. It doesn't matter whether they started the group.
- Deleting messages for privacy and keeping them as evidence conflict while a report is open. Choice made while building, open to the user's change: the messages stay, readable only by staff until they close the case and by nobody after that. Staff can't delete them, because they aren't shown reports about themselves and could clear their own evidence unknowingly. Removing them later is a step for an admin, by hand; how long to keep them is still to be decided. The report always keeps its own copy of the reported message. LEGAL_REVIEW.
- Nobody can join a group with no one left in it.
- What people share in Study together closes the same way: shares, comments, questions and map notes are kept if a report is open; goals, studies and quiet room chairs go at once.
- LIVE since 23 Dec 2026, 03:19: these rules, deployed from main 0083a70 after the test link was refreshed, as reported by the session that deployed them. They went live before their CodeRabbit review (PR 23). An older copy of the app can't delete a group under them.

## 23 Dec 2026: Watch and listen party choices (made while building, open to the user's change)
- The user asked for watch and listen parties on 22 Dec, on YouTube's own player with its ads ([[MED-060]], [[MED-061]]).
- A party belongs to a Partner or Circle people already have, so it is 18 and up and by invite link only. No public parties, scheduling, reminders or RSVP ([[MED-063]]), and no View Parties yet ([[MED-062]]).
- Any YouTube video or live channel can be played by link. Playlists are left out: phones would fall out of step.
- The host plays, pauses and jumps for everyone. Someone who pauses their own phone stays paused until they tap Catch up. When the host goes quiet, anyone there can take over.
- No mute or remove at a party yet ([[MED-064]]). Messages can be reported and hidden, as in the chat.
- The party stores who is there, YouTube ids, votes, reactions and times. No free text: messages and pinned moments go in the group's chat. COST_FLAG: Firestore reads and writes.
- Phones are pulled back into step when they are more than 2.5 seconds out. Playback stops when the screen locks, which is YouTube's rule for its player.
- LEGAL_REVIEW: the partner chat consent now also covers parties.
- Added 25 Dec 2026 after the CodeRabbit review of PR 24:
  - Leaving a group takes my seat, requests and vote out of its party in the same step. The rules won't delete a group while its party is still there. An older copy of the app can't close a group that has one until it updates.
  - Only someone still in the group and not paused can end a party, host or not. Taking over takes a seat in the same write.
  - A report keeps what the message pointed to (a verse, or the video and second of a pinned moment), checked against the message, and moderators see it. A pin can only point to a video, and a phone number can't be put where the verse goes.
  - "Download my data" includes my own part in any party: seat, reaction, requests, vote and whether I host. It has everything of mine in partner chat too, whether chat is on or off, because switching chat off deletes nothing.
  - My own pause lasts through everything the host does, a new video included, until I tap Catch up.
  - The host's time runs out a minute after the video ends once its length is known (one extra write per video. COST_FLAG).
  - Someone who couldn't get in isn't shown as there. Taking over is for the song on the screen: if another came on first, it's refused and they tap again. The next song counts everyone in the group at that moment (26 Dec 2026).
  - Staff can remove or restore only the message that was reported. If its sender has put another in its place, it counts as deleted. A pin reported from an older copy of the app can be removed but not put back.
  - Deleting an account looks through groups, parties and messages once more after the profile goes, in case another phone joined one meanwhile ([[LEG-005]]).
  - What a phone sends about one party can't land on the next. If a play, pause, song, request, vote, reaction, takeover or goodbye arrives late, after the party was replaced, it is refused (26 Dec 2026).
  - When a song ends, the next one goes by the votes on the server at that moment.
  - When a party ends, or someone starts another over it, the next one needs a new tap to go in, so sound never starts by itself. Joining while the host has it paused shows the video waiting.
  - A new host has fifteen minutes to start playing before someone else can take over.
  - A moderator sees what a report was filed with, and nothing from a message put in its place since.
  - Once these rules are live, don't roll them back past this version: older rules would close a group without clearing its party.
  - Order for going live: the app first, then the rules. An older copy still open can't take someone out of a party. If they delete their account from it, their messages go and then it stops, with the account still there. Nothing is lost that they hadn't asked to delete, and trying again after the app updates finishes it.
- NOT LIVE: the new Firestore rules wait for the user's yes to deploy. They cover parties, pinned moments in chat, what a report can hold and when a group can be deleted.

## 24 Dec 2026: Closing a group, after CodeRabbit's review ([[STU-100]], [[LEG-005]], [[SAFE-002]])
- **Reported groups are never cleared.** This changes the 23 Dec choice, which kept messages only while a report was open. Once anything in a group has been reported, closing it keeps what people wrote, the last person's own words too, even after the case is closed. A moderator isn't shown reports about themselves, so a closed case can't prove that no report is still waiting. **The user's decision, 25 Dec 2026: "Keep them for now".** No end date is set: how long these messages may be kept is a question for the lawyer. LEGAL_REVIEW. Until then an admin removes them by hand.
- What marks a group as reported is its case (`cases`), and every new report must come with one. A report from before cases existed may have none. Then the group is cleared like any other, and only the report's own copy is kept.
- A member can open a case without a report, as before, which now also keeps that group's messages. The rules don't stop it: the app version in use sends no link between the two, and anyone in the group could file a real report with the same effect.
- Someone who left earlier can always delete their own words and their account, also while the last person is still closing. Only that last person's own words wait. Comments other people made on someone's shares stay once a reported group is closing, and after it is gone, whoever asks.
- Leaving hands back the studies someone leads in the same step as the leave. If the leave is called off, they still lead them.
- "Delete everything" now says that if something they wrote was reported, our team keeps a copy with the report. That was already so for chat, Study together and Connect. The user approved the line on 25 Dec 2026. How long those copies are kept is the same open question. LEGAL_REVIEW.
- Deleting your own message works as before at every other time, also while a report is open. Changing that would be the user's decision.
- Two people leaving at the same moment can't leave an empty group: the second one has to close it. If the group changes while someone is being asked, nothing happens and they are asked again.
- **What can't be enforced:** rules can't see whether a collection is empty, so they can't prove the last person's app cleared everything. The app checks with the server and stops if there's no signal, but a tampered app could skip the clearing. The group still closes, and only staff with an open case could read what is left.
- Someone who joined before chat became 18 and up may not read messages, so their app can't clear a group they are the last one in. It still closes, so they can delete their account.
- When the app knows something was left behind, the marker says so: `groupGone` where `left` is true. An admin removes it by hand, checking `cases` and `reports` first. Groups closed by an app version from before this change have an empty marker either way.
- **Never put back rules from before 23 Dec 2026 (main 0083a70).** Older rules ignore the marker, so a closed group could be made again and what was kept in it read. Once the rules of this entry are live, don't go back to 0083a70 either: it would let the last person clear a reported group whose case is closed. If they cause trouble, fix them forwards.
- NOT LIVE: publish the app, then deploy these rules straight after. In between, the app already says a reported group's messages are kept, but the rules of 23 Dec still let them be cleared if the case is closed. Reports without a case can be looked for before or after: without a case such a group can be cleared, as it can under the rules live now. Make one for each. If the group has a report still open, its case is open too. If every report about it is resolved, make the case with `open: false`: that keeps the messages without letting staff read them. Each step needs the user's yes, that one too because it reads and writes live data. The app works with the rules live since 23 Dec. The app version from then also works with these, except that deleting an account can stop if a reported group was cut off while closing; leaving that group finishes it.

## 23 Dec 2026: a real sky, and less to read

- The user asked for the Milky Way, the Earth with the planets and the Sun where they really are, supernovas, and constellations "with a heavy emphasis on the Southern Cross". Welcome shows the Southern Cross. Today's sky changes daily and an ⓘ says what it is. Study looks at Orion, Content at an exploded star (Cassiopeia A).
- These skies are real: star positions, the Milky Way and the figures are baked by `scripts/build-sky.mjs` from NASA and XHIP data. Only the colours are ours.
- On the Prayer Wall you circle a real Earth. The Sun, the Moon (in its real phase) and five planets are placed for this minute by `src/lib/sky/ephemeris.ts`, tested against NASA Horizons. Their sizes are larger than life; their places are not. No location is used.
- This replaces "one galaxy per part" for Welcome, Study and Content (22 Dec 2026).
- Videos the user makes with AI bring atmosphere only. They never stand in for real star or planet positions.
- Matching a verse to a feeling still waits for a mental-health professional ([[CHK-007]]), so the check-in offers ways on, not verses.
- Boxes are for things you fill in, and for sheets. Lists sit on the sky with a hairline between them. Study and the Bible keep their own look, and their words.
- Consent, age, safety, privacy and "Listed, not endorsed" wording stays in plain sight. Everything else can move behind an ⓘ.
- Every game has a picture in the look of the first three thumbnails (`src/screens/games/art.tsx`). A game waiting for its artwork gets its symbol in a rose-gold frame. New artwork goes in `public/img/games/<id>.webp`.
- "A verse for today" is now a list of 31, checked word for word against the KJV by a test.
- After the check-in, everyone is offered the same three ways on: something gentle, write, pray.
- Signing in from a Connect screen brings you back to it. On phones, a live microphone for voice control always shows, with the way to stop it.

## 23 Dec 2026: how podcasts play (made while building, open to the user's change)

- One podcast player for the whole app ([[MED-030]]). It carries on across screens and with the phone locked, and never starts by itself when the app opens. Bible audio, videos, voice control and podcasts never talk over each other. Starting a podcast switches voice control off and says so, because the microphone would hear it.
- [[LEG-001]]: the queue, and where someone stopped in up to 60 episodes, stay on the phone. They are not in the cloud backup and go at sign-out, in every open tab, even when the rest of someone's data has to stay because it isn't backed up. Shows someone follows are backed up like other settings, if they turned backup on.
- Chapters come only from the show itself: chapter tags in its feed, or times in its notes. Chapter files kept elsewhere (podcast:chapters) are not fetched, because the feeds Worker visits only the address Apple lists for a show.
- NOT LIVE: chapters need the feeds Worker deployed again, which waits for the user's yes. Everything else works with the Worker that is live now.

## 26 Dec 2026: No waiting report is left out of the staff queue ([[ADM-001]], [[SAFE-002]]; made while building, open to the user's change)
- The chat queue used to load the first 300 reports in order of the reported person's id, handled ones too, so after 300 some waiting ones would never have shown. The Connect queue loaded the newest 200, so the longest waiting dropped out first. Nobody was affected in chat: on 25 Dec 2026 the live project had no reports.
- Urgent, normal and handled reports are now loaded separately, the longest waiting first, up to 300 of each kind that waits. If there may be more, the screen says so. COST_FLAG: a read for each report shown.
- Reports with no status or priority, from before the console, are no longer looked for: the live project had none on 25 Dec 2026, and the rules refuse new ones without both.
- Before a case closes, the server is asked whether another report on the group still waits.
- A moderator can't be warned when the report still waiting is about them, because that would tell them they were reported. Their closing the case only pauses access: another moderator still has the report, and opening it opens the case again. The messages are kept either way.
- If the Connect queue can't load, it says so, instead of "Nothing waiting here." With no signal, the chat queue says it can't reach the reports, and fills in once it does.
- NOT LIVE: needs four new indexes. The emulator doesn't check indexes, so after deploying them, open the staff screen signed in as staff and confirm both queues load. Deploy those first and wait until they are built, then publish the app, or the staff queues can't load. The rules don't change. Both wait for the user's yes.

## 25 Dec 2026: Vibe Check together ([[GAM-102]] to [[GAM-107]], [[GAM-111]]; made while building, open to the user's change)

- "Which Bible duo are you two?" is answered together: one phone, one agreed answer each time.
- "Who said that?" tells the room whose answer it was, so it is off until the group turns it on, the switch says what it does, and the first question says it again. The choice is never remembered: each new group turns it on for itself, and changing who is playing turns it off.
- Only results from quizzes someone took alone are kept, under You. Nothing from a duo or a group is saved, because it is about other people too. Forgetting one keeps the quiz's name and the time, so an older copy on another phone can't bring it back.
- A group of three or more is named after what most of its results bring. When two are level it is "the whole body" (1 Corinthians 12:14).
