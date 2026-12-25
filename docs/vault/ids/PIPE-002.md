---
id: PIPE-002
status: partial
milestone: M3 Content pipeline
section: "3.7 Content pipeline and verification (PIPE)"
source: Spec 1.0 (12 Dec)
tags: [spec, pipe, partial]
---
# PIPE-002

Automated verse checker: every verse reference must resolve in the corpus (respecting versification); every quoted fragment must match the cited verse's text (punctuation-normalised, translation-aware). Runs in CI and on content save.

**Status:** partial · src/lib/content/scan.ts reads every string in the app: each reference must exist and each quotation must be word for word in the KJV, in CI on every pull request, and so must each verse in the data files. Not done: checking on save, which waits for a staff editor that can write verses, and other translations, as the app only quotes the KJV

Section: [[3.7 Content pipeline and verification (PIPE)]] · Milestone: [[M3 Content pipeline]]
