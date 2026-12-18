# Verse mobile redesign (2026-12-15)

**Why:** the built app read like a web page: wordy, long scrolls, captions under every control, all-caps labels. The user asked for a mobile-native, visual-first app that is fun to use, better than the design-kit mockups.

**Kept:** the brand. Twilight violet to sunset gold, the orange speaking-lips mark, the VERSE wordmark, the sunset photography, Lora for scripture.

**Dropped:** the "frame" technique (mockup artwork behind live elements, positioned in cqw). Screens are now real layouts.

## Principles
- Scripture is the one bold thing: large Lora type on a sky card (Today) and in the reader. Everything around it stays quiet.
- Every heading is an icon plus a sentence-case word. No all-caps eyebrow labels, no "A · B · C" meta strings: meta is icon chips.
- Details on demand. Explanations sit behind an info button, long text is clamped with "Read more", secondary choices open in bottom sheets.
- One screen per tab where possible. Lists become horizontal swipe rails; long lists show a few items and a "See all" sheet.
- Phone-native interactions: bottom sheets that drag closed (Vaul), swipe between Bible chapters, tap a verse for an action sheet, swipe a prayer card to pray, a light vibration on key taps (Android now, iPhone once packaged with Capacitor).
- Settings are an inset grouped list with coloured icon tiles; each row opens a sheet.

## Approach
Small in-house kit (`src/ui/`) plus two libraries: Vaul (bottom sheets) and Lucide (line icons). No animation framework, to keep the app light on low-end phones and slow data. Motion only answers an action (sheet opens, segment slides, card swipes) and respects reduced motion.

## Tokens
Canvas #080F26, surface #211B50, violet #7A4D9F, rose #D981B7, gold #F7B267 (accent), pearl #FAF8FF (text). Display: Josefin Sans (matches the wordmark). Body: Inter. Scripture: Lora.
