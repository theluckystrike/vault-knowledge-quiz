import { Modal, type App } from 'obsidian';
import { gradeQuizSession, type KnowledgeQuizReport } from './engine';
import type VaultKnowledgeQuizPlugin from './main';
import {
	CSV_EXPORT_PRO_LEAD,
	isPro,
	proNotice,
	QUIZ_SCALE_PRO_LEAD,
} from './pro';

export function renderKnowledgeQuizOverview(
	container: HTMLElement,
	report: KnowledgeQuizReport,
): void {
	container.empty();
	const root = container.createDiv({ cls: 'vkq-root' });

	const header = root.createDiv({ cls: 'vkq-header' });
	header.createEl('h3', { text: report.viewName, cls: 'vkq-title' });
	header.createSpan({
		text: `As of ${report.referenceDate}`,
		cls: 'vkq-subtitle',
	});

	if (report.truncated) {
		root.createDiv({
			cls: 'vkq-banner',
			text: `Showing ${report.questionCount} of ${report.totalMatched} extracted questions under the Free cap (3 decks / 25 questions).`,
		});
	}

	const kpiGrid = root.createDiv({ cls: 'vkq-kpi-grid' });
	const kpis: Array<[string, string]> = [
		['Questions', String(report.questionCount)],
		['Decks', String(report.deckCount)],
		['Due for review', String(report.dueCount)],
		['Mastered', `${report.masteredPct}%`],
	];
	for (const [label, value] of kpis) {
		const card = kpiGrid.createDiv({ cls: 'vkq-kpi-card' });
		card.createDiv({ text: label, cls: 'vkq-kpi-label' });
		card.createDiv({ text: value, cls: 'vkq-kpi-value' });
	}

	if (report.questions.length === 0) {
		root.createDiv({
			cls: 'vkq-empty',
			text: 'No quiz questions found. Add Q: / A: pairs, checkbox multiple-choice items, ==highlights==, or {{c1::cloze}} syntax to your notes.',
		});
		return;
	}

	const list = root.createDiv({ cls: 'vkq-question-list' });
	for (const q of report.questions.slice(0, 12)) {
		const card = list.createDiv({ cls: 'vkq-question-card' });
		const top = card.createDiv({ cls: 'vkq-card-top' });
		top.createSpan({ text: q.prompt, cls: 'vkq-prompt' });
		top.createSpan({
			text: q.kind === 'mcq' ? 'MCQ' : 'Fill blank',
			cls: `vkq-badge vkq-badge-${q.mastery}`,
		});
		card.createDiv({
			text: `${q.deck} · ${q.mastery} · ${q.sourceTitle}`,
			cls: 'vkq-card-meta',
		});
	}

	const deckSection = root.createDiv({ cls: 'vkq-deck-section' });
	deckSection.createEl('h4', { text: 'Deck mastery' });
	for (const deck of report.deckRollups) {
		const row = deckSection.createDiv({ cls: 'vkq-deck-row' });
		row.createSpan({ text: deck.deck });
		row.createSpan({
			text: `${deck.totalQuestions} questions · ${deck.dueCount} due · ${deck.masteryPct}% mastered`,
		});
	}
}

export class VaultKnowledgeQuizModal extends Modal {
	private plugin: VaultKnowledgeQuizPlugin;
	private showCsvPreview = false;
	private answers: Record<string, string> = {};
	private gradedText = '';

	constructor(app: App, plugin: VaultKnowledgeQuizPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		void this.renderAsync();
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private async renderAsync(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const toolbar = contentEl.createDiv({ cls: 'vkq-toolbar' });
		const copyBtn = toolbar.createEl('button', { text: 'Copy summary' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyCurrentQuizMarkdown();
		});

		const csvBtn = toolbar.createEl('button', { text: 'Preview mastery CSV' });
		csvBtn.addEventListener('click', () => {
			this.showCsvPreview = !this.showCsvPreview;
			if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }
			void this.renderAsync();
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export CSV and Anki' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportQuizBankToVault();
		});

		const host = contentEl.createDiv();
		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(QUIZ_SCALE_PRO_LEAD); }
		renderKnowledgeQuizOverview(host, report);

		const sessionQuestions = report.questions.slice(0, this.plugin.settings.quizSize);
		if (sessionQuestions.length > 0) {
			const form = contentEl.createDiv({ cls: 'vkq-quiz-form' });
			form.createEl('h4', { text: 'Interactive practice' });
			for (const q of sessionQuestions) {
				const row = form.createDiv({ cls: 'vkq-practice-row' });
				row.createDiv({ text: q.prompt, cls: 'vkq-prompt' });
				if (q.kind === 'mcq' && q.options.length > 0) {
					const select = row.createEl('select');
					select.createEl('option', { text: 'Select answer', value: '' });
					for (const opt of q.options) {
						select.createEl('option', { text: opt, value: opt });
					}
					select.value = this.answers[q.id] ?? '';
					select.addEventListener('change', () => {
						this.answers[q.id] = select.value;
					});
				} else {
					const input = row.createEl('input', { type: 'text', placeholder: 'Type your answer' });
					input.value = this.answers[q.id] ?? '';
					input.addEventListener('input', () => {
						this.answers[q.id] = input.value;
					});
				}
			}

			const gradeBtn = form.createEl('button', { text: 'Grade answers' });
			gradeBtn.addEventListener('click', () => {
				const res = gradeQuizSession(sessionQuestions, this.answers);
				this.gradedText = `Score: ${res.correctCount}/${res.total} (${res.scorePct}%) · Next mastery: ${res.nextMastery} · Next review in ${res.nextIntervalDays} days`;
				void this.renderAsync();
			});

			if (this.gradedText) {
				form.createDiv({ text: this.gradedText, cls: 'vkq-grade-banner' });
			}
		}

		if (this.showCsvPreview && isPro() && report.quizCsv) {
			contentEl.createEl('pre', { text: report.quizCsv });
		}
	}
}
