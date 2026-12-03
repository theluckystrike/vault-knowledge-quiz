export type QuestionKind = 'mcq' | 'fill-blank';
export type MasteryLevel = 'new' | 'learning' | 'reviewing' | 'mastered';

export const FREE_MAX_DECKS = 3;
export const FREE_MAX_QUESTIONS = 25;
export const PRO_MAX_DECKS = 100;
export const PRO_MAX_QUESTIONS = 2000;
export const DEFAULT_QUIZ_SIZE = 10;

export interface QuizSourceNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	properties: Record<string, unknown>;
	body?: string;
}

export interface BaseQuizConfig {
	viewName: string;
	folder: string;
	tag: string;
	deck: string;
	mastery: string;
}

export interface QuizQuestion {
	id: string;
	sourcePath: string;
	sourceTitle: string;
	deck: string;
	kind: QuestionKind;
	prompt: string;
	answer: string;
	options: string[];
	mastery: MasteryLevel;
	dueForReview: boolean;
	tags: string[];
}

export interface DeckMasteryRollup {
	deck: string;
	totalQuestions: number;
	mcqCount: number;
	fillBlankCount: number;
	masteredCount: number;
	dueCount: number;
	masteryPct: number;
}

export interface QuizGradeItem {
	questionId: string;
	prompt: string;
	expected: string;
	submitted: string;
	correct: boolean;
}

export interface QuizGradeResult {
	total: number;
	correctCount: number;
	scorePct: number;
	nextMastery: MasteryLevel;
	nextIntervalDays: number;
	items: QuizGradeItem[];
}

export interface KnowledgeQuizReport {
	viewName: string;
	referenceDate: string;
	isPro: boolean;
	truncated: boolean;
	totalMatched: number;
	questionCount: number;
	deckCount: number;
	mcqCount: number;
	fillBlankCount: number;
	dueCount: number;
	masteredPct: number;
	questions: QuizQuestion[];
	deckRollups: DeckMasteryRollup[];
	summaryMarkdown: string;
	quizCsv: string;
	ankiTsv: string;
}

export interface BuildQuizOptions {
	notes: QuizSourceNote[];
	baseYaml?: string;
	scopeFolder?: string;
	scopeTag?: string;
	deckFilter?: string;
	masteryFilter?: string;
	referenceDate?: string;
	isPro?: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseBaseQuizConfig(baseYaml: string): BaseQuizConfig {
	const cfg: BaseQuizConfig = {
		viewName: 'Vault Knowledge Quiz',
		folder: '',
		tag: '',
		deck: '',
		mastery: '',
	};
	if (!baseYaml || !baseYaml.trim()) return cfg;

	const nameMatch = /name:\s*["']?([^"'\n]+)["']?/i.exec(baseYaml);
	if (nameMatch?.[1]) cfg.viewName = nameMatch[1].trim();

	const folderMatch = /file\.inFolder\(\s*["']([^"']+)["']\s*\)/i.exec(baseYaml);
	if (folderMatch?.[1]) cfg.folder = folderMatch[1].trim();

	const tagMatch = /file\.hasTag\(\s*["']#?([^"']+)["']\s*\)/i.exec(baseYaml);
	if (tagMatch?.[1]) cfg.tag = tagMatch[1].trim();

	const deckMatch = /deck\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (deckMatch?.[1]) cfg.deck = deckMatch[1].trim();

	const masteryMatch = /mastery\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (masteryMatch?.[1]) cfg.mastery = masteryMatch[1].trim();

	return cfg;
}

export function normalizeMastery(raw: unknown): MasteryLevel {
	const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
	if (s === 'mastered' || s === 'complete' || s === 'solid') return 'mastered';
	if (s === 'reviewing' || s === 'review' || s === 'familiar') return 'reviewing';
	if (s === 'learning' || s === 'in-progress' || s === 'active') return 'learning';
	return 'new';
}

export function computeMasteryLevel(scorePct: number, attempts: number): MasteryLevel {
	if (attempts <= 0) return 'new';
	if (scorePct >= 85) return 'mastered';
	if (scorePct >= 60) return 'reviewing';
	return 'learning';
}

export function nextReviewIntervalDays(mastery: MasteryLevel): number {
	switch (mastery) {
		case 'new':
			return 1;
		case 'learning':
			return 3;
		case 'reviewing':
			return 7;
		case 'mastered':
			return 14;
	}
}

export function isDueForReview(nextReviewDate: string, referenceDate: string, mastery: MasteryLevel): boolean {
	if (mastery === 'new') return true;
	if (!ISO_DATE_RE.test(nextReviewDate) || !ISO_DATE_RE.test(referenceDate)) return false;
	return nextReviewDate <= referenceDate;
}

export function extractQuestionsFromNote(
	note: QuizSourceNote,
	referenceDate: string,
): QuizQuestion[] {
	const body = (note.body ?? '').replace(/^---[\s\S]*?---\s*/, '');
	if (!body.trim()) return [];

	const p = note.properties;
	const deck = typeof p.deck === 'string' && p.deck.trim()
		? p.deck.trim()
		: (note.folder ? note.folder.split('/')[0] || 'General' : 'General');
	const mastery = normalizeMastery(p.mastery);
	const nextReview = typeof p.next_review === 'string' ? p.next_review.trim() : '';
	const dueForReview = isDueForReview(nextReview, referenceDate, mastery);
	const tags = note.tags ?? [];

	const extracted: QuizQuestion[] = [];
	let seq = 0;

	// 1. Explicit MCQ blocks:
	// Q: Question text
	// - [x] Correct answer
	// - [ ] Distractor 1
	const lines = body.split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]?.trim() ?? '';
		const qMatch = /^Q:\s*(.+)$/i.exec(line);
		if (!qMatch?.[1]) continue;

		const prompt = qMatch[1].trim();
		const options: string[] = [];
		let correctAnswer = '';
		let j = i + 1;

		// Check for inline A: answer right after Q:
		const nextLine = lines[j]?.trim() ?? '';
		const aMatch = /^A:\s*(.+)$/i.exec(nextLine);
		if (aMatch?.[1]) {
			correctAnswer = aMatch[1].trim();
			seq += 1;
			extracted.push({
				id: `${note.path}#q${seq}`,
				sourcePath: note.path,
				sourceTitle: note.title,
				deck,
				kind: 'fill-blank',
				prompt,
				answer: correctAnswer,
				options: [],
				mastery,
				dueForReview,
				tags,
			});
			i = j;
			continue;
		}

		// Otherwise check checkbox options
		while (j < lines.length) {
			const optLine = lines[j]?.trim() ?? '';
			const optMatch = /^-\s*\[([ xX])\]\s*(.+)$/.exec(optLine);
			if (!optMatch?.[2]) break;
			const optText = optMatch[2].trim();
			options.push(optText);
			if (optMatch[1]?.toLowerCase() === 'x' && !correctAnswer) {
				correctAnswer = optText;
			}
			j += 1;
		}
		if (options.length >= 2 && correctAnswer) {
			seq += 1;
			extracted.push({
				id: `${note.path}#q${seq}`,
				sourcePath: note.path,
				sourceTitle: note.title,
				deck,
				kind: 'mcq',
				prompt,
				answer: correctAnswer,
				options,
				mastery,
				dueForReview,
				tags,
			});
			i = j - 1;
		}
	}

	// 2. Cloze deletions {{c1::answer}} or ==highlighted answer==
	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#') || line.startsWith('Q:') || line.startsWith('A:')) continue;

		const clozeRe = /\{\{c\d+::([^}]+)\}\}/g;
		let m: RegExpExecArray | null;
		while ((m = clozeRe.exec(line)) !== null) {
			const ans = m[1]?.trim() ?? '';
			if (!ans) continue;
			const prompt = line.replace(m[0], '_____');
			seq += 1;
			extracted.push({
				id: `${note.path}#q${seq}`,
				sourcePath: note.path,
				sourceTitle: note.title,
				deck,
				kind: 'fill-blank',
				prompt,
				answer: ans,
				options: [],
				mastery,
				dueForReview,
				tags,
			});
		}

		const hiRe = /==([^=]{2,80})==/g;
		while ((m = hiRe.exec(line)) !== null) {
			const ans = m[1]?.trim() ?? '';
			if (!ans) continue;
			const prompt = line.replace(m[0], '_____');
			seq += 1;
			extracted.push({
				id: `${note.path}#q${seq}`,
				sourcePath: note.path,
				sourceTitle: note.title,
				deck,
				kind: 'fill-blank',
				prompt,
				answer: ans,
				options: [],
				mastery,
				dueForReview,
				tags,
			});
		}
	}

	return extracted;
}

export function gradeQuizSession(
	questions: QuizQuestion[],
	answers: Record<string, string>,
): QuizGradeResult {
	const items: QuizGradeItem[] = questions.map((q) => {
		const submitted = (answers[q.id] ?? '').trim();
		const correct = submitted.toLowerCase() === q.answer.trim().toLowerCase();
		return {
			questionId: q.id,
			prompt: q.prompt,
			expected: q.answer,
			submitted,
			correct,
		};
	});

	const total = items.length;
	const correctCount = items.filter((i) => i.correct).length;
	const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
	const nextMastery = computeMasteryLevel(scorePct, total);
	const nextIntervalDays = nextReviewIntervalDays(nextMastery);

	return {
		total,
		correctCount,
		scorePct,
		nextMastery,
		nextIntervalDays,
		items,
	};
}

function csvEscape(value: string | number | boolean): string {
	const text = String(value);
	if (/[",\r\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

function tsvSanitize(value: string): string {
	return value.replace(/[\t\r\n]+/g, ' ').trim();
}

export function buildQuizCsv(questions: QuizQuestion[]): string {
	const header = [
		'id',
		'deck',
		'kind',
		'prompt',
		'answer',
		'options',
		'mastery',
		'due_for_review',
		'source_path',
	].join(',');
	const rows = questions.map((q) =>
		[
			q.id,
			q.deck,
			q.kind,
			q.prompt,
			q.answer,
			q.options.join(' | '),
			q.mastery,
			q.dueForReview,
			q.sourcePath,
		]
			.map(csvEscape)
			.join(','),
	);
	return [header, ...rows].join('\r\n');
}

export function buildAnkiTsv(questions: QuizQuestion[]): string {
	const lines: string[] = [
		'#separator:tab',
		'#html:false',
		'#tags column:3',
	];
	for (const q of questions) {
		const front = q.kind === 'mcq' && q.options.length > 0
			? `${q.prompt} (${q.options.join(' / ')})`
			: q.prompt;
		const back = q.answer;
		const tagList = [...new Set([q.deck.replace(/\s+/g, '-').toLowerCase(), q.kind, ...q.tags])].join(' ');
		lines.push(`${tsvSanitize(front)}\t${tsvSanitize(back)}\t${tsvSanitize(tagList)}`);
	}
	return lines.join('\n');
}

function matchesScope(note: QuizSourceNote, scopeFolder: string, scopeTag: string): boolean {
	if (scopeFolder) {
		const folder = (note.folder ?? '').toLowerCase();
		const pathLower = note.path.toLowerCase();
		const target = scopeFolder.toLowerCase().replace(/^\/+|\/+$/g, '');
		if (!folder.startsWith(target) && !pathLower.startsWith(`${target}/`)) {
			return false;
		}
	}
	if (scopeTag) {
		const cleanTag = scopeTag.replace(/^#/, '').toLowerCase();
		const noteTags = (note.tags ?? []).map((t) => t.replace(/^#/, '').toLowerCase());
		if (!noteTags.includes(cleanTag)) return false;
	}
	return true;
}

export function buildKnowledgeQuizReport(options: BuildQuizOptions): KnowledgeQuizReport {
	const baseCfg = parseBaseQuizConfig(options.baseYaml ?? '');
	const scopeFolder = baseCfg.folder || options.scopeFolder || '';
	const scopeTag = baseCfg.tag || options.scopeTag || '';
	const deckFilter = (baseCfg.deck || options.deckFilter || '').trim().toLowerCase();
	const masteryFilter = (baseCfg.mastery || options.masteryFilter || '').trim().toLowerCase();
	const referenceDate =
		options.referenceDate && ISO_DATE_RE.test(options.referenceDate)
			? options.referenceDate
			: new Date().toISOString().slice(0, 10);
	const pro = Boolean(options.isPro);

	const maxDecks = pro ? PRO_MAX_DECKS : FREE_MAX_DECKS;
	const maxQuestions = pro ? PRO_MAX_QUESTIONS : FREE_MAX_QUESTIONS;

	const allQuestions: QuizQuestion[] = [];
	for (const note of options.notes) {
		if (!matchesScope(note, scopeFolder, scopeTag)) continue;
		const extracted = extractQuestionsFromNote(note, referenceDate);
		for (const q of extracted) {
			if (deckFilter && q.deck.toLowerCase() !== deckFilter) continue;
			if (masteryFilter && q.mastery !== normalizeMastery(masteryFilter)) continue;
			allQuestions.push(q);
		}
	}

	allQuestions.sort((a, b) => {
		if (a.dueForReview !== b.dueForReview) return a.dueForReview ? -1 : 1;
		return a.deck.localeCompare(b.deck) || a.id.localeCompare(b.id);
	});

	const totalMatched = allQuestions.length;
	const allowedDecks = new Set<string>();
	const questions: QuizQuestion[] = [];
	let truncated = false;

	for (const q of allQuestions) {
		if (!allowedDecks.has(q.deck)) {
			if (allowedDecks.size >= maxDecks) {
				truncated = true;
				continue;
			}
			allowedDecks.add(q.deck);
		}
		if (questions.length >= maxQuestions) {
			truncated = true;
			continue;
		}
		questions.push(q);
	}

	const deckMap = new Map<string, QuizQuestion[]>();
	for (const q of questions) {
		const list = deckMap.get(q.deck) ?? [];
		list.push(q);
		deckMap.set(q.deck, list);
	}

	const deckRollups: DeckMasteryRollup[] = [...deckMap.entries()]
		.map(([deck, list]) => {
			const mcqCount = list.filter((q) => q.kind === 'mcq').length;
			const fillBlankCount = list.filter((q) => q.kind === 'fill-blank').length;
			const masteredCount = list.filter((q) => q.mastery === 'mastered').length;
			const dueCount = list.filter((q) => q.dueForReview).length;
			const masteryPct = list.length ? Math.round((masteredCount / list.length) * 100) : 0;
			return {
				deck,
				totalQuestions: list.length,
				mcqCount,
				fillBlankCount,
				masteredCount,
				dueCount,
				masteryPct,
			};
		})
		.sort((a, b) => b.dueCount - a.dueCount || a.deck.localeCompare(b.deck));

	const mcqCount = questions.filter((q) => q.kind === 'mcq').length;
	const fillBlankCount = questions.filter((q) => q.kind === 'fill-blank').length;
	const dueCount = questions.filter((q) => q.dueForReview).length;
	const masteredCount = questions.filter((q) => q.mastery === 'mastered').length;
	const masteredPct = questions.length ? Math.round((masteredCount / questions.length) * 100) : 0;

	const summaryLines: string[] = [
		`# ${baseCfg.viewName}`,
		'',
		`Snapshot date: ${referenceDate} | Questions: ${questions.length} | Decks: ${deckRollups.length} | Due: ${dueCount} | Mastered: ${masteredPct}%`,
		'',
		'## Deck mastery',
		'',
		...deckRollups.map(
			(d) =>
				`- ${d.deck}: ${d.totalQuestions} questions (${d.mcqCount} MCQ, ${d.fillBlankCount} fill-in-the-blank), ${d.dueCount} due, ${d.masteryPct}% mastered`,
		),
	];

	return {
		viewName: baseCfg.viewName,
		referenceDate,
		isPro: pro,
		truncated,
		totalMatched,
		questionCount: questions.length,
		deckCount: deckRollups.length,
		mcqCount,
		fillBlankCount,
		dueCount,
		masteredPct,
		questions,
		deckRollups,
		summaryMarkdown: summaryLines.join('\n'),
		quizCsv: pro ? buildQuizCsv(questions) : '',
		ankiTsv: pro ? buildAnkiTsv(questions) : '',
	};
}
