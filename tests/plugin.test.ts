// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import VaultKnowledgeQuizPlugin from '../src/main';
import { buildKnowledgeQuizReport } from '../src/engine';
import { renderKnowledgeQuizOverview } from '../src/modal';
import { normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI, SPONSORS } from '../src/pro';
import { whatProFeatures } from '../src/what-pro';

const MANIFEST: PluginManifest = {
	id: 'vault-knowledge-quiz',
	name: 'Vault Knowledge Quiz',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Vault Knowledge Quiz',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('VaultKnowledgeQuizPlugin', () => {
	it('aligns Pro thresholds and native tier URLs from Day 1', () => {
		expect(SPONSORS.minMonthlyUsd).toBe(9);
		expect(SPONSORS.oneTimeUsd).toBe(29);
		expect(PRO_UI.priceText).toBe('$29 once or $9 a month');
		expect(ONE_TIME_SPONSOR_URL).toContain('tier_id=690565');
		expect(MONTHLY_SPONSOR_URL).toContain('tier_id=690564');
	});

	it('normalizes quiz settings safely', () => {
		const s = normalizeSettings({
			scopeFolder: ' Study ',
			scopeTag: '#quiz',
			defaultDeck: ' Biology ',
			quizSize: 0,
			exportFolder: '',
		});
		expect(s.scopeFolder).toBe('Study');
		expect(s.scopeTag).toBe('quiz');
		expect(s.defaultDeck).toBe('Biology');
		expect(s.quizSize).toBe(10);
		expect(s.exportFolder).toBe('Quiz-Exports');
	});

	it('loads and unloads commands and code block processor cleanly', async () => {
		const app = new App();
		const plugin = new VaultKnowledgeQuizPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('vault-knowledge-quiz', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, question badges, and deck mastery rows into the DOM', () => {
		const report = buildKnowledgeQuizReport({
			notes: [
				{
					path: 'Study/Bio.md',
					title: 'Bio',
					properties: { deck: 'Biology', mastery: 'reviewing' },
					body: 'Cells store energy in ==ATP==.',
				},
			],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderKnowledgeQuizOverview(host, report);
		expect(host.querySelectorAll('.vkq-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.vkq-badge').length).toBe(1);
		expect(host.querySelectorAll('.vkq-deck-row').length).toBe(1);
	});

	it('renders empty state cleanly when no questions are extracted', () => {
		const report = buildKnowledgeQuizReport({ notes: [], referenceDate: '2026-12-03' });
		const host = document.createElement('div');
		renderKnowledgeQuizOverview(host, report);
		expect(host.querySelector('.vkq-empty')).not.toBeNull();
	});

	it('renders What Pro adds demo panels without throwing', () => {
		const features = whatProFeatures();
		expect(features.length).toBe(3);
		for (const f of features) {
			const el = document.createElement('div');
			f.demo(el);
			expect(el.textContent?.length).toBeGreaterThan(10);
		}
	});
});
