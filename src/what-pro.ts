import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildKnowledgeQuizReport, type QuizSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: QuizSourceNote[] = [
	{
		path: 'Study/Biology/Cell-Cycle.md',
		title: 'Cell Cycle',
		folder: 'Study/Biology',
		tags: ['quiz', 'biology'],
		properties: { deck: 'Biology', mastery: 'reviewing', next_review: '2026-12-01' },
		body: `Q: Which phase duplicates nuclear DNA?
- [x] S phase
- [ ] G1 phase
- [ ] M phase

Mitochondria synthesize {{c1::ATP}} through oxidative phosphorylation.`,
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'quiz-scale': (el) => {
		demoText(
			el,
			'Generate exams from up to 100 decks and 2,000 questions across your study vault.',
			'Free cap: 3 decks / 25 questions | Pro cap: 100 decks / 2,000 questions',
		);
	},
	'mastery-csv': (el) => {
		const report = buildKnowledgeQuizReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(el, 'RFC-4180 question bank and mastery status CSV.', report.quizCsv);
	},
	'anki-tsv': (el) => {
		const report = buildKnowledgeQuizReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(el, 'Anki-ready tab-separated import deck.', report.ankiTsv);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
