/**
 * copy-frontend.mjs
 * Copia os arquivos do build do React para dentro do api-server/public/
 * Executado automaticamente pelo script build:hostinger
 */

import { cpSync, mkdirSync, rmSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const src = resolve(root, "artifacts/interhair-look/dist/public");
const dest = resolve(root, "artifacts/api-server/public");

if (!existsSync(src)) {
  console.error(`❌ Build do frontend não encontrado em: ${src}`);
  console.error("   Execute primeiro: pnpm --filter @workspace/interhair-look run build");
  process.exit(1);
}

if (existsSync(dest)) {
  rmSync(dest, { recursive: true, force: true });
}

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });

console.log(`✅ Frontend copiado para: ${dest}`);
