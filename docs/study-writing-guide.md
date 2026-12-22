# Writing a Study chapter

Every chapter in the Bible already gets two lenses for free:

- **Meanwhile in the world** (History), from `src/lib/study/world.ts`.
- **Family**, from `src/lib/study/people.ts`.

Hand-written notes in `src/lib/study/passages.ts` add the rest. Luke 19 and Genesis 27 are the worked examples.

## Order of work

1. **Start with the text.** Read the chapter in full, twice. Nothing goes in that the text, or a named source, can't carry.
2. **History points.** Two or three short points on the setting: where, who held power, what kind of life people lived.
3. **Culture and customs.** These are the practices a modern reader would miss. Each custom has four parts:
   - `name`
   - `what`: what the custom was
   - `inPassage`: why it matters *here*, in one sentence
   - `refs`: the verses that show it

   Leave out a custom unless it changes how the passage reads.
4. **Meanwhile.** Check that the chapter's range in `SET` (world.ts) is right.
   - Where scholars disagree, widen the range and say so in the note.
   - New rulers or events go in `LANES`, with years and a one-line note.
5. **Empathy.** Stories live in `src/lib/study/empathy/`. Genesis 27 is the worked example. The people in the Bible were human beings, so stand in the room with each of them, not only the hero: the one who was tricked, the one who did it, the one who found out last.
   For each person:
   - `told`: what the text records, in plain words, each with its verses. No feelings that aren't on the page.
   - `shaped`: what had already happened to them that might be behind this (their parents, a promise, a loss, an old favourite). Verses again.
   - `imagine`: what it might have felt like, mentally, emotionally and socially. Always a possibility ("Picture…", "Maybe…", "might have"), never a fact.
   - `otherWay`: a second honest reading, where there is one.
   - `cost`: what it cost them afterwards, from the text.

   Then `chain`: how one choice led to the next, over years if the text follows it that far. End on a question that is hard to answer quickly.
   - Check the popular version against the chapter. Genesis 3 never says Eve deceived Adam: he was "with her" (3:6).
   - Never put words in God's mouth, and never decide who was right.
   - A quotation must match the KJV exactly. `empathy.test.ts` checks every quote and reference against `kjv-cited.json` (rebuild it with `npm run data:empathy`).
   - If a story has violence or abuse in it, add the chapter to `headsup.ts`.
6. **Family.** Add anyone named in the chapter who is missing from `PEOPLE`.
   - Add only relationships the text states, and give each person a reference.
   - Give common names an `only` list of chapters, so "Judas" in Matthew 26 isn't read as Jesus' brother.
7. **Language and places.** Use one key word, with its Strong's number, and the places as they are today. Distances and heights should be rounded and say "about".

## Voice

Write the way the rest of Verse talks:

- warm, plain and short
- second person where it helps ("Picture…")
- no preaching
- no emojis
- none of the AI tells (see the copy-voice note)

Wherever a lens has nothing yet, the app shows an honest empty state. Never pad.

## Sources and review

- Every block carries a `sources` line naming what a reviewer must check.
- Everything starts as `draft`, and drafts show a visible badge.
- Content is only marked `live` after expert review (PIPE-001, PIPE-003): theology for the text and customs, and psychology as well for Empathy.
- Production builds must leave drafts out.
