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
5. **Inside the story (Human lens).** One perspective per person, plus the family or crowd where it helps.
   - `textSays`: what the text records, in plain words. No feelings that aren't on the page.
   - `imagine`: two or three short paragraphs on what it might have done to them, mentally, emotionally and socially. Write it as a possibility ("Picture…", "Maybe…", "might have"), never as fact.
   - `otherWay`: a second honest reading where one exists.
   - Never put words in God's mouth, and never decide who was right.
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
- Content is only marked `live` after expert review (PIPE-001, PIPE-003): theology for the text and customs, and psychology as well for Inside the story.
- Production builds must leave drafts out.
