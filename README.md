# Retrospectiva de IA 🎬

Gere um **vídeo vertical estilo retrospectiva** (aquele formato de "seu ano em cards") com o **seu uso de IA no ano**: quantos tokens você gastou, quantos dias usou, sua ferramenta e seu modelo favoritos, seu dia mais intenso, seu horário, quanto isso custaria em preço de API, e mais.

Tudo sai dos **logs que já estão no seu computador**. Nenhum dado é enviado para lugar nenhum.

![As 14 cenas do vídeo (dados fictícios de exemplo)](docs/cenas.png)

<sub>As cenas acima usam dados fictícios (`exemplo/stats.json`). O seu vídeo mostra os seus números.</sub>

---

## Sumário

- [O que aparece no vídeo](#o-que-aparece-no-vídeo)
- [Como funciona](#como-funciona)
- [Passo a passo](#passo-a-passo)
- [Música](#música)
- [Personalizar](#personalizar)
- [O ccusage por dentro](#o-ccusage-por-dentro)
- [Privacidade](#privacidade)
- [Problemas comuns](#problemas-comuns)
- [Créditos](#créditos)

---

## O que aparece no vídeo

Um vídeo de ~55 s em 1080×1920 (TikTok, Reels, Shorts), com 14 cards:

| # | Card | De onde vem |
|---|------|-------------|
| 1 | **Abertura**: "Retrospectiva de IA {ano}" | `config.json` |
| 2 | **O primeiro registro**: a data, a ferramenta e o modelo do primeiro uso do ano | primeiro dia com tokens |
| 3 | **Tokens no ano**, com contagem animada | soma de todas as ferramentas |
| 4 | **Dias com IA** + calendário do ano inteiro, com o recorde de dias seguidos em destaque | dias com uso |
| 5 | **Minha ferramenta**: Claude Code, Codex ou Antigravity, com barra de participação | custo por ferramenta |
| 6 | **Top 5 modelos**, revelado do 5º para o 1º | tokens por modelo |
| 7 | **O dia mais intenso** | dia com mais tokens |
| 8 | **Meu mês** + gráfico dos 12 meses | tokens por mês |
| 9 | **A IA escreveu pra mim N livros** | tokens de saída ≈ palavras ÷ 80 mil |
| 10 | **Meu projeto**: a pasta onde você mais usou IA | sessões do Claude Code / Codex |
| 11 | **Meu horário**: madrugada, manhã, tarde ou noite + dia da semana favorito | hora de início das sessões |
| 12 | **Valor em preço de API** | custo estimado pelo ccusage |
| 13 | **Resumo do ano** | tudo acima |
| 14 | **Chamada final** (CTA), editável | `config.json` |

Cards sem dados suficientes são pulados sozinhos. Meses sem nenhum registro aparecem como **"sem registro"**: nada é inventado.

**Animações:** letreiro vazado correndo atrás de cada número, adesivos geométricos que surgem girando, letras que caem com mola, números que contam e "batem" com onda de choque ao parar, arcos coloridos que pulsam a cada troca de card, e transições variadas (círculo colorido que cobre a tela, corte rápido para cima, zoom). Com música, **cada corte cai numa batida**.

---

## Como funciona

```
 seus logs locais            ccusage                 scripts deste repo               HyperFrames
┌──────────────────┐   ┌──────────────────┐   ┌───────────────────────────────┐   ┌──────────────┐
│ ~/.claude        │   │ claude daily     │   │ 1. coletar  → dados/bruto/    │   │              │
│ ~/.codex         │──▶│ codex  session   │──▶│ 2. analisar → dados/stats.json│──▶│ render → MP4 │
│ Antigravity      │   │ antigravity ...  │   │ 3. gerar    → HTML + GSAP     │   │              │
└──────────────────┘   └──────────────────┘   └───────────────────────────────┘   └──────────────┘
```

1. **[ccusage](https://github.com/ryoppippi/ccusage)** lê os arquivos de log que o Claude Code, o Codex e o Antigravity já gravam no seu disco e devolve relatórios em JSON (por dia e por sessão), com tokens, modelos e custo estimado.
2. **`scripts/analisar.mjs`** junta as três ferramentas e calcula os números da retrospectiva.
3. **`scripts/gerar.mjs`** escreve cada card como uma página HTML animada com [GSAP](https://gsap.com).
4. **[HyperFrames](https://hyperframes.heygen.com)** abre essas páginas num navegador, avança a animação quadro a quadro e grava o MP4 (com música e efeitos sonoros).

---

## Passo a passo

### Requisitos

- **Node.js 20 ou mais novo** ([nodejs.org](https://nodejs.org))
- Ter usado pelo menos uma destas no computador: **Claude Code**, **Codex** ou **Antigravity**

Não precisa instalar mais nada: o `ccusage` e o `hyperframes` rodam via `npx`. Na primeira vez, o HyperFrames baixa o navegador e o ffmpeg que ele usa para gravar o vídeo.

### 1. Baixe o repositório

```bash
git clone https://github.com/sammyr-git/retrospectiva-ia.git
cd retrospectiva-ia
```

### 2. Escolha o ano

Abra `config.json` e confira o campo `"ano"` (padrão: `2026`).

### 3. Gere o vídeo

```bash
npm run coletar    # lê seus logs com o ccusage   → dados/bruto/
npm run analisar   # calcula a retrospectiva      → dados/stats.json
npm run gerar      # monta o vídeo                → index.html + compositions/
npm run render     # grava o MP4                  → renders/retrospectiva.mp4
```

Ou os três primeiros de uma vez: `npm run tudo`.

O `analisar` mostra um resumo no terminal para você conferir antes de gerar:

```
Retrospectiva 2026
  tokens        5.623.156.227
  dias com IA   167 (recorde: 19 seguidos)
  ferramentas   Claude Code, Codex, Antigravity
  modelo nº 1   Opus 5.5
  valor de API  US$ 2.075
```

### 4. (Opcional) Veja e ajuste antes de gravar

```bash
npm run preview
```

Abre o Studio do HyperFrames no navegador: dá para assistir, pausar em qualquer quadro e editar textos e tempos.

### Só quer testar?

```bash
npm run exemplo   # monta o vídeo com dados fictícios (exemplo/stats.json)
npm run preview
```

---

## Música

A música **não vem no repositório**: músicas comerciais têm direitos autorais. Para usar a mesma do vídeo original:

1. Coloque o MP3 de **"Loser", do Tame Impala**, em `assets/music/musica.mp3`.
2. Rode:

```bash
npm run batidas   # detecta as batidas para os cortes caírem no tempo
npm run gerar
npm run render
```

O vídeo começa a música em **12,12 s** da faixa: o trecho do refrão que todo mundo usa. Para outra música, troque `musica.inicio` em `config.json` pelo segundo onde o trecho começa.

Sem música, o vídeo sai só com os efeitos sonoros e você adiciona o áudio no próprio app (TikTok/Instagram). Essa é a forma que evita o vídeo ser silenciado por direitos autorais.

---

## Personalizar

### `config.json`

```jsonc
{
  "ano": 2026,
  "musica": {
    "arquivo": "assets/music/musica.mp3",
    "inicio": 12.12,      // segundo da faixa em que o vídeo começa
    "volume": 0.62
  },
  "cta": {
    "ativo": true,        // false remove o card final
    "titulo": "Quer um vídeo assim?",
    "chamada": "Comenta",
    "palavra": "RETROSPECTIVA",
    "linhas": ["e receba o **repositório**", "que faz um vídeo assim."]
  }
}
```

Use `**texto**` para deixar uma palavra em negrito.

### No código (`scripts/gerar.mjs`)

| Quer mudar | Procure por |
|------------|-------------|
| Cores | `const C = {` |
| Ordem, textos e duração dos cards | `const scenes = []` |
| Tipo de transição em cada corte | `SEAM_CYCLE` |
| Adesivos (estrelas, círculos, lua) | `stickerSet` |
| Volume dos efeitos sonoros | `const WH = {` |

Depois de qualquer mudança: `npm run gerar` e `npm run check` (o check do HyperFrames avisa se algum texto saiu da área segura do vertical ou ficou ilegível).

---

## O ccusage por dentro

O [ccusage](https://github.com/ryoppippi/ccusage) é uma ferramenta de linha de comando que lê os logs locais das ferramentas de IA para programação. O `npm run coletar` roda, para cada ferramenta:

```bash
ccusage claude      daily   --json --offline
ccusage claude      session --json --offline
ccusage codex       daily   --json --offline
ccusage codex       session --json --offline
ccusage antigravity daily   --json --offline
ccusage antigravity session --json --offline
```

- **`daily`**: uma linha por dia com tokens de entrada, saída e cache, modelos usados e custo estimado.
- **`session`**: uma linha por sessão de trabalho, com a pasta do projeto e o horário.
- **`--offline`**: usa a tabela de preços embutida, sem acessar a internet.

Onde cada ferramenta guarda os logs:

| Ferramenta | Pasta |
|------------|-------|
| Claude Code | `~/.claude/projects/` |
| Codex | `~/.codex/sessions/` |
| Antigravity | pasta de dados do Antigravity |

Se você usa o ccusage instalado globalmente na versão 20, o script usa ele. Senão, roda `npx ccusage@20`. Quer ver os números direto no terminal? `npx ccusage@20 claude daily`.

### Sobre os números

- **Valor em preço de API** é quanto o uso custaria pagando por token na API. Quem usa assinatura (Claude Pro/Max, ChatGPT Plus/Pro) **não paga esse valor**.
- A maior parte dos tokens costuma ser **cache** (o contexto relido a cada mensagem). Por isso os totais chegam a bilhões.
- O ccusage só enxerga **este computador**. Se você usou IA em outra máquina, rode o `coletar` lá também.
- Os logs só existem desde que você instalou cada ferramenta (e algumas apagam logs antigos). Meses sem log aparecem como "sem registro".
- **Livros** = tokens de saída × 0,75 palavras ÷ 80 mil palavras por livro. É uma comparação divertida, não uma medida exata.

---

## Privacidade

- Tudo roda **localmente**. O ccusage roda com `--offline` e os scripts não fazem nenhuma requisição.
- Seus dados ficam em `dados/`, que está no `.gitignore`: **não vão para o GitHub** se você fizer um fork e subir mudanças.
- O vídeo mostra o nome da pasta do seu projeto mais usado. Se não quiser, apague o card `projeto` em `scripts/gerar.mjs`.

---

## Problemas comuns

**`Nenhum uso de IA encontrado em 2026`**
O ano em `config.json` não tem registros neste computador. Confira com `npx ccusage@20 claude daily` ou mude o ano.

**Uma ferramenta aparece "sem dados"**
Normal se você não usa ela neste computador. O vídeo usa só as que têm dados.

**O render demora**
Um vídeo de ~55 s leva alguns minutos, dependendo do computador. A primeira vez demora mais porque o HyperFrames baixa o navegador.

**Algum texto ficou grande ou cortado**
Rode `npm run check`: ele aponta o card e o elemento. Ajuste o tamanho em `scripts/gerar.mjs` (função `caber`).

---

## Estrutura

```
retrospectiva-ia/
├── config.json            ano, música e chamada final
├── scripts/
│   ├── coletar.mjs        roda o ccusage
│   ├── analisar.mjs       calcula a retrospectiva
│   ├── batidas.mjs        detecta as batidas da música (opcional)
│   └── gerar.mjs          monta os cards animados
├── assets/
│   ├── sfx/               efeitos sonoros
│   └── music/             sua música (não vai para o git)
├── exemplo/stats.json     dados fictícios para testar
└── docs/cenas.png         imagem deste README
```

Arquivos gerados (fora do git): `dados/`, `index.html`, `compositions/`, `renders/`.

---

## Créditos

- [ccusage](https://github.com/ryoppippi/ccusage): leitura dos logs de uso
- [HyperFrames](https://hyperframes.heygen.com): HTML para vídeo
- [GSAP](https://gsap.com): animações
- Efeitos sonoros: [Pixabay](https://pixabay.com) (Pixabay Content License)

Feito por [@sammyr-git](https://github.com/sammyr-git). Código sob licença [MIT](LICENSE).

Se fizer o seu, me marca! 🎉
