import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildKnowledgeQuizReport,
	type KnowledgeQuizReport,
	type QuizSourceNote,
} from './engine';
import { renderKnowledgeQuizOverview, VaultKnowledgeQuizModal } from './modal';
import {
	ANKI_EXPORT_PRO_LEAD,
	bindPro,
	bindWhatPro,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	DEFAULT_SETTINGS,
	normalizeSettings,
	VaultKnowledgeQuizSettingTab,
	type VaultKnowledgeQuizSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class VaultKnowledgeQuizPlugin extends Plugin {
	settings: VaultKnowledgeQuizSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: VaultKnowledgeQuizSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new VaultKnowledgeQuizSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('graduation-cap', 'Start active-recall quiz', () => {
			this.openQuizModal();
		});

		this.addCommand({
			id: 'start-knowledge-quiz',
			name: 'Start active-recall quiz',
			callback: () => {
				this.openQuizModal();
			},
		});

		this.addCommand({
			id: 'copy-quiz-summary',
			name: 'Copy quiz mastery Markdown summary',
			callback: () => {
				void this.copyCurrentQuizMarkdown();
			},
		});

		this.addCommand({
			id: 'export-quiz-csv-anki',
			name: 'Export quiz mastery CSV and Anki deck to vault',
			callback: () => {
				void this.exportQuizBankToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('vault-knowledge-quiz', async (source, el) => {
			const report = await this.evaluateCurrentVault(source.trim() || undefined);
			renderKnowledgeQuizOverview(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openQuizModal(): void {
		const modal = new VaultKnowledgeQuizModal(this.app, this);
		modal.open();
	}

	async collectQuizNotes(): Promise<QuizSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: QuizSourceNote[] = [];
		for (const file of files) {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const fmTags = Array.isArray(fm.tags)
				? fm.tags.map((t) => String(t).replace(/^#/, ''))
				: typeof fm.tags === 'string'
					? [fm.tags.replace(/^#/, '')]
					: [];
			const inlineTags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			const body = await this.app.vault.cachedRead(file);
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';

			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				tags: [...new Set([...fmTags, ...inlineTags])],
				properties: fm,
				body,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(baseYaml?: string): Promise<KnowledgeQuizReport> {
		const notes = await this.collectQuizNotes();
		return buildKnowledgeQuizReport({
			notes,
			baseYaml,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			deckFilter: this.settings.defaultDeck,
			referenceDate: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async copyCurrentQuizMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard.writeText(report.summaryMarkdown);
		new Notice(`Copied quiz mastery summary for ${report.questionCount} questions.`);
	}

	async exportQuizBankToVault(): Promise<void> {
		if (!isPro()) { proNotice(ANKI_EXPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(normalizePath(`${folder}/quiz-mastery-${stamp}.csv`), report.quizCsv);
		await adapter.write(normalizePath(`${folder}/anki-deck-${stamp}.txt`), report.ankiTsv);
		new Notice(`Exported quiz mastery CSV and Anki deck to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<VaultKnowledgeQuizSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
