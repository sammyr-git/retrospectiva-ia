// Passo 2: transforma os relatórios do ccusage (dados/bruto/) nos números do vídeo (dados/stats.json).
//
// Uso: node scripts/analisar.mjs [ano]      (padrão: o ano de config.json, ou o ano atual)
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.resolve(import.meta.dirname, "..");
const BRUTO = path.join(ROOT, "dados", "bruto");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
const ANO = Number(process.argv[2] || config.ano || new Date().getFullYear());

const ler = (n, chave) => {
  const f = path.join(BRUTO, n);
  if (!fs.existsSync(f)) return [];
  return JSON.parse(fs.readFileSync(f, "utf8"))[chave] || [];
};
const doAno = (iso) => iso && iso.startsWith(String(ANO));

// ---------- nomes bonitos ----------
function nomeModelo(m) {
  if (!m || /placeholder|unknown|synthetic/i.test(m)) return null;
  let s = m.replace(/-\d{8}$/, "").replace(/^anthropic\//, "");
  let c = s.match(/^claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d+))?/i);
  if (c) return `${c[1][0].toUpperCase()}${c[1].slice(1)} ${c[2]}${c[3] ? "." + c[3] : ""}`;
  c = s.match(/^claude-(\d+)(?:-(\d+))?-(opus|sonnet|haiku)/i);
  if (c) return `${c[3][0].toUpperCase()}${c[3].slice(1)} ${c[1]}${c[2] ? "." + c[2] : ""}`;
  s = s.replace(/-(high|medium|low|minimal|xhigh)$/i, "");
  return s
    .split("-")
    .map((p, i) => (i === 0 && /^gpt$/i.test(p) ? "GPT" : /^o\d/.test(p) ? p : p[0].toUpperCase() + p.slice(1)))
    .join(" ")
    .replace(/^GPT (\d)/, "GPT-$1");
}

// ---------- linhas diárias das três ferramentas ----------
function linhas(rows, ferramenta) {
  return rows
    .filter((r) => doAno(r.date))
    .map((r) => {
      const modelos = {};
      if (r.modelBreakdowns) {
        for (const m of r.modelBreakdowns)
          modelos[m.modelName] = (modelos[m.modelName] || 0) + m.inputTokens + m.outputTokens + (m.cacheCreationTokens || 0) + (m.cacheReadTokens || 0);
      } else {
        for (const [k, m] of Object.entries(r.models || {})) modelos[k] = (modelos[k] || 0) + m.totalTokens;
      }
      return {
        ferramenta,
        data: r.date,
        custo: r.totalCost ?? r.costUSD ?? 0,
        tokens: r.totalTokens,
        saida: r.outputTokens,
        cache: r.cacheReadTokens || 0,
        modelos,
      };
    });
}
const rows = [
  ...linhas(ler("claude-daily.json", "daily"), "Claude Code"),
  ...linhas(ler("codex-daily.json", "daily"), "Codex"),
  ...linhas(ler("antigravity-daily.json", "daily"), "Antigravity"),
].filter((r) => r.tokens > 0);

if (!rows.length) {
  console.error(`Nenhum uso de IA encontrado em ${ANO}. Rode "npm run coletar" antes, ou troque o ano em config.json.`);
  process.exit(1);
}

const soma = (a, f) => a.reduce((s, x) => s + f(x), 0);
const porDia = {}, porFerr = {}, modelos = {};
for (const r of rows) {
  const d = (porDia[r.data] ||= { tokens: 0, custo: 0, ferr: {} });
  d.tokens += r.tokens; d.custo += r.custo; d.ferr[r.ferramenta] = (d.ferr[r.ferramenta] || 0) + r.tokens;
  const f = (porFerr[r.ferramenta] ||= { nome: r.ferramenta, tokens: 0, custo: 0, dias: new Set() });
  f.tokens += r.tokens; f.custo += r.custo; f.dias.add(r.data);
  for (const [m, t] of Object.entries(r.modelos)) {
    const n = nomeModelo(m);
    if (n) modelos[n] = (modelos[n] || 0) + t;
  }
}
const dias = Object.keys(porDia).sort();

// sequência mais longa de dias seguidos
const DIA = 86400000;
let melhor = { dias: 1, inicio: dias[0], fim: dias[0] }, atual = 1, ini = dias[0];
for (let i = 1; i < dias.length; i++) {
  if (Date.parse(dias[i]) - Date.parse(dias[i - 1]) === DIA) atual++;
  else { atual = 1; ini = dias[i]; }
  if (atual > melhor.dias) melhor = { dias: atual, inicio: ini, fim: dias[i] };
}

// primeiro registro do ano
const d0 = dias[0];
const r0 = rows.filter((r) => r.data === d0).sort((a, b) => b.tokens - a.tokens)[0];
const m0 = Object.entries(r0.modelos).sort((a, b) => b[1] - a[1]).map(([m]) => nomeModelo(m)).find(Boolean);

// dia mais intenso
const [topData, topDia] = Object.entries(porDia).sort((a, b) => b[1].tokens - a[1].tokens)[0];

// meses
const meses = Array(12).fill(0);
for (const [d, v] of Object.entries(porDia)) meses[Number(d.slice(5, 7)) - 1] += v.tokens;

// sessões: contagem, horário e projeto
const sClaude = ler("claude-session.json", "sessions");
const sCodex = ler("codex-session.json", "sessions");
const sAnti = ler("antigravity-session.json", "sessions");
const inicioSessao = (s) => {
  const m = (s.sessionFile || s.sessionId || "").match(/(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); // nome do arquivo do Codex já vem em hora local
  const t = s.firstActivity || s.lastActivity;
  return t ? new Date(t) : null;
};
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const sessoes = [...sClaude, ...sCodex, ...sAnti]
  .map((s) => ({ s, t: inicioSessao(s) }))
  .filter(({ t }) => t && doAno(isoLocal(t)));

const PERIODOS = [
  { nome: "madrugada", de: 0, ate: 6, faixa: "entre 0h e 6h" },
  { nome: "manhã", de: 6, ate: 12, faixa: "entre 6h e 12h" },
  { nome: "tarde", de: 12, ate: 18, faixa: "entre 12h e 18h" },
  { nome: "noite", de: 18, ate: 24, faixa: "entre 18h e 0h" },
];
let horario = null;
if (sessoes.length >= 5) {
  const cont = PERIODOS.map((p) => sessoes.filter(({ t }) => t.getHours() >= p.de && t.getHours() < p.ate).length);
  const i = cont.indexOf(Math.max(...cont));
  horario = { periodo: PERIODOS[i].nome, faixa: PERIODOS[i].faixa, pct: Math.round((cont[i] / sessoes.length) * 100) };
}
const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const porSemana = Array(7).fill(0);
for (const [d, v] of Object.entries(porDia)) porSemana[new Date(d + "T12:00:00").getDay()] += v.tokens;
const diaSemana = SEMANA[porSemana.indexOf(Math.max(...porSemana))];

// projeto com mais tokens (pastas do Claude Code e do Codex)
function nomePasta(p) {
  if (!p) return null;
  if (/[\\/]/.test(p)) return path.basename(p.replace(/[\\/]+$/, ""));
  // Claude Code guarda o caminho com "-" no lugar de "/" e ":": tenta reconstruir pelo disco
  const partes = p.split("-").filter(Boolean);
  let base = /^[A-Za-z]$/.test(partes[0]) && os.platform() === "win32" ? partes.shift() + ":\\" : "/";
  let atualP = base, pend = "";
  for (const parte of partes) {
    const tentativa = pend ? pend + "-" + parte : parte;
    if (fs.existsSync(path.join(atualP, tentativa))) { atualP = path.join(atualP, tentativa); pend = ""; }
    else pend = tentativa;
  }
  return pend || path.basename(atualP) || partes[partes.length - 1];
}
const projetos = {};
for (const s of [...sClaude, ...sCodex]) {
  const t = inicioSessao(s);
  if (!t || !doAno(isoLocal(t))) continue;
  const n = nomePasta(s.projectPath || s.directory);
  if (n && n !== "Antigravity") projetos[n] = (projetos[n] || 0) + (s.totalTokens || 0);
}
const topProj = Object.entries(projetos).sort((a, b) => b[1] - a[1])[0];

const totalTokens = soma(rows, (r) => r.tokens);
const stats = {
  ano: ANO,
  geradoEm: isoLocal(new Date()),
  totalTokens,
  totalSaida: soma(rows, (r) => r.saida),
  totalCusto: soma(rows, (r) => r.custo),
  cachePct: Math.round((soma(rows, (r) => r.cache) / totalTokens) * 100),
  diasAtivos: dias.length,
  sequencia: melhor,
  primeiroDia: { data: d0, ferramenta: r0.ferramenta, modelo: m0 || null, tokens: porDia[d0].tokens },
  topDia: { data: topData, tokens: topDia.tokens, custo: topDia.custo },
  ferramentas: Object.values(porFerr)
    .map((f) => ({ nome: f.nome, tokens: f.tokens, custo: f.custo, dias: f.dias.size }))
    .sort((a, b) => b.custo - a.custo || b.tokens - a.tokens),
  topModelos: Object.entries(modelos).sort((a, b) => b[1] - a[1]).slice(0, 5),
  meses,
  sessoes: sessoes.length,
  horario,
  diaSemana,
  topProjeto: topProj ? { nome: topProj[0], tokens: topProj[1] } : null,
  diario: Object.fromEntries(dias.map((d) => [d, porDia[d].tokens])),
};

fs.writeFileSync(path.join(ROOT, "dados", "stats.json"), JSON.stringify(stats, null, 1));
const fmt = (n) => n.toLocaleString("pt-BR");
console.log(`Retrospectiva ${ANO}
  tokens        ${fmt(totalTokens)}
  dias com IA   ${stats.diasAtivos} (recorde: ${melhor.dias} seguidos)
  ferramentas   ${stats.ferramentas.map((f) => f.nome).join(", ")}
  modelo nº 1   ${stats.topModelos[0]?.[0] ?? "-"}
  valor de API  US$ ${fmt(Math.round(stats.totalCusto))}
Salvo em dados/stats.json. Próximo passo: npm run gerar`);
