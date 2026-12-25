/**
 * Perintah roadmap. Sumber kebenaran: docs/roadmap/P*.md.
 *
 *   pnpm roadmap                ringkasan per status dan per fase
 *   pnpm roadmap:show P03       detail satu paket
 *   pnpm roadmap:next           paket Backlog yang dependensinya sudah Done atau Review
 *   pnpm roadmap:sync           tulis ROADMAP.md dan tabel pekerjaan aktif di PROGRESS.md
 *   pnpm roadmap:check          validasi aturan, sinkron dengan hasil sync, dan tautan
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	type Count,
	PHASE_NAMES,
	type Package,
	STATUSES,
	activePackages,
	loadPackages,
	nextPackages,
	openDecisions,
	validatePackages,
} from "./parse";

const ROADMAP_DIR = "docs/roadmap";
const ROADMAP_FILE = "ROADMAP.md";
const PROGRESS_FILE = "PROGRESS.md";
const START = "<!-- roadmap:active:start -->";
const END = "<!-- roadmap:active:end -->";

function bar(done: number, total: number, width = 10): string {
	const filled = total === 0 ? 0 : Math.round((done / total) * width);
	return "█".repeat(filled) + "░".repeat(width - filled);
}

function percent(count: Count): string {
	return count.total === 0 ? "0%" : `${Math.round((count.done / count.total) * 100)}%`;
}

function sumCriteria(pkgs: Package[]): Count {
	return pkgs.reduce(
		(acc, p) => ({ done: acc.done + p.criteria.done, total: acc.total + p.criteria.total }),
		{ done: 0, total: 0 },
	);
}

function phases(): number[] {
	return Object.keys(PHASE_NAMES).map(Number);
}

function printSummary(pkgs: Package[]): void {
	console.log(`Roadmap EdgeForm: ${pkgs.length} paket\n\nStatus`);
	for (const status of STATUSES) {
		const n = pkgs.filter((p) => p.status === status).length;
		console.log(`  ${status.padEnd(12)} ${String(n).padStart(3)}  ${bar(n, pkgs.length, 20)}`);
	}
	console.log("\nFase (bar = kriteria selesai)");
	for (const phase of phases()) {
		const group = pkgs.filter((p) => p.phase === phase);
		const c = sumCriteria(group);
		const done = group.filter((p) => p.status === "Done").length;
		const review = group.filter((p) => p.status === "Review").length;
		console.log(
			`  ${phase}. ${PHASE_NAMES[phase].padEnd(28)} [${bar(c.done, c.total)}] ${c.done}/${c.total} · Done ${done} · Review ${review}`,
		);
	}
	const total = sumCriteria(pkgs);
	console.log(`\nTotal kriteria: ${total.done}/${total.total} (${percent(total)})`);
}

function normalizeId(raw: string): string {
	const match = raw.toUpperCase().match(/^P(\d{1,2})$/);
	return match ? `P${match[1].padStart(2, "0")}` : raw;
}

function printShow(pkgs: Package[], rawId: string | undefined): number {
	const p = pkgs.find((x) => x.id === normalizeId(rawId ?? ""));
	if (!p) {
		console.error(`Paket "${rawId ?? ""}" tidak ditemukan. Contoh: pnpm roadmap:show P03`);
		return 1;
	}
	console.log(`${p.id} — ${p.title}`);
	console.log(`Status: ${p.status} · Deployment: ${p.deployment} · Prioritas: ${p.priority}`);
	console.log(`Fase ${p.phase} (${PHASE_NAMES[p.phase]}) · Gelombang ${p.wave} · Diubah ${p.updated}`);
	console.log(`Bergantung pada: ${p.dependsOn.join(", ") || "—"}`);
	console.log(`Branch: ${p.branch ?? "—"} · Commit: ${p.commits.join(", ") || "—"}`);
	if (p.deployRef) console.log(`Deploy: ${p.deployRef}`);
	if (p.blockedReason) console.log(`Diblokir: ${p.blockedReason}`);
	console.log(`Kriteria selesai: ${p.criteria.done}/${p.criteria.total}`);
	console.log(`Keputusan terbuka: ${openDecisions(p.body).join(", ") || "—"}`);
	console.log(`Berkas: ${ROADMAP_DIR}/${p.file}\n`);
	console.log(p.body.trim().replace(/^# .*\r?\n/, "").trim());
	return 0;
}

function printNext(pkgs: Package[]): void {
	const ready = nextPackages(pkgs);
	if (ready.length === 0) {
		console.log("Tidak ada paket Backlog yang dependensinya sudah Done atau Review.");
		return;
	}
	console.log("Siap dikerjakan (Backlog, dependensi Done atau Review):");
	for (const p of ready) {
		console.log(`  ${p.id}  ${p.title}  [fase ${p.phase}, gelombang ${p.wave}]  bergantung pada: ${p.dependsOn.join(", ") || "—"}`);
	}
}

/** Ringkasan untuk ROADMAP.md. Hanya dari berkas paket, tanpa waktu sekarang, agar hasilnya bisa dibandingkan. */
export function renderRoadmap(pkgs: Package[]): string {
	const latest = pkgs.map((p) => p.updated).sort().pop() ?? "—";
	const total = sumCriteria(pkgs);
	const lines: string[] = [
		"<!-- Dibuat otomatis oleh `pnpm roadmap:sync` dari docs/roadmap/P*.md. Jangan diedit tangan. -->",
		"",
		"# ROADMAP EdgeForm",
		"",
		"Ringkasan semua paket. Detail, checklist, dan bukti ada di [docs/roadmap](docs/roadmap/README.md).",
		"",
		`Berdasarkan berkas paket per ${latest}. Kriteria selesai: **${total.done}/${total.total}** (${percent(total)}).`,
		"",
		"## Ringkasan per status",
		"",
		"| Status | Paket |",
		"|---|---|",
		...STATUSES.map((s) => `| ${s} | ${pkgs.filter((p) => p.status === s).length} |`),
		"",
	];
	for (const phase of phases()) {
		const group = pkgs.filter((p) => p.phase === phase);
		const c = sumCriteria(group);
		lines.push(
			`## Fase ${phase}: ${PHASE_NAMES[phase]}`,
			"",
			`Kriteria ${c.done}/${c.total} · ${bar(c.done, c.total)} · ${percent(c)}`,
			"",
			"| Paket | Judul | Status | Deployment | Kriteria | Branch |",
			"|---|---|---|---|---|---|",
			...group.map(
				(p) =>
					`| [${p.id}](docs/roadmap/${p.file}) | ${p.title} | ${p.status} | ${p.deployment} | ${p.criteria.done}/${p.criteria.total} | ${p.branch ? `\`${p.branch}\`` : "—"} |`,
			),
			"",
		);
	}
	return lines.join("\n");
}

/** Tabel pekerjaan aktif (In Progress, Review, Blocked) untuk blok penanda di PROGRESS.md. */
export function renderActive(pkgs: Package[]): string {
	const active = activePackages(pkgs);
	if (active.length === 0) return "Tidak ada paket aktif (In Progress, Review, atau Blocked).";
	const rows = active.map((p) => {
		const commits = p.commits.map((c) => `\`${c}\``).join(", ") || "—";
		const branch = p.branch ? `\`${p.branch}\`` : "—";
		const decisions = openDecisions(p.body).join(", ") || "—";
		return `| [${p.id}](docs/roadmap/${p.file}) ${p.title} | ${p.status} | ${branch} | ${commits} | ${p.criteria.done}/${p.criteria.total} | ${decisions} |`;
	});
	return ["| Paket | Status | Branch | Commit | Kriteria | Keputusan terbuka |", "|---|---|---|---|---|---|", ...rows].join("\n");
}

/** Mengganti isi di antara penanda. Melempar error bila penanda tidak ada. */
export function replaceActive(progress: string, table: string): string {
	const start = progress.indexOf(START);
	const end = progress.indexOf(END);
	if (start < 0 || end < start) throw new Error(`penanda ${START} / ${END} tidak ditemukan di PROGRESS.md`);
	return `${progress.slice(0, start + START.length)}\n${table}\n${progress.slice(end)}`;
}

/** Tautan relatif yang targetnya tidak ada. Tautan http, mailto, dan #anchor dilewati. */
export function brokenLinks(text: string, baseDir: string): string[] {
	const broken: string[] = [];
	for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
		const target = match[1];
		if (/^(https?:|mailto:|#)/.test(target)) continue;
		const path = target.split("#")[0];
		if (!existsSync(join(baseDir, path))) broken.push(target);
	}
	return broken;
}

function markdownIn(dir: string): string[] {
	return readdirSync(dir)
		.filter((name) => name.endsWith(".md"))
		.map((name) => join(dir, name));
}

function readOrNull(file: string): string | null {
	return existsSync(file) ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : null;
}

function runSync(pkgs: Package[]): number {
	const problems = validatePackages(pkgs);
	if (problems.length > 0) {
		console.error(problems.map((p) => `- ${p}`).join("\n"));
		console.error("\nSync dibatalkan: perbaiki berkas paket dulu.");
		return 1;
	}
	const progress = readOrNull(PROGRESS_FILE);
	if (progress === null) {
		console.error(`${PROGRESS_FILE} tidak ditemukan.`);
		return 1;
	}
	writeFileSync(ROADMAP_FILE, renderRoadmap(pkgs));
	writeFileSync(PROGRESS_FILE, replaceActive(progress, renderActive(pkgs)));
	console.log(`ROADMAP.md dan tabel pekerjaan aktif di PROGRESS.md diperbarui (${activePackages(pkgs).length} paket aktif).`);
	return 0;
}

function runCheck(pkgs: Package[]): number {
	const problems = validatePackages(pkgs);
	const roadmap = readOrNull(ROADMAP_FILE);
	if (roadmap !== renderRoadmap(pkgs)) problems.push(`${ROADMAP_FILE} tidak sesuai berkas paket. Jalankan pnpm roadmap:sync.`);
	const progress = readOrNull(PROGRESS_FILE);
	if (progress === null) {
		problems.push(`${PROGRESS_FILE} tidak ditemukan`);
	} else {
		try {
			if (replaceActive(progress, renderActive(pkgs)) !== progress) {
				problems.push(`tabel pekerjaan aktif di ${PROGRESS_FILE} tidak sesuai. Jalankan pnpm roadmap:sync.`);
			}
		} catch (error) {
			problems.push((error as Error).message);
		}
	}
	const linked = [PROGRESS_FILE, ROADMAP_FILE, ...markdownIn(ROADMAP_DIR), ...markdownIn("docs/decisions")];
	for (const file of linked) {
		const text = readOrNull(file);
		if (text === null) continue;
		for (const target of brokenLinks(text, dirname(file))) problems.push(`${file}: tautan rusak ke ${target}`);
	}
	if (problems.length > 0) {
		console.error(problems.map((p) => `- ${p}`).join("\n"));
		return 1;
	}
	console.log(
		`OK: ${pkgs.length} paket valid, ROADMAP.md dan tabel aktif di PROGRESS.md sesuai, tidak ada tautan rusak (${linked.length} berkas dicek).`,
	);
	return 0;
}

function main(): number {
	const [command = "summary", arg] = process.argv.slice(2);
	const pkgs = loadPackages(ROADMAP_DIR);
	switch (command) {
		case "summary":
			printSummary(pkgs);
			return 0;
		case "show":
			return printShow(pkgs, arg);
		case "next":
			printNext(pkgs);
			return 0;
		case "sync":
			return runSync(pkgs);
		case "check":
			return runCheck(pkgs);
		default:
			console.error(`Perintah tidak dikenal: ${command}. Pilih: summary, show <id>, next, sync, check.`);
			return 1;
	}
}

try {
	process.exitCode = main();
} catch (error) {
	console.error((error as Error).message);
	process.exitCode = 1;
}
