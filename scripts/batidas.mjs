// Opcional: detecta as batidas da música para cada corte do vídeo cair no tempo.
// Uso: node scripts/batidas.mjs   (lê config.json -> musica.arquivo, grava dados/batidas.json)
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
const arquivo = cfg.musica?.arquivo;
if (!arquivo || !fs.existsSync(path.join(ROOT, arquivo))) {
  console.error(`Música não encontrada (${arquivo}). Coloque o MP3 lá ou ajuste "musica.arquivo" em config.json.`);
  process.exit(1);
}
const json = execSync(`npx --yes hyperframes@0.10.10 beats "${arquivo}" --json`, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] });
const b = JSON.parse(json.slice(json.indexOf("{")));
fs.mkdirSync(path.join(ROOT, "dados"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "dados", "batidas.json"), JSON.stringify({ bpm: b.bpm, beatTimes: b.beatTimes }));
console.log(`${b.beatTimes.length} batidas, ${b.bpm} BPM. Salvo em dados/batidas.json. Rode npm run gerar de novo.`);
