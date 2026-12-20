# Verse

A Christian all-in-one app for a South African NPO. It was called "31" in the spec; the code folder is still `gab/`. React 19 + TypeScript + Vite PWA, Firebase (`verse-app-za`), Capacitor later.

## Before building anything
1. **Find every requirement that touches the feature.**
   - `grep -i "<topic>" docs/spec/spec-ids.tsv` gives one line per spec ID with its status, milestone, section and text.
   - Also search the full text: `docs/spec/31-product-spec.md` and `docs/spec/31-spec-updates-2026-12-16.md`.
   - Section 13 of the spec says which IDs belong to which milestone.
2. **Check `docs/spec/decisions.md`.** Where the user's later decisions differ from the spec, the decisions win.
3. **For cross-cutting questions, ask the graph:** `graphify query "<question>"`. It covers the code, the spec and the decisions, and lives in `graphify-out/`. Run `/graphify . --update` after big changes.
4. **After building, update `docs/spec/status.json`** and run `npm run spec`. That rebuilds `spec-ids.tsv` and the Obsidian vault in `docs/vault/`.

## The mastery standard
**Every change meets `docs/MASTERY.md`** (50 disciplines, each with a test). Read it before building; check your change against it before opening a pull request. Use free, openly licensed third-party tools and data first.

## How changes reach main
- Work on a branch, open a pull request. Never push to `main` directly.
- CI (`.github/workflows/ci.yml`) runs types, lint, unit, rules and phone tests. It must be green.
- CodeRabbit reviews every pull request against `docs/MASTERY.md` and `CLAUDE.md` (`.coderabbit.yaml`). Fix or answer every comment; ask `@coderabbitai` for edits or tests where useful.
- The repo is public: no personal emails, phone numbers or secrets in files or commits.

## Rules (from spec section 0 and the user)
- **No invented content.** Scripture, history and language data come from loaded corpora or named sources. Everything else stays a draft with a sources line until reviewed (PIPE-001).
- Name spec IDs in code comments and reports.
- Free or cheapest first: mark `COST_FLAG`. Anything a lawyer must check is marked `LEGAL_REVIEW`.
- Accessibility is part of done (section 3.1).
- Copy follows the user's voice examples, with no AI design tells.
- **Git identity for this repo: MrsNqobiG <131915232+MrsNqobiG@users.noreply.github.com>** (user decisions 18 and 20 Dec 2026: never a personal email in a commit). Set in the repo-local git config, with a credential helper that pushes as MrsNqobiG. No AI co-author lines (rule 0.1.8). Repo: github.com/MrsNqobiG/verse (public since 21 Dec 2026, with history cleaned of personal addresses; nqobile-arch has write). The pre-clean-up history and its PR reviews are in the private MrsNqobiG/verse-archive: never push it anywhere public.

## Commands
- `npm run dev` starts the dev server.
- `npm run check` runs tsc, eslint and vitest.
- `npm run e2e` runs Playwright and axe checks.
- `npm run spec` rebuilds the spec index and vault.
