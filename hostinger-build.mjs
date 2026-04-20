/**
 * hostinger-build.mjs
 * Script de build para a Hostinger — não depende do pnpm estar no PATH.
 * Build Command na Hostinger: node hostinger-build.mjs
 */

import { execSync } from "child_process";
import { cpSync, mkdirSync, rmSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = dirname(fileURLToPath(import.meta.url));

function run(cmd, opts = {}) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { stdio: "inherit", cwd: ROOT, ...opts });
}

// ── 1. Typecheck das libs compartilhadas ──────────────────────────────────
run(`node_modules/.bin/tsc --build`);

// ── 2. Build do api-server (Node.js / esbuild) ───────────────────────────
run(`node artifacts/api-server/build.mjs`);

// ── 3. Build do frontend React (Vite) ─────────────────────────────────────
// Vite fica no node_modules do pacote interhair-look (pnpm workspace)
const viteBin = existsSync(`${ROOT}/artifacts/interhair-look/node_modules/.bin/vite`)
  ? `${ROOT}/artifacts/interhair-look/node_modules/.bin/vite`
  : `${ROOT}/node_modules/.bin/vite`;

run(
  `${viteBin} build --config ${ROOT}/artifacts/interhair-look/vite.config.ts`,
  {
    env: {
      ...process.env,
      BASE_PATH: "/",
      PORT: "3000",
      NODE_ENV: "production",
    },
  }
);

// ── 4. Copiar frontend → api-server/public ────────────────────────────────
const src = resolve(ROOT, "artifacts/interhair-look/dist/public");
const dest = resolve(ROOT, "artifacts/api-server/public");

if (!existsSync(src)) {
  console.error("❌ Build do frontend não encontrado em:", src);
  process.exit(1);
}

if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });

console.log("\n✅ Build concluído! Pronto para servir em production.");
