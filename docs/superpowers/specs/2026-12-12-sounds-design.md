# Interaction sounds — short design (approved 2026-12-12)

**Intent.** Every interaction in Verse gives a sound so the app feels alive and responsive; real accomplishments get a bigger, rewarding "achievement" sound. The user asked for "sounds for every interaction" and "something more dopamine inducing" for achievements.

**Goals**
- One coherent sound family: tap, toggle on/off, page change, success, send, error, achievement.
- Achievement sound for genuine milestones (finishing a study, praying for someone, hosting a room, first verse highlight), richer than a success tick.
- Light vibration alongside, where the device supports it.
- A Sounds switch and volume, saved on the device.

**Non-goals / anti-goals**
- No audio files, no third-party sound libraries, no network.
- Never plays over the read-aloud voice; never loud; never on every keystroke while typing.
- Achievement sounds must not reward streaks or compare people (no shame mechanics).

**Approaches considered**
1. *Synthesised tones with the Web Audio API* — tiny, free, no licensing, tunable to the brand. **Picked.**
2. Recorded sound files — richer timbre but adds downloads, licensing and caching work.
3. A sound library (e.g. Howler) — convenience over a problem we don't have.

**Decided**
- Engine: `src/lib/sound.ts`, Web Audio, lazily created on first user gesture (browser autoplay rules).
- Automatic: one capture-phase listener plays tap/toggle/tab sounds for buttons, links, tabs and pressed-state controls; page changes play a soft transition.
- Explicit calls for success, send, error and achievement at the places they happen.
- Pitched in a warm pentatonic family; achievement = a rising arpeggio with a shimmer.
- Vibration via `navigator.vibrate` (Android); silently skipped elsewhere.
- Setting: `verse:sound` `{ on: true, volume: 0.5 }`; toggle in the accessibility controls.

**Builder's calls**
- Exact frequencies, envelopes and which existing actions count as achievements.
- Phone placement of the switch until the Settings screen exists (it ships with accounts).
