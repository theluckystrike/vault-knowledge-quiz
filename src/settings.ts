import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import { DEFAULT_QUIZ_SIZE } from './engine';
import type VaultKnowledgeQuizPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface VaultKnowledgeQuizSettings {
	scopeFolder: string;
	scopeTag: string;
	defaultDeck: string;
	quizSize: number;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: VaultKnowledgeQuizSettings = {
	scopeFolder: '',
	scopeTag: '',
	defaultDeck: '',
	quizSize: DEFAULT_QUIZ_SIZE,
	exportFolder: 'Quiz-Exports',
};

export function normalizeSettings(
	raw: Partial<VaultKnowledgeQuizSettings> | null | undefined,
): VaultKnowledgeQuizSettings {
	const parsedSize = Number(raw?.quizSize);
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		defaultDeck: typeof raw?.defaultDeck === 'string' ? raw.defaultDeck.trim() : '',
		quizSize:
			Number.isFinite(parsedSize) && parsedSize >= 1 && parsedSize <= 200
				? Math.round(parsedSize)
				: DEFAULT_SETTINGS.quizSize,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class VaultKnowledgeQuizSettingTab extends PluginSettingTab {
	private plugin: VaultKnowledgeQuizPlugin;

	constructor(app: App, plugin: VaultKnowledgeQuizPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Quiz bank defaults',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path to scan when no .base snippet is supplied.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Study' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'quiz' },
					},
					{
						name: 'Default deck',
						desc: 'Optional deck name to filter by default.',
						control: { type: 'text', key: 'defaultDeck', placeholder: 'Biology' },
					},
					{
						name: 'Questions per session',
						desc: 'Maximum number of questions presented in one interactive quiz run.',
						control: { type: 'text', key: 'quizSize', placeholder: '10' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes mastery CSV and Anki TSV files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Quiz-Exports' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
