---
id: PIPE-001
status: partial
milestone: M3 Content pipeline
section: "3.7 Content pipeline and verification (PIPE)"
source: Spec 1.0 (12 Dec)
tags: [spec, pipe, partial]
---
# PIPE-001

Every content item (study intros, lens content, journals prompts, check-in verse mappings, game questions, "But God" facts, theme plan metadata, copy lines) carries sources[], reviewStatus (draft → auto_checked → expert_reviewed → live) and version history. Only live items appear in production.

**Status:** partial · src/lib/content/review.ts lists what was written for the app, with its files, sources, stage and the expertise it needs, and /sources shows it. History is in git. Not done: 'only live items in production'. Nothing has been read by an expert yet, so drafts still show

Section: [[3.7 Content pipeline and verification (PIPE)]] · Milestone: [[M3 Content pipeline]]
