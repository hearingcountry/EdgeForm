/**
 * Ringkasan awal sesi untuk agen: git, status PROGRESS.md dan roadmap. Tujuannya agar sesi baru tidak memindai seluruh repo.
 *
 *   pnpm session:start            ringkasan saja
 *   pnpm session:start --verify   ringkasan + pnpm verify
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { STATUSES, activePackages, loadPackages, nextPackages } from "./roadmap/parse";

function run(cmd: string): string {
	try {
		return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
	} catch (error) {
		return `(gagal: ${cmd}) ${(error as Error).message.split("\n")[0]}`;
	}
}

function section(title: string, body: string) {
	console.log(`\n=== ${title} ===\n${body || "(kosong)"}`);
}

section("Git", [`branch: ${run("git branch --show-current")}`, run("git status --short") || "working tree bersih"].join("\n"));
section("Commit terakhir", run("git log --oneline -10"));

if (existsSync("PROGRESS.md")) {
	const text = readFileSync("PROGRESS.md", "utf8");
	const match = text.match(/## Status saat ini[\s\S]*?(?=\n## |$)/);
	section("PROGRESS.md", (match?.[0] ?? text).trim());
} else {
	section("PROGRESS.md", "Tidak ada. Buat dari plan aktif sebelum mulai bekerja.");
}

try {
	const pkgs = loadPackages("docs/roadmap");
	const count = (status: string) => pkgs.filter((p) => p.status === status).length;
	const statusLine = STATUSES.filter((s) => count(s) > 0)
		.map((s) => `${s} ${count(s)}`)
		.join(" · ");
	const active = activePackages(pkgs).map((p) => `${p.id} (${p.status})`).join(", ") || "tidak ada";
	const next = nextPackages(pkgs).map((p) => p.id).join(", ") || "tidak ada";
	section("Roadmap", [`status: ${statusLine}`, `aktif: ${active}`, `siap dikerjakan: ${next}`, "detail: pnpm roadmap"].join("\n"));
} catch (error) {
	section("Roadmap", `gagal dibaca: ${(error as Error).message}`);
}

if (process.argv.includes("--verify")) {
	section("pnpm verify", "menjalankan...");
	execSync("pnpm verify", { stdio: "inherit" });
}
