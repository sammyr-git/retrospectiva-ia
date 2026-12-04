// Passo 3: monta o vídeo (index.html + compositions/*.html) a partir de dados/stats.json.
// Cada cena é um "card" vertical 1080x1920 no estilo retrospectiva, animado com GSAP e
// renderizado pelo HyperFrames. Cenas sem dados suficientes são puladas sozinhas.
//
// Uso: node scripts/gerar.mjs            (usa dados/stats.json)
//      node scripts/gerar.mjs --exemplo  (usa exemplo/stats.json, dados fictícios)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const EXEMPLO = process.argv.includes("--exemplo");
const statsFile = EXEMPLO ? path.join(ROOT, "exemplo", "stats.json") : path.join(ROOT, "dados", "stats.json");
if (!fs.existsSync(statsFile)) {
  console.error(`Não achei ${path.relative(ROOT, statsFile)}. Rode "npm run coletar" e "npm run analisar" antes (ou "npm run exemplo").`);
  process.exit(1);
}
const S = JSON.parse(fs.readFileSync(statsFile, "utf8"));
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
const ANO = S.ano;

const W = 1080, H = 1920;
const CX = 500; // centro do texto (deslocado por causa da barra lateral do TikTok/Reels)

// ---------- paleta ----------
const C = {
  ground: "#12131c", lilac: "#b9a6ff", yellow: "#f4e15a", mint: "#7fe3b0", coral: "#ff8c63",
  sky: "#8cc8ff", pink: "#ff7eb6", ink: "#ffffff", body: "#d4d5e3", dim: "#8b8da3", bar: "#34364a",
};
const ACCENTS = [C.lilac, C.yellow, C.mint, C.coral, C.sky, C.pink];
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// ---------- formatação pt-BR ----------
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const virg = (x, d) => x.toFixed(d).replace(".", ",").replace(/,0+$/, "");
const int = (n) => Math.round(n).toLocaleString("pt-BR");
function compacto(n) {
  if (n >= 1e9) { const v = n / 1e9; return `${virg(v, v >= 10 ? 0 : 1)} bi`; }
  if (n >= 1e6) return `${virg(n / 1e6, n >= 1e8 ? 0 : n >= 1e7 ? 0 : 1)} mi`;
  if (n >= 1e3) return `${virg(n / 1e3, n >= 1e4 ? 0 : 1)} mil`;
  return String(Math.round(n));
}
function extenso(n) {
  if (n >= 1e9) { const v = n / 1e9; return `${virg(v, v >= 10 ? 0 : 1)} ${v < 2 ? "bilhão" : "bilhões"}`; }
  if (n >= 1e6) { const v = n / 1e6; return `${virg(v, v >= 10 ? 0 : 1)} ${v < 2 ? "milhão" : "milhões"}`; }
  return compacto(n);
}
const dataCurta = (iso) => `${Number(iso.slice(8, 10))} ${MES[Number(iso.slice(5, 7)) - 1]}`;
const pct = (a, b) => Math.round((a / b) * 100);
// tamanho do texto grande: cabe na área segura do vertical
const caber = (txt, max) => Math.min(max, Math.floor(640 / ([...txt].length * 0.58)));

// ---------- helpers de HTML ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function words(id, text) {
  const out = [];
  let bold = false;
  for (const tok of text.split(/(\*\*)/)) {
    if (tok === "**") { bold = !bold; continue; }
    for (const w of tok.split(/(\s+)/)) {
      if (!w) continue;
      if (/^\s+$/.test(w)) { out.push(" "); continue; }
      out.push(`<span class="w ${id}-w${bold ? " b" : ""}">${esc(w)}</span>`);
    }
  }
  return out.join("");
}
const letters = (id, text) => [...text].map((ch) => ch === " " ? `<span class="lt">&nbsp;</span>` : `<span class="lt ${id}-l">${esc(ch)}</span>`).join("");
const maskLetters = (id, text) => [...text].map((ch) => ch === " " ? `<span class="mk">&nbsp;</span>` : `<span class="mk"><span class="lt ${id}-l">${esc(ch)}</span></span>`).join("");

// ---------- adesivos (SVG) ----------
function starPts(n, ro, ri) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = (Math.PI * i) / n - Math.PI / 2;
    p.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return p.join(" ");
}
function shape(s, color) {
  switch (s) {
    case "circle": return `<circle cx="50" cy="50" r="50" fill="${color}"/>`;
    case "ring": return `<circle cx="50" cy="50" r="40" fill="none" stroke="${color}" stroke-width="16"/>`;
    case "star8": return `<polygon points="${starPts(8, 50, 30)}" fill="${color}"/>`;
    case "star12": return `<polygon points="${starPts(12, 50, 40)}" fill="${color}"/>`;
    case "spark": return `<polygon points="${starPts(4, 50, 11)}" fill="${color}"/>`;
    case "pill": return `<rect x="0" y="30" width="100" height="40" rx="20" fill="${color}"/>`;
    case "squiggle": return `<path d="M6 50 Q 20 22 34 50 T 62 50 T 94 50" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"/>`;
    case "moon": return `<path d="M58 6 A44 44 0 1 0 94 64 A34 34 0 1 1 58 6 Z" fill="${color}"/>`;
    case "sun": return `<circle cx="50" cy="50" r="26" fill="${color}"/><polygon points="${starPts(12, 50, 34)}" fill="${color}" opacity="0.55"/>`;
    case "bubble": return `<path d="M10 14 H90 A8 8 0 0 1 98 22 V66 A8 8 0 0 1 90 74 H40 L22 92 V74 H10 A8 8 0 0 1 2 66 V22 A8 8 0 0 1 10 14 Z" fill="${color}"/><circle cx="30" cy="44" r="7" fill="#17121f"/><circle cx="50" cy="44" r="7" fill="#17121f"/><circle cx="70" cy="44" r="7" fill="#17121f"/>`;
  }
  return "";
}
function stickerSet(i, color) {
  const others = ACCENTS.filter((a) => a !== color);
  const a = others[i % others.length], b = others[(i + 2) % others.length];
  const sets = [
    [{ s: "star8", x: -60, y: 360, size: 210, color: a, spin: 50 }, { s: "circle", x: 935, y: 840, size: 150, color: b, spin: 0 }, { s: "spark", x: 900, y: 300, size: 90, color: "#ffffff", spin: 90 }],
    [{ s: "ring", x: 935, y: 400, size: 170, color: a, spin: 0 }, { s: "squiggle", x: -50, y: 860, size: 210, color: b, spin: -20 }, { s: "spark", x: 40, y: 300, size: 80, color: "#ffffff", spin: -90 }],
    [{ s: "star12", x: 915, y: 760, size: 200, color: a, spin: 45 }, { s: "pill", x: -80, y: 520, size: 210, color: b, spin: 25 }, { s: "circle", x: 950, y: 330, size: 70, color: "#ffffff", spin: 0 }],
  ];
  return sets[i % sets.length];
}
function stickersHTML(id, list) {
  return list.map((k, j) => `<div id="${id}-sw${j}" class="stk" style="left:${k.x}px;top:${k.y}px;width:${k.size}px;height:${k.size}px"><svg id="${id}-sk${j}" class="${id}-sk" viewBox="0 0 100 100" width="${k.size}" height="${k.size}">${shape(k.s, k.color)}</svg></div>`).join("");
}
function stickersJS(id, list, dur, at = 0.15) {
  let js = `    tl.fromTo(".${id}-sk", { scale: 0, rotation: -120 }, { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(1.8)", stagger: 0.08 }, ${at});\n`;
  list.forEach((k, j) => {
    if (k.spin) js += `    tl.fromTo("#${id}-sw${j}", { rotation: 0 }, { rotation: ${k.spin}, duration: ${dur}, ease: "none" }, 0);\n`;
  });
  return js;
}

// ---------- letreiro de fundo (texto vazado correndo) ----------
function marqueeHTML(id, word, color) {
  const txt = esc(Array(6).fill(word).join(" • ")) + " •";
  return `<div id="${id}-mq" class="mq" data-layout-ignore>${[250, 610, 970].map((y, r) => `<div id="${id}-mq${r}" class="mqr" style="top:${y}px;-webkit-text-stroke:3px ${hexA(color, 0.17)}">${txt}</div>`).join("")}</div>`;
}
function marqueeJS(id, dur) {
  return [0, 1, 2].map((r) => {
    const [a, b] = r % 2 ? [-900, -300] : [-200, -800];
    return `    tl.fromTo("#${id}-mq${r}", { x: ${a} }, { x: ${b}, duration: ${dur}, ease: "none" }, 0);`;
  }).join("\n") + `\n    tl.fromTo("#${id}-mq", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0.05);\n`;
}

const BASE_CSS = `
#root { position: absolute; inset: 0; font-family: "Inter", sans-serif; color: ${C.ink}; overflow: hidden; }
.layer { position: absolute; inset: 0; transform-origin: ${CX}px 660px; }
.stack { position: absolute; left: 130px; right: 210px; top: 288px; height: 760px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.label { font-weight: 700; font-size: 30px; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(236,236,250,0.75); margin-bottom: 26px; }
.hero { position: relative; font-weight: 900; letter-spacing: -0.045em; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sub { margin-top: 34px; font-weight: 400; font-size: 40px; line-height: 1.32; color: ${C.body}; max-width: 560px; }
.sub .b { font-weight: 700; color: ${C.ink}; }
.foot { margin-top: 26px; font-size: 28px; line-height: 1.35; color: ${C.dim}; max-width: 560px; }
.w, .lt { display: inline-block; }
.mk { display: inline-block; overflow: hidden; vertical-align: bottom; padding: 0 0.02em 0.1em; margin-bottom: -0.1em; }
.num { display: inline-block; text-align: right; }
.mq { position: absolute; inset: 0; }
.mqr { position: absolute; left: 0; white-space: nowrap; font-weight: 900; font-size: 220px; letter-spacing: -0.03em; color: transparent; line-height: 1; }
.stk { position: absolute; }
.stk svg { display: block; overflow: visible; }
.shock { position: absolute; left: 50%; top: 50%; width: 320px; height: 320px; margin: -160px 0 0 -160px; border-radius: 50%; border: 8px solid currentColor; opacity: 0; }
`;

// ---------- cenas a partir dos dados ----------
const total = S.totalTokens;
const ferrs = S.ferramentas;
const ferrTop = ferrs[0];
const somaCusto = ferrs.reduce((s, f) => s + f.custo, 0);
const pesoFerr = (f) => (somaCusto > 0 ? f.custo / somaCusto : f.tokens / total);
const mesTop = S.meses.indexOf(Math.max(...S.meses));
const livros = Math.round((S.totalSaida * 0.75) / 80000);
const scale = total >= 1e9 ? [1e9, " bi", 1] : total >= 1e6 ? [1e6, " mi", 0] : [1e3, " mil", 0];
const totalCurto = +(total / scale[0]).toFixed(scale[2]);
const numW = (txt) => `${(txt.replace(/\D/g, "").length * 0.86 + txt.replace(/\d/g, "").length * 0.32 + 0.1).toFixed(1)}ch`;
const countHero = (to, dec, unit = "", prefix = "", fmt) => {
  const finalTxt = fmt === "ptbr" ? to.toLocaleString("pt-BR") : to.toFixed(dec).replace(".", ",");
  return { count: { to, dec, width: numW(finalTxt), fmt }, unit, prefix, size: caber(prefix + finalTxt + unit, 200) };
};

const scenes = [];
scenes.push({ id: "intro", dur: 3.0, kind: "intro", color: C.lilac });

if (S.primeiroDia) {
  const p = S.primeiroDia;
  const hero = dataCurta(p.data);
  scenes.push({ id: "primeiro", dur: 3.2, kind: "drop", label: "O primeiro registro", hero, size: caber(hero, 200), color: C.yellow, marquee: MES_LONGO[Number(p.data.slice(5, 7)) - 1].toUpperCase(),
    sub: [p.modelo ? `**${p.ferramenta}** com **${p.modelo}**.` : `**${p.ferramenta}**.`, `${compacto(p.tokens)} tokens nesse dia.`] });
}

scenes.push({ id: "tokens", dur: 3.6, kind: "count", label: `Tokens em ${ANO}`, color: C.lilac, marquee: "TOKENS", pop: true,
  ...countHero(totalCurto, scale[2], scale[1]),
  sub: [`**${int(total)}** tokens`, `em ${ferrs.length} ${ferrs.length > 1 ? "ferramentas" : "ferramenta"}.`, ...(S.cachePct >= 10 ? [`**${S.cachePct}%** vieram do cache.`] : [])] });

{
  const sq = S.sequencia;
  const sub = sq.dias >= 3
    ? [`Recorde: **${sq.dias} dias seguidos**,`, `em ${MES_LONGO[Number(sq.inicio.slice(5, 7)) - 1]}.`]
    : [`De **${dataCurta(Object.keys(S.diario)[0])}** a **${dataCurta(Object.keys(S.diario).slice(-1)[0])}**.`];
  const c = countHero(S.diasAtivos, 0, S.diasAtivos === 1 ? " dia" : " dias");
  scenes.push({ id: "dias", dur: 4.3, kind: "count", label: `Dias com IA em ${ANO}`, color: C.mint, visual: "heatmap", noStickers: true, pop: true, ...c, size: Math.min(c.size, 150), sub });
}

if (ferrTop) {
  const p = Math.round(pesoFerr(ferrTop) * 100);
  scenes.push({ id: "ferramenta", dur: 3.8, kind: "slam", label: "Minha ferramenta", hero: ferrTop.nome, size: caber(ferrTop.nome, 130), color: C.coral, visual: ferrs.length > 1 ? "tools" : null, marquee: ferrTop.nome.toUpperCase(),
    sub: ferrs.length > 1 ? [`Liderou com **${p}%** do`, somaCusto > 0 ? "valor em preço de API." : "uso do ano."] : ["Foi a ferramenta", "do meu ano inteiro."] });
}

if (S.topModelos.length >= 2) scenes.push({ id: "modelos", dur: 4.6, kind: "top5", label: `Meus top ${S.topModelos.length} modelos`, color: C.lilac, noStickers: true, pop: true });

if (S.diasAtivos >= 2) {
  const hero = dataCurta(S.topDia.data);
  scenes.push({ id: "dia", dur: 3.7, kind: "drop", label: "O dia mais intenso", hero, size: caber(hero, 200), color: C.yellow, marquee: hero.toUpperCase(),
    sub: [`**${extenso(S.topDia.tokens)}** de tokens.`, ...(S.topDia.custo >= 1 ? [`**US$ ${int(S.topDia.custo)}** em preço de API.`] : [])] });
}

if (S.meses.filter((m) => m > 0).length >= 2) {
  const hero = MES_LONGO[mesTop];
  const diasMes = new Date(ANO, mesTop + 1, 0).getDate();
  scenes.push({ id: "mes", dur: 4.3, kind: "mask", label: "Meu mês", hero, size: Math.min(caber(hero, 150), 136), color: C.coral, visual: "months", noStickers: true,
    sub: [`**${pct(S.meses[mesTop], total)}%** dos tokens do ano`, `em ${diasMes} dias.`] });
}

if (livros >= 1) {
  const c = countHero(livros, 0, livros === 1 ? " livro" : " livros");
  scenes.push({ id: "livros", dur: 4.4, kind: "count", label: "A IA escreveu pra mim", color: C.mint, visual: "books", pop: true, ...c, size: Math.min(c.size, 136),
    sub: [`**${compacto(S.totalSaida)}** tokens de resposta`, `≈ **${extenso(S.totalSaida * 0.75)}** de palavras.`], foot: "1 livro ≈ 80 mil palavras" });
}

if (S.topProjeto && S.topProjeto.tokens > 0) {
  const hero = `${S.topProjeto.nome}/`;
  const share = S.topProjeto.tokens / total;
  scenes.push({ id: "projeto", dur: 3.6, kind: "mask", label: "Meu projeto", hero, size: caber(hero, 180), color: C.sky, marquee: hero.toUpperCase(),
    sub: [`**${compacto(S.topProjeto.tokens)}** tokens:`, share >= 0.5 ? "mais da **metade** de tudo." : `**${Math.round(share * 100)}%** de tudo.`] });
}

if (S.horario) {
  const h = S.horario;
  const noturno = h.periodo === "madrugada" || h.periodo === "noite";
  scenes.push({ id: "horario", dur: 4.1, kind: "drop", label: "Meu horário", hero: h.periodo, size: caber(h.periodo, 160), color: C.lilac, marquee: h.periodo.toUpperCase(),
    stickers: [{ s: noturno ? "moon" : "sun", x: 880, y: 300, size: 190, color: C.yellow, spin: noturno ? -15 : 30 }, { s: "spark", x: 50, y: 420, size: 80, color: "#ffffff", spin: 90 }, { s: "spark", x: 960, y: 760, size: 60, color: "#ffffff", spin: -90 }, { s: "spark", x: 30, y: 900, size: 100, color: C.sky, spin: 45 }],
    sub: [`**${h.pct}%** das sessões`, `começaram ${h.faixa}.`, ...(S.diaSemana ? [`**${S.diaSemana}**: meu dia.`] : [])] });
}

if (S.totalCusto >= 1) {
  const v = Math.round(S.totalCusto);
  scenes.push({ id: "valor", dur: 4.4, kind: "count", label: "Valor em preço de API", color: C.yellow, marquee: "US$", impact: true,
    ...countHero(v, 0, "", "US$ ", v >= 1000 ? "ptbr" : undefined),
    sub: ["Quanto custaria", "pagando por token."], foot: "Quem assina não paga isso." });
  scenes[scenes.length - 1].size = Math.min(scenes[scenes.length - 1].size, 140);
}

scenes.push({ id: "resumo", dur: 4.6, kind: "summary", label: `Meu ${ANO} com IA`, color: C.lilac, noStickers: true });
if (CFG.cta?.ativo !== false) scenes.push({ id: "cta", dur: 5.3, kind: "cta", label: CFG.cta?.titulo || "Quer um vídeo assim?", color: C.lilac });

const TOP5 = S.topModelos.map(([nome, t], i) => {
  const resto = S.topModelos.slice(1).reduce((s, x) => s + x[1], 0);
  return [nome, i === 0 && t > resto ? `${compacto(t)} · mais que todos os outros juntos` : `${compacto(t)} tokens`];
});
const SUMMARY = [
  ["Tokens", compacto(total), C.lilac],
  ["Dias com IA", String(S.diasAtivos), C.mint],
  ...(ferrTop ? [["Ferramenta", ferrTop.nome, C.coral]] : []),
  ...(S.topModelos[0] ? [["Modelo", S.topModelos[0][0], C.lilac]] : []),
  ["Mês", MES_LONGO[mesTop], C.coral],
  ...(S.sessoes ? [["Sessões", int(S.sessoes), C.yellow]] : []),
];

// transição em cada corte
const SEAM_CYCLE = ["zoom", "iris", "whip", "iris", "zoom", "whip", "iris", "blur", "whip", "zoom", "iris", "whip", "iris"];

// ---------- tempo: se houver música com batidas detectadas, cada corte cai numa batida ----------
const musica = CFG.musica || {};
const temMusica = musica.arquivo && fs.existsSync(path.join(ROOT, musica.arquivo));
const beatsFile = path.join(ROOT, "dados", "batidas.json");
const OFFSET = Number(musica.inicio || 0);
let vBeats = [];
if (temMusica && fs.existsSync(beatsFile)) {
  const b = JSON.parse(fs.readFileSync(beatsFile, "utf8"));
  vBeats = (b.beatTimes || []).map((x) => +(x - OFFSET).toFixed(3)).filter((x) => x > 0.05);
}
const beatAtOrAfter = (x) => vBeats.find((b) => b >= x - 0.15) ?? x;
let t = 0;
for (const s of scenes) {
  s.start = +t.toFixed(3);
  t = beatAtOrAfter(t + s.dur);
  s.dur = +(t - s.start).toFixed(3);
}
const TOTAL = +t.toFixed(3);
scenes.forEach((s, i) => { s.tin = i ? SEAM_CYCLE[(i - 1) % SEAM_CYCLE.length] : null; s.tout = i < scenes.length - 1 ? SEAM_CYCLE[i % SEAM_CYCLE.length] : null; });

// ---------- entradas e saídas ----------
function enterJS(s) {
  const id = s.id;
  if (s.tin === "zoom") return `    tl.fromTo("#${id}-in", { scale: 0.84, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "expo.out" }, 0);\n`;
  if (s.tin === "whip") return `    tl.fromTo("#${id}-in", { y: 240, opacity: 0, filter: "blur(14px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }, 0);\n`;
  return "";
}
function exitJS(s) {
  const id = s.id, D = s.dur;
  switch (s.tout) {
    case "zoom": return `    tl.fromTo("#${id}-out", { scale: 1, opacity: 1, filter: "blur(0px)" }, { scale: 1.45, opacity: 0, filter: "blur(8px)", duration: 0.26, ease: "power3.in" }, ${(D - 0.27).toFixed(3)});\n`;
    case "whip": return `    tl.fromTo("#${id}-out", { y: 0, opacity: 1, filter: "blur(0px)" }, { y: -260, opacity: 0, filter: "blur(14px)", duration: 0.24, ease: "power3.in" }, ${(D - 0.25).toFixed(3)});\n`;
    case "blur": return `    tl.fromTo("#${id}-out", { opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(10px)", duration: 0.2, ease: "power2.in" }, ${(D - 0.22).toFixed(3)});\n`;
    case "iris": return `    tl.fromTo("#${id}-out", { opacity: 1 }, { opacity: 0, duration: 0.1, ease: "none" }, ${(D - 0.12).toFixed(3)});\n`;
  }
  return "";
}
const shockJS = (sel, at) => `    tl.fromTo("${sel}", { scale: 0.25, opacity: 0.9 }, { scale: 2.6, opacity: 0, duration: 0.7, ease: "power2.out", immediateRender: false }, ${at});\n`;

// ---------- visuais ----------
function heatmap(id) {
  const STEP = 14, CELL = 12;
  const jan1 = Date.UTC(ANO, 0, 1), dow0 = new Date(jan1).getUTCDay();
  const nDias = Math.round((Date.UTC(ANO + 1, 0, 1) - jan1) / 86400000);
  const hoje = S.geradoEm || `${ANO}-12-31`;
  const sq = S.sequencia;
  const vals = Object.values(S.diario).sort((a, b) => a - b);
  const q = (p) => vals[Math.floor(p * (vals.length - 1))] || 0;
  const [q1, q2] = [q(0.33), q(0.66)];
  const cells = [];
  for (let d = 0; d < nDias; d++) {
    const dt = new Date(jan1 + d * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const col = Math.floor((d + dow0) / 7), row = dt.getUTCDay();
    const tok = S.diario[iso] || 0;
    let bg = "#262838";
    if (iso > hoje) bg = "#1a1b26";
    else if (tok > 0) {
      const naSeq = sq.dias >= 3 && iso >= sq.inicio && iso <= sq.fim;
      const a = tok <= q1 ? 0.45 : tok <= q2 ? 0.75 : 1;
      bg = naSeq ? hexA(C.yellow, a) : hexA(C.mint, a);
    }
    cells.push({ col, row, bg });
  }
  const ncol = cells[cells.length - 1].col + 1;
  const gw = ncol * STEP - (STEP - CELL);
  const colDe = (iso) => Math.floor((Math.round((Date.parse(iso) - jan1) / 86400000) + dow0) / 7);
  const monthCols = Array.from({ length: 12 }, (_, m) => Math.floor((Math.round((Date.UTC(ANO, m, 1) - jan1) / 86400000) + dow0) / 7));
  const meio = sq.dias >= 3 ? new Date((Date.parse(sq.inicio) + Date.parse(sq.fim)) / 2).toISOString().slice(0, 10) : null;
  const annLeft = meio ? Math.max(0, Math.min(gw - 200, colDe(meio) * STEP - 100)) : 0;
  const css = `#${id}-hm { position: relative; width: ${gw}px; height: ${7 * STEP - 2 + 44}px; margin-top: 74px; }
#${id}-hm .cell { position: absolute; width: ${CELL}px; height: ${CELL}px; border-radius: 3px; }
#${id}-hm .ml { position: absolute; top: ${7 * STEP + 8}px; font-size: 28px; font-weight: 700; color: ${C.dim}; }
#${id}-ann { position: absolute; top: -48px; left: ${annLeft}px; width: 200px; text-align: center; font-size: 28px; font-weight: 900; color: ${C.yellow}; white-space: nowrap; }`;
  const html = `<div id="${id}-hm">${cells.map((c) => `<div class="cell ${id}-cell" style="left:${c.col * STEP}px;top:${c.row * STEP}px;background:${c.bg}"></div>`).join("")}${monthCols.map((c, m) => m % 2 === 0 ? `<div class="ml" style="left:${c * STEP}px">${MES[m]}</div>` : "").join("")}${meio ? `<div id="${id}-ann">${sq.dias} seguidos</div>` : ""}</div>`;
  const js = `    tl.fromTo(".${id}-cell", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)", stagger: 0.0032 }, 0.45);
${meio ? `    tl.fromTo("#${id}-ann", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35, ease: "back.out(2.5)" }, 1.75);\n` : ""}`;
  return { css, html, js };
}
function toolsBar(id) {
  const BW = 560, CORES = [[C.coral, "#2a140b"], ["#4a4c63", "#e6e6f2"], ["#33354a", "#c9cadb"], ["#2b2d40", "#c9cadb"]];
  let x = 0;
  const segs = ferrs.map((f, i) => {
    const p = Math.round(pesoFerr(f) * 100);
    const w = i === ferrs.length - 1 ? BW - x : Math.round(pesoFerr(f) * BW);
    const nome = i === 0 && w >= 330 ? `${f.nome} · ${p}%` : w >= 90 ? `${p}%` : "";
    const [col, txt] = CORES[Math.min(i, CORES.length - 1)];
    const el = `<div class="${id}-seg" style="position:absolute;left:${x}px;top:0;width:${w}px;height:96px;background:${col};color:${txt};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:30px;white-space:nowrap;transform-origin:0 50%"><span class="${id}-segt">${esc(nome)}</span></div>`;
    x += w;
    return el;
  }).join("");
  const outros = ferrs.slice(1).map((f) => `${f.nome} ${Math.round(pesoFerr(f) * 100)}%`).join(" · ");
  const css = `#${id}-chart { position: relative; width: ${BW}px; height: 156px; margin-top: 48px; }
#${id}-bar { position: relative; width: ${BW}px; height: 96px; border-radius: 20px; overflow: hidden; }
#${id}-ag { position: absolute; left: 0; right: 0; top: 116px; text-align: center; font-size: 28px; font-weight: 700; color: ${C.dim}; white-space: nowrap; }`;
  const html = `<div id="${id}-chart"><div id="${id}-bar" data-layout-allow-overflow>${segs}</div><div id="${id}-ag">${esc(outros)}</div></div>`;
  const js = `    tl.fromTo(".${id}-seg", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "expo.out", stagger: 0.16 }, 0.8);
    tl.fromTo(".${id}-segt", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)", stagger: 0.12 }, 1.15);
    tl.fromTo("#${id}-ag", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, 1.5);\n`;
  return { css, html, js };
}
function monthsChart(id) {
  const MAXH = 250, BWD = 36, GAP = 11.5;
  const max = S.meses[mesTop];
  const cw = Math.round(12 * BWD + 11 * GAP);
  const bars = S.meses.map((v, i) => {
    const h = v === 0 ? 4 : Math.max(8, Math.round((v / max) * MAXH));
    const hi = i === mesTop;
    return `<div style="position:absolute;left:${(i * (BWD + GAP)).toFixed(1)}px;bottom:52px;width:${BWD}px;height:${h}px;"><div class="${id}-b" style="position:absolute;inset:0;border-radius:10px 10px 3px 3px;background:${hi ? C.coral : v === 0 ? "#262838" : C.bar};transform-origin:50% 100%;"></div></div>
<div style="position:absolute;left:${(i * (BWD + GAP) - 6).toFixed(1)}px;bottom:0;width:${BWD + 12}px;text-align:center;font-size:28px;font-weight:700;color:${hi ? C.coral : C.dim};">${MES[i][0].toUpperCase()}</div>`;
  }).join("");
  // meses vazios no começo do ano: rótulo "sem registro" (nada é inventado)
  let vazios = 0;
  while (vazios < 12 && S.meses[vazios] === 0) vazios++;
  const temVazio = vazios >= 3;
  const annX = mesTop * (BWD + GAP) + BWD / 2;
  const css = `#${id}-chart { position: relative; width: ${cw}px; height: ${MAXH + 52 + 56}px; margin-top: 44px; }
#${id}-ann { position: absolute; left: ${Math.max(-40, Math.min(cw - 260, annX - 150))}px; width: 300px; bottom: ${MAXH + 52 + 12}px; text-align: center; font-size: 32px; font-weight: 900; color: ${C.coral}; white-space: nowrap; }
#${id}-none { position: absolute; left: 0; width: ${vazios * (BWD + GAP) - GAP}px; bottom: 70px; text-align: center; font-size: 28px; font-weight: 700; color: ${C.dim}; white-space: nowrap; }`;
  const html = `<div id="${id}-chart">${bars}${temVazio ? `<div id="${id}-none">sem registro</div>` : ""}<div id="${id}-ann">${compacto(max)}</div></div>`;
  const js = `    tl.fromTo(".${id}-b", { scaleY: 0 }, { scaleY: 1, duration: 0.6, stagger: 0.05, ease: "back.out(1.6)" }, 0.75);
${temVazio ? `    tl.fromTo("#${id}-none", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 1.0);\n` : ""}    tl.fromTo("#${id}-ann", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2.6)" }, 1.45);\n`;
  return { css, html, js };
}
function books(id) {
  const hs = [120, 96, 134, 110, 88, 126, 102, 140, 92, 118, 106, 130];
  const ws = [34, 28, 40, 30, 36, 26, 38, 32, 30, 40, 28, 36];
  const cols = [C.mint, C.lilac, C.yellow, C.coral, C.sky, C.pink];
  let x = 0;
  const spines = hs.map((h, i) => {
    const el = `<div class="${id}-bk" style="position:absolute;left:${x}px;bottom:8px;width:${ws[i]}px;height:${h}px;border-radius:5px 5px 2px 2px;background:${cols[i % cols.length]};box-shadow:inset -6px 0 0 rgba(0,0,0,0.18), inset 0 14px 0 rgba(255,255,255,0.18)"></div>`;
    x += ws[i] + 4;
    return el;
  }).join("");
  const bw = x - 4;
  const css = `#${id}-shelf { position: relative; width: ${bw + 40}px; height: 156px; margin-top: 40px; }
#${id}-books { position: absolute; left: 20px; bottom: 0; width: ${bw}px; height: 156px; }
#${id}-plank { position: absolute; left: 0; right: 0; bottom: 0; height: 8px; border-radius: 4px; background: #3a3c50; }`;
  const html = `<div id="${id}-shelf"><div id="${id}-books" data-layout-allow-overflow>${spines}</div><div id="${id}-plank"></div></div>`;
  const js = `    tl.fromTo("#${id}-plank", { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "expo.out" }, 0.85);
    tl.fromTo(".${id}-bk", { y: -420, rotation: -8, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 0.55, ease: "back.out(1.4)", stagger: 0.055 }, 0.95);\n`;
  return { css, html, js };
}

// ---------- cena genérica (número, data, palavra) ----------
function sceneHTML(s, idx) {
  const id = s.id;
  let heroHTML = "", heroJS = "", landAt = 0.6;
  const heroCss = `#${id}-hero { font-size: ${s.size || 120}px; color: ${s.color}; }`;
  const shock = `<div id="${id}-shock" class="shock" style="color:${s.color}" data-layout-ignore></div>`;

  if (s.kind === "drop") {
    heroHTML = `<div id="${id}-hero" class="hero">${shock}${letters(id, s.hero)}</div>`;
    const n = [...s.hero].filter((c) => c !== " ").length;
    heroJS = `    tl.fromTo(".${id}-l", { y: -160, opacity: 0, rotation: (i) => ((i * 37) % 25) - 12 }, { y: 0, opacity: 1, rotation: 0, duration: 0.55, ease: "back.out(2.2)", stagger: 0.045 }, 0.18);\n`;
    landAt = 0.18 + 0.045 * (n - 1) + 0.3;
    heroJS += shockJS(`#${id}-shock`, landAt.toFixed(2));
  } else if (s.kind === "slam") {
    heroHTML = `<div id="${id}-hero" class="hero">${shock}<span id="${id}-heroin" style="display:inline-block">${esc(s.hero)}</span></div>`;
    heroJS = `    tl.fromTo("#${id}-heroin", { scale: 2.6, opacity: 0, filter: "blur(18px)" }, { scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.42, ease: "expo.out" }, 0.18);\n` + shockJS(`#${id}-shock`, 0.3);
  } else if (s.kind === "mask") {
    heroHTML = `<div id="${id}-hero" class="hero">${shock}${maskLetters(id, s.hero)}</div>`;
    heroJS = `    tl.fromTo(".${id}-l", { yPercent: 115 }, { yPercent: 0, duration: 0.5, ease: "expo.out", stagger: 0.04 }, 0.18);\n`;
    landAt = 0.18 + 0.04 * [...s.hero].length + 0.2;
    heroJS += shockJS(`#${id}-shock`, landAt.toFixed(2));
  } else if (s.kind === "count") {
    const c = s.count;
    const finalTxt = c.fmt === "ptbr" ? c.to.toLocaleString("pt-BR") : c.to.toFixed(c.dec).replace(".", ",");
    heroHTML = `<div id="${id}-hero" class="hero">${shock}<span id="${id}-heroin" style="display:inline-block">${s.prefix ? esc(s.prefix) : ""}<span id="${id}-num" class="num" style="width:${c.width}">${finalTxt}</span>${s.unit ? esc(s.unit) : ""}</span></div>`;
    const fmt = c.fmt === "ptbr" ? `Math.round(o.v).toLocaleString("pt-BR")` : c.dec ? `o.v.toFixed(${c.dec}).replace(".", ",")` : `String(Math.round(o.v))`;
    heroJS = `    const o = { v: 0 };
    const numEl = document.querySelector("#${id}-num");
    tl.fromTo("#${id}-heroin", { opacity: 0, scale: 0.6, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.3, ease: "back.out(2)" }, 0.18);
    tl.fromTo(o, { v: 0 }, { v: ${c.to}, duration: 1.3, ease: "power3.out", onUpdate: () => { numEl.textContent = ${fmt}; } }, 0.2);
    tl.fromTo("#${id}-hero", { scale: 1.16 }, { scale: 1, duration: 0.45, ease: "back.out(3)", immediateRender: false }, 1.5);
${shockJS(`#${id}-shock`, 1.5)}`;
  }

  let vis = { css: "", html: "", js: "" };
  if (s.visual === "heatmap") vis = heatmap(id);
  if (s.visual === "tools") vis = toolsBar(id);
  if (s.visual === "months") vis = monthsChart(id);
  if (s.visual === "books") vis = books(id);

  const subHTML = s.sub ? `<div id="${id}-sub" class="sub">${s.sub.map((l) => words(id, l)).join("<br>")}</div>` : "";
  const footHTML = s.foot ? `<div id="${id}-foot" class="foot">${esc(s.foot)}</div>` : "";
  const subAt = s.kind === "count" ? (s.visual === "heatmap" ? 1.25 : 0.75) : 0.62;
  const footAt = s.visual === "books" ? 1.75 : subAt + 0.9;
  const stickers = s.noStickers ? [] : (s.stickers || stickerSet(idx, s.color));
  const body = s.visual === "heatmap" ? `${heroHTML}${vis.html}${subHTML}${footHTML}` : `${heroHTML}${subHTML}${vis.html}${footHTML}`;

  return `<template>
  <style>
${BASE_CSS}
${heroCss}
${vis.css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-out" class="layer"><div id="${id}-in" class="layer">
      ${s.marquee ? marqueeHTML(id, s.marquee, s.color) : ""}
      <div id="${id}-stk" data-layout-ignore>${stickersHTML(id, stickers)}</div>
      <div id="${id}-stack" class="stack">
        <div id="${id}-label" class="label">${esc(s.label)}</div>
        ${body}
      </div>
    </div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${enterJS(s)}${s.marquee ? marqueeJS(id, s.dur) : ""}${stickers.length ? stickersJS(id, stickers, s.dur) : ""}    tl.fromTo("#${id}-label", { opacity: 0, clipPath: "inset(0% 50% 0% 50%)" }, { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, 0.06);
${heroJS}${s.sub ? `    tl.fromTo(".${id}-w", { opacity: 0, y: 28, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.32, stagger: 0.05, ease: "power3.out" }, ${subAt});\n` : ""}${s.foot ? `    tl.fromTo("#${id}-foot", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, ${footAt.toFixed(2)});\n` : ""}${vis.js}${exitJS(s)}    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------- abertura ----------
function introHTML(s) {
  const id = s.id;
  const stickers = [
    { s: "star8", x: -40, y: 330, size: 210, color: C.yellow, spin: 60 },
    { s: "circle", x: 930, y: 380, size: 130, color: C.coral, spin: 0 },
    { s: "ring", x: 900, y: 880, size: 180, color: C.mint, spin: 0 },
    { s: "spark", x: 60, y: 900, size: 100, color: "#ffffff", spin: -90 },
  ];
  return `<template>
  <style>
${BASE_CSS}
#intro-title { font-weight: 900; font-size: 98px; line-height: 1.0; letter-spacing: -0.045em; color: ${C.lilac}; }
#intro-year { margin-top: 30px; font-weight: 900; font-size: 220px; line-height: 1; letter-spacing: -0.05em;
  background: linear-gradient(90deg, #ff6b8b 0%, #ffb347 18%, #f4e15a 34%, #7fe3b0 50%, #5fb8ff 66%, #9b7bff 82%, #ff6b8b 100%);
  background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; }
#intro-by { margin-top: 30px; font-size: 34px; font-weight: 700; color: ${C.body}; letter-spacing: 0.02em; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-out" class="layer"><div id="${id}-in" class="layer">
      ${marqueeHTML(id, String(ANO), C.lilac)}
      <div id="${id}-stk" data-layout-ignore>${stickersHTML(id, stickers)}</div>
      <div id="intro-stack" class="stack">
        <div id="intro-label" class="label">Meu ano com IA</div>
        <div id="intro-title">Retrospectiva<br>de IA</div>
        <div id="intro-year">${ANO}</div>
        <div id="intro-by">janeiro a dezembro</div>
      </div>
    </div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    // o quadro 0 já mostra o título (serve de capa)
${marqueeJS(id, s.dur)}${stickersJS(id, stickers, s.dur, 0.12)}    tl.fromTo("#intro-year", { backgroundPosition: "0% 50%" }, { backgroundPosition: "100% 50%", duration: ${s.dur}, ease: "none" }, 0);
    tl.fromTo("#intro-year", { scale: 1 }, { scale: 1.06, duration: 0.16, ease: "power2.out", yoyo: true, repeat: 1 }, 0.4);
${exitJS(s)}    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------- top 5 modelos (revelado do último para o primeiro) ----------
function top5HTML(s) {
  const id = s.id;
  const rows = TOP5.map(([name, val], i) => `<div class="t5row ${id}-row${i === 0 ? " first" : ""}"><div class="t5n">${i + 1}</div><div class="t5t"><div class="t5name"${i === 0 ? ` id="${id}-first"` : ""}>${esc(name)}</div><div class="t5v">${esc(val)}</div></div></div>`).join("");
  const stickers = [{ s: "star8", x: 840, y: 360, size: 150, color: C.yellow, spin: 60 }, { s: "spark", x: 60, y: 980, size: 90, color: "#ffffff", spin: -90 }];
  const firstSize = Math.min(64, Math.floor(440 / ([...TOP5[0][0]].length * 0.55)));
  return `<template>
  <style>
${BASE_CSS}
#${id}-list { width: 560px; margin-top: 10px; text-align: left; }
.t5row { display: flex; align-items: center; gap: 26px; padding: 12px 0; }
.t5n { width: 64px; flex: none; text-align: center; font-weight: 900; font-size: 64px; line-height: 1; color: #5a5c74; font-variant-numeric: tabular-nums; }
.t5name { font-weight: 700; font-size: 40px; line-height: 1.1; color: ${C.ink}; white-space: nowrap; }
.t5v { margin-top: 4px; font-size: 28px; color: ${C.dim}; white-space: nowrap; }
.t5row.first .t5n { font-size: 96px; color: ${C.lilac}; }
.t5row.first .t5name { font-size: ${firstSize}px; font-weight: 900; color: ${C.lilac}; letter-spacing: -0.03em; transform-origin: 0 50%; }
.t5row.first .t5v { color: ${C.body}; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-out" class="layer"><div id="${id}-in" class="layer">
      <div id="${id}-stk" data-layout-ignore>${stickersHTML(id, stickers)}</div>
      <div id="${id}-stack" class="stack">
        <div id="${id}-label" class="label">${esc(s.label)}</div>
        <div id="${id}-list">${rows}</div>
      </div>
    </div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${enterJS(s)}    tl.fromTo("#${id}-label", { opacity: 0, clipPath: "inset(0% 50% 0% 50%)" }, { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, 0.06);
    tl.fromTo(".${id}-row", { x: 120, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "expo.out", stagger: { each: 0.17, from: "end" } }, 0.3);
    tl.fromTo("#${id}-first", { scale: 1.35 }, { scale: 1, duration: 0.5, ease: "back.out(3)", immediateRender: false }, 1.0);
${stickersJS(id, stickers, s.dur, 1.0)}${exitJS(s)}    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------- resumo ----------
function summaryHTML(s) {
  const id = s.id;
  const rows = SUMMARY.map(([l, v, c]) => `<div class="srow ${id}-row"><span class="sl">${esc(l)}</span><span class="sv" style="color:${c};font-size:${Math.min(48, Math.floor(330 / ([...v].length * 0.58)))}px">${esc(v)}</span></div>`).join("");
  const stickers = [{ s: "star12", x: 880, y: 300, size: 170, color: C.yellow, spin: 45 }, { s: "squiggle", x: -40, y: 1000, size: 200, color: C.mint, spin: 0 }];
  return `<template>
  <style>
${BASE_CSS}
#${id}-list { width: 560px; margin-top: 8px; }
.srow { display: flex; justify-content: space-between; align-items: baseline; padding: 16px 0; border-bottom: 2px solid #2a2c3d; }
.sl { font-size: 30px; font-weight: 700; color: ${C.dim}; }
.sv { font-weight: 900; letter-spacing: -0.03em; white-space: nowrap; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-out" class="layer"><div id="${id}-in" class="layer">
      <div id="${id}-stk" data-layout-ignore>${stickersHTML(id, stickers)}</div>
      <div id="${id}-stack" class="stack">
        <div id="${id}-label" class="label">${esc(s.label)}</div>
        <div id="${id}-list">${rows}</div>
      </div>
    </div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${enterJS(s)}    tl.fromTo("#${id}-label", { opacity: 0, clipPath: "inset(0% 50% 0% 50%)" }, { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, 0.06);
    tl.fromTo(".${id}-row", { x: -90, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "expo.out", stagger: 0.12 }, 0.35);
${stickersJS(id, stickers, s.dur, 0.2)}${exitJS(s)}    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------- chamada final (CTA) ----------
function ctaHTML(s) {
  const id = s.id;
  const cta = CFG.cta || {};
  const word = cta.palavra || "RETROSPECTIVA";
  const pillSize = Math.min(72, Math.floor(560 / ([...word].length * 0.62)));
  const linhas = cta.linhas || [];
  const stickers = [{ s: "star8", x: -50, y: 380, size: 200, color: C.yellow, spin: 50 }, { s: "circle", x: 935, y: 860, size: 140, color: C.mint, spin: 0 }, { s: "spark", x: 70, y: 960, size: 90, color: "#ffffff", spin: -90 }];
  return `<template>
  <style>
${BASE_CSS}
#${id}-pre { font-size: 56px; font-weight: 400; color: ${C.body}; }
#${id}-pillw { position: relative; margin-top: 26px; }
#${id}-pill { padding: 22px 34px; border-radius: 999px; background: ${C.lilac}; color: #17121f; font-weight: 900; font-size: ${pillSize}px; letter-spacing: -0.02em; line-height: 1; white-space: nowrap; }
#${id}-bub { position: absolute; right: -46px; top: -74px; }
#${id}-post { margin-top: 40px; font-size: 40px; line-height: 1.32; color: ${C.body}; }
#${id}-post .b { font-weight: 700; color: ${C.ink}; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-out" class="layer"><div id="${id}-in" class="layer">
      ${marqueeHTML(id, (cta.chamada || "COMENTA").toUpperCase(), C.lilac)}
      <div id="${id}-stk" data-layout-ignore>${stickersHTML(id, stickers)}</div>
      <div id="${id}-stack" class="stack">
        <div id="${id}-label" class="label">${esc(s.label)}</div>
        <div id="${id}-pre">${words(id, cta.chamada || "Comenta")}</div>
        <div id="${id}-pillw">
          <div id="${id}-shock" class="shock" style="color:${C.lilac}" data-layout-ignore></div>
          <div id="${id}-pill">${[...word].map((ch) => `<span class="lt ${id}-l">${esc(ch)}</span>`).join("")}</div>
          <div id="${id}-bub" data-layout-ignore><svg id="${id}-bubsvg" viewBox="0 0 100 100" width="120" height="120">${shape("bubble", "#ffffff")}</svg></div>
        </div>
        <div id="${id}-post">${linhas.map((l) => words(id + "p", l)).join("<br>")}</div>
      </div>
    </div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${enterJS(s)}${marqueeJS(id, s.dur)}${stickersJS(id, stickers, s.dur, 0.15)}    tl.fromTo("#${id}-label", { opacity: 0, clipPath: "inset(0% 50% 0% 50%)" }, { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, 0.06);
    tl.fromTo(".${id}-w", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.32, ease: "power3.out" }, 0.3);
    tl.fromTo("#${id}-pill", { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.55, ease: "back.out(2.2)" }, 0.55);
${shockJS(`#${id}-shock`, 0.7)}    tl.fromTo(".${id}-l", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.18, ease: "back.out(3)", stagger: 0.035 }, 0.7);
    tl.fromTo("#${id}-bubsvg", { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(2.5)" }, 1.25);
${linhas.length ? `    tl.fromTo(".${id}p-w", { opacity: 0, y: 28, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.32, stagger: 0.05, ease: "power3.out" }, 1.45);\n` : ""}    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
}

// ---------- fundo (arcos coloridos que pulsam a cada corte) ----------
const HUES = [0, 40, 95, 150, 200, 250, 300, 345, 30, 120, 180, 270, 330, 60];
function bgHTML() {
  const ring = `radial-gradient(circle closest-side, transparent 0 50%, #8a5cff 55%, #3fa2ff 62%, #3fe0a0 69%, #f2e64a 76%, #ff8a45 83%, #ff4f86 89%, transparent 95%)`;
  let js = "";
  scenes.forEach((s, i) => {
    if (i === 0) return;
    const a = HUES[(i - 1) % HUES.length], b = HUES[i % HUES.length];
    js += `    tl.fromTo(".bg-ring", { filter: "blur(36px) hue-rotate(${a}deg)" }, { filter: "blur(36px) hue-rotate(${b}deg)", duration: 0.6, ease: "power2.inOut", immediateRender: false }, ${(s.start - 0.25).toFixed(2)});\n`;
    js += `    tl.fromTo(".bg-kick", { scale: 1.14 }, { scale: 1, duration: 0.7, ease: "expo.out", immediateRender: false }, ${s.start.toFixed(3)});\n`;
  });
  return `<template>
  <style>
#root { position: absolute; inset: 0; background: ${C.ground}; overflow: hidden; }
#bg-glow { position: absolute; inset: 0; background: radial-gradient(120% 70% at 50% 45%, #1b1d2b 0%, ${C.ground} 70%); }
.bg-kick { position: absolute; width: 1180px; height: 1180px; left: -50px; }
.bg-ring { position: absolute; inset: 0; border-radius: 50%; background: ${ring}; filter: blur(36px) hue-rotate(0deg); opacity: 0.95; }
#bg-topk { top: -860px; transform-origin: 50% 50%; }
#bg-botk { top: 1360px; }
#bg-grain { position: absolute; inset: 0; opacity: 0.06; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
  </style>
  <div id="root" data-composition-id="bg" data-width="${W}" data-height="${H}" data-layout-allow-overflow>
    <div id="bg-glow"></div>
    <div id="bg-topk" class="bg-kick" data-layout-ignore><div id="bg-top" class="bg-ring"></div></div>
    <div id="bg-botk" class="bg-kick" data-layout-ignore><div id="bg-bot" class="bg-ring"></div></div>
    <div id="bg-grain" data-layout-ignore></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#bg-top", { x: -40 }, { x: 40, duration: ${TOTAL}, ease: "none" }, 0);
    tl.fromTo("#bg-bot", { x: 40 }, { x: -40, duration: ${TOTAL}, ease: "none" }, 0);
${js}    window.__timelines["bg"] = tl;
  </script>
</template>
`;
}

// ---------- fx: círculo colorido que cobre a tela e abre no card seguinte ----------
function fxHTML() {
  const iris = [];
  scenes.forEach((s, i) => { if (s.tin === "iris") iris.push({ id: `fx-i${String(i).padStart(2, "0")}`, at: s.start, color: s.color }); });
  const html = iris.map((k) => `<div id="${k.id}-w" class="clip" data-start="${(k.at - 0.36).toFixed(3)}" data-duration="0.84" data-track-index="0"><div id="${k.id}" class="iris" style="background:${k.color}"></div></div>`).join("\n    ");
  const js = iris.map((k) => `    tl.fromTo("#${k.id}", { scale: 0 }, { scale: 1, duration: 0.34, ease: "power3.in" }, ${(k.at - 0.34).toFixed(3)});
    tl.fromTo("#${k.id}", { "--hole": "-2%" }, { "--hole": "101%", duration: 0.44, ease: "power3.out" }, ${k.at.toFixed(3)});`).join("\n");
  return `<template>
  <style>
#root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.iris { --hole: -2%; position: absolute; width: 2600px; height: 2600px; left: ${CX - 1300}px; top: ${660 - 1300}px; border-radius: 50%;
  -webkit-mask-image: radial-gradient(circle closest-side, transparent var(--hole), #000 calc(var(--hole) + 0.6%));
  mask-image: radial-gradient(circle closest-side, transparent var(--hole), #000 calc(var(--hole) + 0.6%)); }
  </style>
  <div id="root" data-composition-id="fx" data-width="${W}" data-height="${H}" data-layout-allow-overflow>
    ${html}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${js}
    window.__timelines["fx"] = tl;
  </script>
</template>
`;
}

// ---------- som ----------
const audio = [];
if (temMusica) {
  audio.push(`<audio id="music" class="clip" src="${musica.arquivo}" data-start="0" data-duration="${TOTAL}" data-media-start="${OFFSET}" data-track-index="19" data-volume="${musica.volume ?? 0.62}" data-fade-in="0.08" data-fade-out="1.6"></audio>`);
}
const WH = {
  zoom: { src: "assets/sfx/whoosh-short.mp3", ms: 0, peak: 0.162, dur: 0.5, vol: 0.16, rate: 1 },
  whip: { src: "assets/sfx/whoosh-short.mp3", ms: 0, peak: 0.162 / 0.85, dur: 0.6, vol: 0.14, rate: 0.85 },
  iris: { src: "assets/sfx/whoosh-cinematic.mp3", ms: 2.0, peak: 0.503, dur: 1.3, vol: 0.14, rate: 1 },
};
const pop = (key, land) => audio.push(`<audio id="sfx-pop-${key}" class="clip" src="assets/sfx/pop.mp3" data-start="${(land - 0.12 + 0.033).toFixed(3)}" data-duration="0.6" data-track-index="21" data-volume="0.3"></audio>`);
scenes.forEach((s, i) => {
  const tk = WH[s.tin];
  if (tk) {
    const at = s.start - tk.peak + 0.033;
    audio.push(`<audio id="sfx-wh${String(i).padStart(2, "0")}" class="clip" src="${tk.src}" data-start="${at.toFixed(3)}" data-duration="${tk.dur}"${tk.ms ? ` data-media-start="${tk.ms}"` : ""}${tk.rate !== 1 ? ` data-playback-rate="${tk.rate}"` : ""} data-track-index="20" data-volume="${tk.vol}"></audio>`);
  }
  if (s.pop && s.kind === "count") pop(s.id, s.start + 1.5);
  if (s.kind === "top5") pop(s.id, s.start + 1.0);
  if (s.kind === "cta") pop(s.id, s.start + 0.7);
  if (s.impact) audio.push(`<audio id="sfx-impact" class="clip" src="assets/sfx/impact-bass-1.mp3" data-start="${(s.start + 1.5 - 0.073 + 0.033).toFixed(3)}" data-duration="2.0" data-track-index="23" data-volume="0.4"></audio>`);
});

// ---------- index.html ----------
const hosts = scenes.map((s, i) => `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.dur}" data-track-index="${i % 2 + 1}" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:2"></div>`).join("\n");
const index = `<!doctype html>
<html lang="pt-BR" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.ground}; }
      #root { width: 100%; height: 100%; position: relative; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
      <div id="bg" data-composition-id="bg" data-composition-src="compositions/bg.html" data-start="0" data-duration="${TOTAL}" data-track-index="0" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:1"></div>
${hosts}
      <div id="fx" data-composition-id="fx" data-composition-src="compositions/fx.html" data-start="0" data-duration="${TOTAL}" data-track-index="3" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:3"></div>
      ${audio.join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;

const compDir = path.join(ROOT, "compositions");
fs.mkdirSync(compDir, { recursive: true });
for (const f of fs.readdirSync(compDir)) if (f.endsWith(".html")) fs.unlinkSync(path.join(compDir, f));
fs.writeFileSync(path.join(ROOT, "index.html"), index);
fs.writeFileSync(path.join(compDir, "bg.html"), bgHTML());
fs.writeFileSync(path.join(compDir, "fx.html"), fxHTML());
scenes.forEach((s, i) => {
  const html = s.kind === "intro" ? introHTML(s) : s.kind === "top5" ? top5HTML(s) : s.kind === "summary" ? summaryHTML(s) : s.kind === "cta" ? ctaHTML(s) : sceneHTML(s, i);
  fs.writeFileSync(path.join(compDir, `${s.id}.html`), html);
});
console.log(`Vídeo montado${EXEMPLO ? " (dados de exemplo)" : ""}: ${scenes.length} cenas, ${TOTAL.toFixed(1)} s, ${temMusica ? (vBeats.length ? "música com cortes na batida" : "música (rode npm run batidas para cortar na batida)") : "sem música (veja assets/music/LEIA-ME.md)"}.
Cenas: ${scenes.map((s) => s.id).join(" → ")}
Próximo passo: npm run preview (ver e editar) ou npm run render (gerar o MP4).`);
