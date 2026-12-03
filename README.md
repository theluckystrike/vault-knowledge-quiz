# Vault Knowledge Quiz

Vault Knowledge Quiz turns your Markdown study notes into a local-first active-recall quiz and exam engine inside Obsidian. It parses multiple-choice blocks, question-and-answer pairs, cloze deletions, and highlighted facts straight from your vault without sending any note content to external APIs.

<img src="docs/vault-knowledge-quiz.gif" alt="Vault Knowledge Quiz walkthrough">

Rereading lecture notes feels comforting, yet memory research shows passive review fades quickly. Testing yourself forces retrieval and exposes weak spots early. Vault Knowledge Quiz lets you keep writing plain Markdown notes while turning those same pages into structured practice exams and Obsidian Bases mastery dashboards.

## Features

### Local-first question extraction from Markdown notes

<img src="docs/quiz-extraction-bank.png" alt="Question bank extraction from Markdown notes">

You don't need a proprietary flashcard format or cloud sync tool to practice active recall. Vault Knowledge Quiz scans Markdown notes in your chosen folder, tag, or `.base` YAML scope and recognizes four natural study patterns automatically.

Checkbox multiple-choice blocks start with `Q:` followed by `- [x]` for the right option and `- [ ]` for distractors. Direct recall pairs use `Q:` followed by `A:` on the next line. Inline cloze deletions follow the familiar `{{c1::answer}}` pattern, while quick reading highlights wrap key terms in `==double equals==`. Every extracted item keeps a pointer to its source file, deck name, and mastery state.

### Interactive grading and Bases mastery tracking

<img src="docs/quiz-mastery-tracking.png" alt="Interactive grading and deck mastery rollups">

Run `Start active-recall quiz` from the ribbon icon or command palette to launch an interactive practice modal. Multiple-choice items render clean option selectors, while fill-in-the-blank prompts provide text inputs graded with case-insensitive matching so minor capitalization differences never penalize you.

After you submit your answers, the grader scores the session and recommends the next mastery state (`new`, `learning`, `reviewing`, or `mastered`) alongside a spaced review interval of 1, 3, 7, or 14 days. You can also embed a `vault-knowledge-quiz` code block in any study dashboard note to watch per-deck mastery percentages, MCQ versus fill-in-the-blank counts, and overdue review totals update automatically from your `.base` frontmatter.

### Pro mastery CSV and Anki TSV deck export

<img src="docs/quiz-pro-anki-export.png" alt="Pro mastery CSV and Anki TSV export">

The free MIT core supports up to 3 decks and 25 extracted questions, giving you full question extraction, interactive quiz grading, embedded `.base` mastery dashboards, and clipboard Markdown summaries with zero account required. NoteMods Pro expands the ceiling to 100 study decks and 2,000 questions for full semester courses, medical exams, or certification prep.

Pro also writes two portable export files directly into your vault. The RFC-4180 mastery CSV captures every question ID, deck, question type, prompt, expected answer, options list, mastery status, due flag, and source path for spreadsheet analysis. The Anki TSV file outputs UTF-8 tab-separated cards with `#separator:tab`, `#html:false`, and `#tags column:3` headers so Anki Desktop imports your vault cards in seconds.

## Install

Install through Obsidian Community Plugins once approved, or install right away via BRAT.

1. Install the BRAT community plugin in Obsidian if you haven't already.
2. Open BRAT settings and select Add Beta plugin.
3. Enter `theluckystrike/vault-knowledge-quiz` and confirm.
4. Enable Vault Knowledge Quiz under Obsidian Settings in Community plugins.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release into `<vault>/.obsidian/plugins/vault-knowledge-quiz/`, then reload Obsidian and enable the plugin.

## Usage

Add study cues to any Markdown note alongside optional Bases mastery frontmatter.

```markdown
---
deck: Biology
mastery: learning
next_review: 2026-12-05
---

Q: Which organelle produces ATP?
- [x] Mitochondria
- [ ] Ribosome
- [ ] Golgi apparatus

DNA replication occurs during {{c1::S phase}}.
Plants capture sunlight through ==chlorophyll==.
```

Run `Start active-recall quiz` from the command palette to practice immediately, copy a Markdown mastery summary, preview the Pro CSV table, or export CSV and Anki TSV files to your vault.

To embed a live mastery board in your semester index note, add a `vault-knowledge-quiz` code block with a `.base` YAML filter.

```vault-knowledge-quiz
views:
  - name: "Biology Midterm Bank"
    filters:
      and:
        - file.inFolder("Study/Biology")
        - file.hasTag("quiz")
        - deck == "Biology"
```

## Settings

Open Settings and select Vault Knowledge Quiz to customize your study workflow.

- Scope folder limits scanning to a specific directory such as `Study` when no `.base` snippet is provided.
- Scope tag filters notes by a single tag (without the leading hash) such as `quiz`.
- Default deck restricts the interactive modal to one deck such as `Biology`.
- Questions per session caps how many prompts appear in a single interactive practice run (default `10`).
- Export folder defines where Pro saves dated mastery CSV and Anki TSV files (default `Quiz-Exports`).

## FAQ

### Does Vault Knowledge Quiz send my notes to an AI service

No. Question extraction runs 100% locally in TypeScript using deterministic Markdown parsing. Your study notes never leave your device, and zero network requests occur unless you choose to sign in with GitHub for Pro.

### Can I mix multiple-choice and fill-in-the-blank items in the same note

Yes. A single note can hold checkbox multiple-choice blocks, `Q:` / `A:` pairs, `{{c1::cloze}}` deletions, and `==highlighted==` terms all at once. The extractor assigns each item a stable ID tied to its source path and groups them under the note's deck.

### How does Anki import the Pro TSV file

Open Anki Desktop, choose File then Import, and select the generated `anki-deck-YYYY-MM-DD.txt` file from your vault export folder. Because the file includes `#separator:tab`, `#html:false`, and `#tags column:3` headers, Anki maps Front, Back, and Tags automatically.

## NoteMods Pro

The free MIT core handles question extraction, interactive multiple-choice and fill-in-the-blank quizzes, mastery dashboards, embedded `.base` views, and clipboard Markdown summaries for up to 3 decks and 25 questions with no account required. NoteMods Pro raises the limit to 100 decks and 2,000 questions and writes RFC-4180 mastery CSV and Anki-compatible tab-separated deck files into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=vault-knowledge-quiz&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault Knowledge Quiz makes no network requests. Sign in uses the GitHub device flow. Vault Knowledge Quiz sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault Knowledge Quiz sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request study features on the [Vault Knowledge Quiz GitHub repository](https://github.com/theluckystrike/vault-knowledge-quiz/issues). You can also browse the [NoteMods documentation](https://notemods.com/docs/vault-knowledge-quiz/) and starter vault templates at [notemods.com](https://notemods.com/starter-vault/).
