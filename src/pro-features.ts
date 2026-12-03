import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'quiz-scale',
		line: 'Build exams from up to 100 decks and 2,000 questions instead of the 3-deck / 25-question free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(QUIZ_SCALE_PRO_LEAD); }',
		},
	},
	{
		id: 'mastery-csv',
		line: 'Export RFC-4180 question banks and per-note Bases mastery percentages as CSV.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }',
		},
	},
	{
		id: 'anki-tsv',
		line: 'Write Anki-ready tab-separated deck files and mastery CSV reports directly into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(ANKI_EXPORT_PRO_LEAD); return; }',
		},
	},
];
