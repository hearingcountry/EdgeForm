import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	activePackages,
	countChecklist,
	nextPackages,
	openDecisions,
	parseFrontMatter,
	type Package,
	toPackage,
	validatePackages,
} from "./parse";

/** Membuat teks berkas paket. Nilai default sudah valid; setiap tes menimpa bagian yang diuji. */
function fileText(overrides: Record<string, string> = {}, body = "## Kriteria selesai\n\n- [x] Uji\n"): string {
	const fields: Record<string, string> = {
		id: "P03",
		title: "Contoh",
		status: "Backlog",
		priority: "tinggi",
		phase: "1",
		wave: "2",
		depends_on: "[]",
		branch: "null",
		commits: "[]",
		deployment: '"—"',
		updated: "2026-12-25",
		...overrides,
	};
	const front = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n");
	return `---\n${front}\n---\n\n# Judul\n\n${body}`;
}

function pkg(id: string, overrides: Record<string, string> = {}, body?: string): Package {
	return toPackage(`${id}-contoh.md`, fileText({ id, ...overrides }, body));
}

describe("parseFrontMatter", () => {
	it("membaca daftar, null, string kutip, dan daftar kosong", () => {
		const { data, body } = parseFrontMatter(
			'---\nid: P01\ndepends_on: [P00, P02]\nbranch: null\ncommits: ["06e0011", "ba334b5"]\ndeployment: "—"\nkosong: []\n---\nisi',
		);
		assert.equal(data.id, "P01");
		assert.deepEqual(data.depends_on, ["P00", "P02"]);
		assert.equal(data.branch, null);
		assert.deepEqual(data.commits, ["06e0011", "ba334b5"]);
		assert.equal(data.deployment, "—");
		assert.deepEqual(data.kosong, []);
		assert.equal(body, "isi");
	});

	it("melempar error bila blok front matter tidak ada", () => {
		assert.throws(() => parseFrontMatter("# Tanpa front matter"), /front matter/);
	});
});

describe("countChecklist", () => {
	it("menghitung per bagian dan mengabaikan blok kode", () => {
		const body = [
			"## Implementasi",
			"- [x] satu",
			"- [ ] dua",
			"## Kriteria selesai",
			"- [x] tiga",
			"```",
			"- [ ] di dalam kode",
			"```",
		].join("\n");
		const { sections, criteria } = countChecklist(body);
		assert.deepEqual(sections.Implementasi, { done: 1, total: 2 });
		assert.deepEqual(criteria, { done: 1, total: 1 });
	});

	it("kriteria kosong bila bagian tidak ada", () => {
		assert.deepEqual(countChecklist("## Lain\n- [ ] x").criteria, { done: 0, total: 0 });
	});
});

describe("validatePackages", () => {
	it("paket yang benar tidak menghasilkan error", () => {
		const pkgs = [pkg("P00", { status: "Done", commits: '["abc1234"]' }), pkg("P01", { depends_on: "[P00]" })];
		assert.deepEqual(validatePackages(pkgs), []);
	});

	it("Done wajib kriteria tercentang dan commit", () => {
		const errors = validatePackages([pkg("P00", { status: "Done" }, "## Kriteria selesai\n- [ ] belum\n")]);
		assert.ok(errors.some((e) => e.includes("kriteria baru 0/1")), errors.join("\n"));
		assert.ok(errors.some((e) => e.includes("commits kosong")), errors.join("\n"));
	});

	it("Live wajib deploy_ref, dan Blocked wajib blocked_reason", () => {
		const errors = validatePackages([
			pkg("P00", { deployment: "Live" }),
			pkg("P01", { status: "Blocked" }),
		]);
		assert.ok(errors.some((e) => e.includes("deploy_ref kosong")));
		assert.ok(errors.some((e) => e.includes("blocked_reason kosong")));
	});

	it("menolak id duplikat, dependensi hilang, dan status tidak dikenal", () => {
		const errors = validatePackages([
			pkg("P00"),
			pkg("P00"),
			pkg("P01", { depends_on: "[P99]" }),
			pkg("P02", { status: "Selesai" }),
		]);
		assert.ok(errors.some((e) => e.includes("duplikat")));
		assert.ok(errors.some((e) => e.includes('"P99" tidak ada')));
		assert.ok(errors.some((e) => e.includes('status "Selesai" tidak dikenal')));
	});

	it("menolak nama berkas yang tidak sesuai id", () => {
		const wrong = toPackage("P05-lain.md", fileText({ id: "P03" }));
		assert.ok(validatePackages([wrong]).some((e) => e.includes("tidak sesuai id")));
	});
});

describe("nextPackages dan activePackages", () => {
	it("Backlog siap bila dependensinya Done atau Review", () => {
		const pkgs = [
			pkg("P00", { status: "Review" }),
			pkg("P01", { status: "Backlog", depends_on: "[P00]" }),
			pkg("P02", { status: "Backlog", depends_on: "[P01]" }),
		];
		assert.deepEqual(nextPackages(pkgs).map((p) => p.id), ["P01"]);
	});

	it("paket aktif hanya In Progress, Review, dan Blocked", () => {
		const pkgs = [pkg("P00", { status: "Review" }), pkg("P01", { status: "Backlog" }), pkg("P02", { status: "In Progress" })];
		assert.deepEqual(activePackages(pkgs).map((p) => p.id), ["P00", "P02"]);
	});
});

describe("openDecisions", () => {
	it("hanya mengambil D-xxx yang statusnya Terbuka", () => {
		const body = [
			"| ID | Keputusan | Status |",
			"|---|---|---|",
			"| D-001 | Migrasi progres | Terbuka |",
			"| D-002 | Tombol hapus | Disetujui |",
			"| D-005 | Data lokal | Terbuka. Implementasi saat ini menghapus. |",
		].join("\n");
		assert.deepEqual(openDecisions(body), ["D-001", "D-005"]);
	});
});
