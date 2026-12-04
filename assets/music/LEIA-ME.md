# Música

Coloque aqui o MP3 da música do seu vídeo com o nome `musica.mp3`
(ou mude o caminho em `config.json` → `musica.arquivo`).

O vídeo original usa **"Loser", do Tame Impala**, a partir de **12,12 s** da faixa
(o trecho do refrão que viralizou). Esse é o valor padrão de `musica.inicio` em `config.json`.
Se usar outra música, troque `musica.inicio` pelo segundo em que o trecho que você quer começa.

Depois de colocar a música:

```bash
npm run batidas   # detecta as batidas: cada corte do vídeo cai no tempo da música
npm run gerar
```

O arquivo de música não vai para o repositório (está no `.gitignore`): músicas comerciais
têm direitos autorais. Ao postar, as plataformas podem silenciar ou limitar o alcance do vídeo;
usar a música pela biblioteca de áudio do próprio TikTok/Instagram evita isso.
