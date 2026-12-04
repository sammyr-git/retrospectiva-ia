// Passo 1: lê o uso de IA deste computador com o ccusage e salva em dados/bruto/.
// Nada sai da sua máquina: o ccusage roda com --offline e só lê os logs locais.
//
// Uso: node scripts/coletar.mjs
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "dados", "bruto");
fs.mkdirSync(OUT, { recursive: true });

// Usa o ccusage global se for a versão 20; senão roda pelo npx (sem instalar nada).
let CC = "npx --yes ccusage@20";
try {
  const v = execSync("ccusage --version", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  if (/\b20\./.test(v)) CC = "ccusage";
} catch {}
console.log(`Usando: ${CC}`);

const FERRAMENTAS = [
  ["claude", "Claude Code"],
  ["codex", "Codex"],
  ["antigravity", "Antigravity"],
];
const RELATORIOS = ["daily", "session"];

for (const [cmd, nome] of FERRAMENTAS) {
  for (const rel of RELATORIOS) {
    const arquivo = path.join(OUT, `${cmd}-${rel}.json`);
    try {
      const json = execSync(`${CC} ${cmd} ${rel} --json --offline`, {
        encoding: "utf8",
        maxBuffer: 1024 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
      JSON.parse(json); // valida
      fs.writeFileSync(arquivo, json);
      const n = (JSON.parse(json).daily || JSON.parse(json).sessions || []).length;
      console.log(`  ${nome.padEnd(12)} ${rel.padEnd(8)} ${n} registros`);
    } catch {
      fs.writeFileSync(arquivo, JSON.stringify(rel === "daily" ? { daily: [] } : { sessions: [] }));
      console.log(`  ${nome.padEnd(12)} ${rel.padEnd(8)} sem dados (ferramenta não usada neste PC?)`);
    }
  }
}
console.log(`\nDados brutos salvos em dados/bruto/. Próximo passo: npm run analisar`);
