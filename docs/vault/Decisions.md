# Decisions that change the spec

Newest first. Each one names the spec IDs it changes.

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
- **Group chat for Partners and Circles** was raised by the user and is already in spec as [[STU-100]] and [[STU-104]] (passage-linked threads with voice notes). Not yet built.

## 16 Dec 2026: Design and voice
- Keep the original violet and gold mockups. The app is international, English first.
- The user's copy examples set the voice for all copy. No AI design tells.

## 15 Dec 2026: Name
- The app is **Verse**, tagline "To Shameless Workmen" (2 Timothy 2:15). This settles Open decision 1.

## Standing
- Git identity (18 Dec 2026): commits for this repo come from **MrsNqobiG**, as spec rule 0.1.8 says. The user chose this over the global nqobile-arch default.
- Game names ([[GAM-010]], Open decision 4): all are LEGAL_REVIEW. Never use Hasbro or Mattel names or look-alike designs.
