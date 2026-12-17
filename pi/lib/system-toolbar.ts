import { createRequire } from "node:module";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import type { Theme } from "@earendil-works/pi-coding-agent";

type Progress = { downloaded: number; total: number };
const { downloadProgress } = createRequire(import.meta.url)("../../bin/memory/panel-status.js") as {
	downloadProgress(): Progress | undefined;
};

export function memoryLine(width: number, theme: Theme, progress: Progress) {
	const ratio = progress.downloaded / progress.total;
	const cells = Math.floor(ratio * 12);
	const percent = `${Math.floor(ratio * 100)}%`;
	const bar = theme.fg("accent", "━".repeat(cells)) + theme.fg("dim", "─".repeat(12 - cells));
	const label = ratio === 1 ? "Verifying" : "Downloading";
	const size = `${Math.floor(progress.downloaded / 1e6)}/${Math.floor(progress.total / 1e6)} MB`;
	const choices = [`${label} Qwen3  ${bar}  ${percent}  ${size}`, `${label} Qwen3  ${percent}`, `${label} ${percent}`];
	return truncateToWidth(choices.find(s => visibleWidth(s) <= width) ?? (ratio === 1 ? "Verify" : `↓ ${percent}`), width);
}

export function systemToolbar(refresh: () => void) {
	let progress = downloadProgress();
	const timer = setInterval(() => {
		const next = downloadProgress();
		if (next?.downloaded === progress?.downloaded && next?.total === progress?.total) return;
		progress = next;
		refresh();
	}, 1000);
	timer.unref();
	return {
		render: (width: number, theme: Theme) => progress ? [memoryLine(width, theme, progress)] : [],
		dispose() { clearInterval(timer); },
	};
}
