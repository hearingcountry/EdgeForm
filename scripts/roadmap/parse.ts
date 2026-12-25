/**
 * Parser dan validasi paket roadmap (docs/roadmap/P*.md). Tanpa dependensi baru:
 * front matter YAML sederhana (kunci: nilai, daftar [a, b], null) dan hitungan checklist.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const STATUSES = ["Backlog", "In Progress", "Blocked", "Review", "Done", "Paused", "Cancelled"];
export const DEPLOYMENTS = ["—", "Pending", "Live", "Failed", "Rolled back"];
export const PRIORITIES = ["tinggi", "sedang", "rendah"];
export const ACTIVE_STATUSES = ["In Progress", "Review", "Blocked"];
export const PHASE_NAMES: Record<number, string> = {
	1: "Fondasi dan Form Studio",
	2: "Form Pintar dan pengalaman pengguna",
	3: "Produksi dan integrasi",
};

export interface Count {
	done: number;
	total: number;
}

export interface Package {
	id: string;
	title: string;
	status: string;
	priority: string;
	phase: number;
	wave: number;
	dependsOn: string[];
	branch: string | null;
	commits: string[];
	deployment: string;
	deployRef: string | null;
	blockedReason: string | null;
	updated: string;
	/** Nama berkas, mis. P03-ai-credits.md. */
	file: string;
	/** Hitungan checklist per bagian "## ...". */
	sections: Record<string, Count>;
	/** Checklist di bagian "Kriteria selesai". Dipakai untuk progres dan syarat Done. */
	criteria: Count;
	body: string;
}

type Value = string | string[] | null;

function unquote(value: string): string {
	return /^(["']).*\1$/.test(value) ? value.slice(1, -1) : value;
}

export function parseValue(raw: string): Value {
	const value = raw.trim();
	if (value === "" || value === "null") return null;
	if (value.startsWith("[")) {
		const inner = value.slice(1, value.endsWith("]") ? -1 : undefined).trim();
		return inner === "" ? [] : inner.split(",").map((item) => unquote(item.trim()));
	}
	return unquote(value);
}

export function parseFrontMatter(text: string, file = "(tanpa nama)"): { data: Record<string, Value>; body: string } {
	const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!match) throw new Error(`${file}: front matter (blok ---) tidak ditemukan`);
	const data: Record<string, Value> = {};
	for (const line of match[1].split(/\r?\n/)) {
		if (line.trim() === "" || line.trim().startsWith("#")) continue;
		const colon = line.indexOf(":");
		if (colon < 1) throw new Error(`${file}: baris front matter tidak valid: "${line}"`);
		data[line.slice(0, colon).trim()] = parseValue(line.slice(colon + 1));
	}
	return { data, body: text.slice(match[0].length) };
}

/** Menghitung `- [ ]` dan `- [x]` per bagian "## ...", kecuali di dalam blok kode. */
export function countChecklist(body: string): { sections: Record<string, Count>; criteria: Count } {
	const sections: Record<string, Count> = {};
	let current = "(awal)";
	let inFence = false;
	for (const line of body.split(/\r?\n/)) {
		if (line.startsWith("```")) inFence = !inFence;
		if (inFence) continue;
		const heading = line.match(/^##\s+(.+?)\s*$/);
		if (heading) {
			current = heading[1];
			continue;
		}
		const box = line.match(/^\s*- \[( |x|X)\]/);
		if (!box) continue;
		const count = (sections[current] ??= { done: 0, total: 0 });
		count.total++;
		if (box[1] !== " ") count.done++;
	}
	return { sections, criteria: sections["Kriteria selesai"] ?? { done: 0, total: 0 } };
}

export function toPackage(file: string, text: string): Package {
	const { data, body } = parseFrontMatter(text, file);
	const { sections, criteria } = countChecklist(body);
	const str = (key: string): string => {
		const value = data[key];
		return typeof value === "string" ? value : "";
	};
	const list = (key: string): string[] => {
		const value = data[key];
		return Array.isArray(value) ? value : [];
	};
	const optional = (key: string): string | null => {
		const value = str(key);
		return value === "" ? null : value;
	};
	return {
		id: str("id"),
		title: str("title"),
		status: str("status"),
		priority: str("priority"),
		phase: Number(str("phase")),
		wave: Number(str("wave")),
		dependsOn: list("depends_on"),
		branch: optional("branch"),
		commits: list("commits"),
		deployment: str("deployment"),
		deployRef: optional("deploy_ref"),
		blockedReason: optional("blocked_reason"),
		updated: str("updated"),
		file,
		sections,
		criteria,
		body,
	};
}

export function loadPackages(dir: string): Package[] {
	return readdirSync(dir)
		.filter((name) => /^P\d{2}-.+\.md$/.test(name))
		.sort()
		.map((name) => toPackage(name, readFileSync(join(dir, name), "utf8")));
}

export function validatePackages(pkgs: Package[]): string[] {
	const errors: string[] = [];
	const seen = new Set<string>();
	const ids = new Set(pkgs.map((p) => p.id));
	for (const p of pkgs) {
		const err = (message: string) => errors.push(`${p.file}: ${message}`);
		if (!/^P\d{2}$/.test(p.id)) err(`id "${p.id}" harus berformat P00..P99`);
		else if (!p.file.startsWith(`${p.id}-`)) err(`nama berkas tidak sesuai id ${p.id}`);
		if (seen.has(p.id)) err(`id ${p.id} duplikat`);
		seen.add(p.id);
		if (!p.title) err("title kosong");
		if (!STATUSES.includes(p.status)) err(`status "${p.status}" tidak dikenal`);
		if (!DEPLOYMENTS.includes(p.deployment)) err(`deployment "${p.deployment}" tidak dikenal`);
		if (!PRIORITIES.includes(p.priority)) err(`priority "${p.priority}" tidak dikenal`);
		if (!(p.phase in PHASE_NAMES)) err(`phase harus 1–3, bukan "${p.phase}"`);
		if (!Number.isInteger(p.wave) || p.wave < 1 || p.wave > 3) err(`wave harus 1–3, bukan "${p.wave}"`);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(p.updated)) err(`updated harus YYYY-MM-DD, bukan "${p.updated}"`);
		for (const dep of p.dependsOn) {
			if (dep === p.id) err("depends_on memuat paket itu sendiri");
			else if (!ids.has(dep)) err(`depends_on "${dep}" tidak ada di roadmap`);
		}
		if (p.status === "Done") {
			if (p.criteria.total === 0) err("Done, tetapi tidak ada kriteria selesai");
			else if (p.criteria.done < p.criteria.total) {
				err(`Done, tetapi kriteria baru ${p.criteria.done}/${p.criteria.total}`);
			}
			if (p.commits.length === 0) err("Done, tetapi commits kosong");
		}
		if (p.deployment === "Live" && !p.deployRef) err("deployment Live, tetapi deploy_ref kosong");
		if (p.status === "Blocked" && !p.blockedReason) err("Blocked, tetapi blocked_reason kosong");
	}
	return errors;
}

/** Paket Backlog yang semua dependensinya sudah Done atau Review. */
export function nextPackages(pkgs: Package[]): Package[] {
	const status = new Map(pkgs.map((p) => [p.id, p.status]));
	return pkgs.filter(
		(p) => p.status === "Backlog" && p.dependsOn.every((dep) => ["Done", "Review"].includes(status.get(dep) ?? "")),
	);
}

export function activePackages(pkgs: Package[]): Package[] {
	return pkgs.filter((p) => ACTIVE_STATUSES.includes(p.status));
}

/** ID keputusan (D-xxx) di tabel "Keputusan yang masih dibutuhkan" yang statusnya masih Terbuka. */
export function openDecisions(body: string): string[] {
	const ids = new Set<string>();
	for (const line of body.split(/\r?\n/)) {
		const row = line.match(/^\|\s*(D-\d{3})\s*\|.*\|\s*([^|]*?)\s*\|\s*$/);
		if (row && row[2].includes("Terbuka")) ids.add(row[1]);
	}
	return [...ids];
}
