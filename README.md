# Jogos4Gamers

Central de jogos estática da 4Gamers (painéis do apresentador), pronta para publicar no GitHub Pages. HTML, CSS e JavaScript puros, sem etapa de build.

## Estrutura

```
index.html                  Central: escolha do jogo e atalhos para cada subpágina
assets/
  css/theme.css             Paleta 4Gamers + cabeçalho, sub-navegação e páginas de texto (compartilhado)
  css/central.css           Estilos da central
  js/central.js             Script da central
  js/manual.js              Renderiza o manual.md de cada jogo dentro de regras.html
  brand/                    Logos 4Gamers (SVG) e ícones PNG (favicon/app)
  games/                    Logos dos jogos (WebP otimizado)
games/<jogo>/
  index.html                Jogo (#jogo) e Preparação (#preparacao): dividem o mesmo estado salvo
  apresentar.html           Dicas e falas para o apresentador
  regras.html               Regras resumidas + manual completo (lido de manual.md)
  manual.md                 Manual completo e editável
  app.js, style.css         Lógica e estilo do painel
docs/
  itens-ja-utilizados.md    Itens já usados no Leilão e no X1 da Sorte
  arquivo/                  Versões antigas de manuais
```

Jogos: `resposta-rapida`, `x1-da-sorte`, `quem-sou-eu`, `leilao-das-pecas`.

### Subpáginas de cada jogo

| Subpágina | Endereço | Conteúdo |
|---|---|---|
| Jogo | `index.html#jogo` | Painel de admin usado durante a gravação |
| Preparação | `index.html#preparacao` | Configurações, importação/exportação e checklist |
| Apresentar | `apresentar.html` | Como explicar as regras, falas sugeridas e casos isolados |
| Regras | `regras.html` | Resumo das regras e, abaixo, o manual completo |

### Paleta

Definida em `assets/css/theme.css`: fundo tinta-violeta, destaque em degradê rosa → violeta e ciano (derivados da logo 4Gamers, sem copiar as cores exatas). Cada jogo ganha uma cor de destaque própria tirada da sua logo (`body[data-game="…"]` → `--game`).

### Logos

- Site e favicon: `LogoPadrao_Padrao` (marca padrão). Rodapé e central: `LogoCompleta_Padrao`.
- Outras variações em `assets/brand/` (branco, invertida, ícone) para usos futuros.
- Originais: `Nextcloud/4Gamers/Midias/Marca - 4Gamers/Logo` e `Midias/Biblioteca/Imagens/Jogo_*`.

## Testar localmente

O manual em `regras.html` é carregado por `fetch`, então abra o site por um servidor (não pelo arquivo direto):

```
python -m http.server 8791
```

e acesse `http://localhost:8791`.

## Publicar no GitHub Pages

1. Envie os arquivos para o GitHub.
2. Em **Settings → Pages**, escolha **Deploy from a branch**, a branch principal e a pasta `/ (root)`.
3. O GitHub Pages usará o `index.html` da raiz.

O progresso de cada jogo fica salvo no navegador de cada aparelho (localStorage). Use os botões de backup em Preparação para levar uma partida para outro aparelho.
