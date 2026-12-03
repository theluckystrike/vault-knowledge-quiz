import { describe, expect, it } from 'vitest';
import {
	buildAnkiTsv,
	buildKnowledgeQuizReport,
	buildQuizCsv,
	computeMasteryLevel,
	extractQuestionsFromNote,
	FREE_MAX_DECKS,
	FREE_MAX_QUESTIONS,
	gradeQuizSession,
	isDueForReview,
	nextReviewIntervalDays,
	normalizeMastery,
	parseBaseQuizConfig,
	type QuizSourceNote,
} from '../src/engine';

function makeStudyNote(
	title: string,
	body: string,
	props: Record<string, unknown> = {},
	folder = 'Study',
	tags: string[] = ['quiz'],
): QuizSourceNote {
	return {
		path: `${folder}/${title.replace(/\s+/g, '-')}.md`,
		title,
		folder,
		tags,
		properties: { deck: 'Biology', mastery: 'new', ...props },
		body,
	};
}

describe('parseBaseQuizConfig', () => {
	it('returns default config when yaml is empty', () => {
		const cfg = parseBaseQuizConfig('');
		expect(cfg.viewName).toBe('Vault Knowledge Quiz');
		expect(cfg.deck).toBe('');
	});

	it('extracts view name, folder, tag, deck, and mastery from .base yaml', () => {
		const cfg = parseBaseQuizConfig(`
views:
  - name: "Biology Exam Prep"
    filters:
      and:
        - file.inFolder("Study/Bio")
        - file.hasTag("quiz")
        - deck == "Biology"
        - mastery == "learning"
`);
		expect(cfg.viewName).toBe('Biology Exam Prep');
		expect(cfg.folder).toBe('Study/Bio');
		expect(cfg.tag).toBe('quiz');
		expect(cfg.deck).toBe('Biology');
		expect(cfg.mastery).toBe('learning');
	});
});

describe('mastery helpers and spaced repetition intervals', () => {
	it('normalizes mastery aliases cleanly', () => {
		expect(normalizeMastery('solid')).toBe('mastered');
		expect(normalizeMastery('familiar')).toBe('reviewing');
		expect(normalizeMastery('active')).toBe('learning');
		expect(normalizeMastery('unknown')).toBe('new');
	});

	it('computes mastery level from score percentage and attempt count', () => {
		expect(computeMasteryLevel(100, 0)).toBe('new');
		expect(computeMasteryLevel(40, 2)).toBe('learning');
		expect(computeMasteryLevel(75, 4)).toBe('reviewing');
		expect(computeMasteryLevel(90, 5)).toBe('mastered');
	});

	it('returns escalating review intervals per mastery level', () => {
		expect(nextReviewIntervalDays('new')).toBe(1);
		expect(nextReviewIntervalDays('learning')).toBe(3);
		expect(nextReviewIntervalDays('reviewing')).toBe(7);
		expect(nextReviewIntervalDays('mastered')).toBe(14);
	});

	it('marks new or past-due notes as due for review', () => {
		expect(isDueForReview('', '2026-12-03', 'new')).toBe(true);
		expect(isDueForReview('2026-12-01', '2026-12-03', 'reviewing')).toBe(true);
		expect(isDueForReview('2026-12-10', '2026-12-03', 'mastered')).toBe(false);
	});
});

describe('question extraction and grading golden spec vectors', () => {
	it('Vector 1: extracts MCQ checkboxes, Q/A pairs, cloze syntax, and ==highlights==', () => {
		const note = makeStudyNote(
			'Cell Biology',
			`Q: Which organelle produces ATP?
- [x] Mitochondria
- [ ] Ribosome
- [ ] Golgi apparatus

Q: What is the power currency of cells?
A: ATP

DNA replication occurs in {{c1::S phase}}.
Plants capture light via ==chlorophyll==.`,
		);
		const qs = extractQuestionsFromNote(note, '2026-12-03');
		expect(qs.length).toBe(4);
		expect(qs[0]?.kind).toBe('mcq');
		expect(qs[0]?.options.length).toBe(3);
		expect(qs[0]?.answer).toBe('Mitochondria');
		expect(qs[1]?.kind).toBe('fill-blank');
		expect(qs[1]?.answer).toBe('ATP');
		expect(qs[2]?.prompt).toContain('_____');
		expect(qs[2]?.answer).toBe('S phase');
		expect(qs[3]?.answer).toBe('chlorophyll');
	});

	it('Vector 2: grades quiz sessions case-insensitively and computes next mastery interval', () => {
		const note = makeStudyNote(
			'TCP Basics',
			`Q: Default HTTPS port?
A: 443

TCP uses a {{c1::three-way}} handshake.`,
			{ deck: 'Networking' },
		);
		const qs = extractQuestionsFromNote(note, '2026-12-03');
		const result = gradeQuizSession(qs, {
			[qs[0]!.id]: '443',
			[qs[1]!.id]: 'THREE-WAY',
		});
		expect(result.correctCount).toBe(2);
		expect(result.scorePct).toBe(100);
		expect(result.nextMastery).toBe('mastered');
		expect(result.nextIntervalDays).toBe(14);
	});

	it('Vector 3: scopes study notes via .base YAML folder, tag, and deck filters', () => {
		const report = buildKnowledgeQuizReport({
			notes: [
				makeStudyNote('Bio1', 'Cells use ==ATP==.', { deck: 'Biology' }, 'Study/Bio', ['quiz']),
				makeStudyNote('Hist1', 'Rome fell in ==476==.', { deck: 'History' }, 'Study/Bio', ['quiz']),
				makeStudyNote('Archive1', 'Ignored ==item==.', { deck: 'Biology' }, 'Archive', ['quiz']),
			],
			baseYaml: `
views:
  - name: "Bio Deck"
    filters:
      and:
        - file.inFolder("Study/Bio")
        - file.hasTag("quiz")
        - deck == "Biology"
`,
			referenceDate: '2026-12-03',
		});
		expect(report.viewName).toBe('Bio Deck');
		expect(report.questionCount).toBe(1);
		expect(report.questions[0]?.answer).toBe('ATP');
	});

	it('Vector 4: enforces Free cap (3 decks / 25 questions) and keeps Pro CSV/Anki empty', () => {
		const notes: QuizSourceNote[] = [];
		for (let i = 1; i <= 30; i++) {
			notes.push(
				makeStudyNote(`Card ${i}`, `Fact number ${i} is ==value-${i}==.`, {
					deck: `Deck-${(i % 5) + 1}`,
				}),
			);
		}
		const report = buildKnowledgeQuizReport({
			notes,
			referenceDate: '2026-12-03',
			isPro: false,
		});
		expect(report.truncated).toBe(true);
		expect(report.deckCount).toBeLessThanOrEqual(FREE_MAX_DECKS);
		expect(report.questionCount).toBeLessThanOrEqual(FREE_MAX_QUESTIONS);
		expect(report.quizCsv).toBe('');
		expect(report.ankiTsv).toBe('');
	});

	it('Vector 5: produces RFC-4180 mastery CSV and Anki TSV export for Pro users', () => {
		const report = buildKnowledgeQuizReport({
			notes: [
				makeStudyNote(
					'SQL Joins',
					`Q: Which join returns only matching rows?
- [x] INNER JOIN
- [ ] LEFT JOIN`,
					{ deck: 'SQL', mastery: 'mastered', next_review: '2026-12-20' },
				),
			],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(report.quizCsv).toContain('SQL,mcq');
		expect(report.quizCsv).toContain('INNER JOIN');
		expect(report.ankiTsv).toContain('#separator:tab');
		expect(report.ankiTsv).toContain('INNER JOIN');
		expect(report.ankiTsv).toContain('\t');
	});

	it('aggregates deck mastery rollups accurately across multiple mastery states', () => {
		const report = buildKnowledgeQuizReport({
			notes: [
				makeStudyNote('N1', 'Term ==Velocity==.', { deck: 'Physics', mastery: 'mastered', next_review: '2026-12-20' }),
				makeStudyNote('N2', 'Term ==Momentum==.', { deck: 'Physics', mastery: 'learning', next_review: '2026-12-01' }),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.deckRollups[0]?.masteryPct).toBe(50);
		expect(report.deckRollups[0]?.dueCount).toBe(1);
	});

	it('buildQuizCsv and buildAnkiTsv handle commas and tabs safely', () => {
		const report = buildKnowledgeQuizReport({
			notes: [makeStudyNote('Esc', 'A, B, ==C, D==.', { deck: 'General' })],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(buildQuizCsv(report.questions)).toContain('"C, D"');
		expect(buildAnkiTsv(report.questions)).toContain('#html:false');
	});
});

describe('extra edge cases', () => {
	it('ignores notes with empty body safely', () => {
		const report = buildKnowledgeQuizReport({
			notes: [makeStudyNote('Empty', '')],
			referenceDate: '2026-12-03',
		});
		expect(report.questionCount).toBe(0);
	});
});
