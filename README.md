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
  js/partidas.js            Partidas públicas (lista, senha, publicar) na central
  js/partida-recebida.js    Usado pelos jogos para receber a partida aberta pela central
  brand/                    Logos 4Gamers (SVG) e ícones PNG (favicon/app)
  games/                    Logos dos jogos (WebP otimizado)
games/<jogo>/
  index.html                Jogo (#jogo) e Preparação (#preparacao): dividem o mesmo estado salvo
  apresentar.html           Dicas e falas para o apresentador
  regras.html               Regras resumidas + manual completo (lido de manual.md)
  manual.md                 Manual completo e editável
  app.js, style.css         Lógica e estilo do painel
.github/workflows/
  limpar-partidas.yml       Apaga partidas públicas vencidas todo dia (GitHub Actions)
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

## Partidas públicas

Na central, abaixo dos jogos. Servem para preparar a partida no computador e abrir no celular só com uma senha. Valem para Resposta Rápida, Quem Sou Eu? e X1 da Sorte.

- **Criar (no computador):** “＋ Nova partida” → jogo, nome, conteúdo (a Preparação salva naquele navegador ou um arquivo JSON) e senha (4 a 24 letras/números, ex.: `QUEIJO`; 🎲 gera uma). Aparece para todos como “Jogo - Nome”.
- **Entrar (no celular):** toque em **Entrar**, digite a senha. O jogo abre do zero com aquele conteúdo. Depois a lista mostra **Continuar** e **Recomeçar** sem pedir a senha de novo.
- **Onde ficam:** no ramo `partidas` deste repositório (não mistura com o `main`). `index.json` tem só jogo, nome e datas; o conteúdo de cada partida (`p/<id>.json`) é criptografado com a senha (AES-GCM, chave por PBKDF2). Sem a senha não dá para ler respostas nem peças. Senhas curtas e óbvias são mais fáceis de adivinhar.
- **Validade:** 14 dias depois de criar ou renovar. A Action `limpar-partidas.yml` apaga as vencidas todo dia e recria o ramo com um único commit, para o repositório não crescer. Cada nova publicação também já remove as vencidas. Dá para rodar a limpeza à mão em **Actions → Limpar partidas públicas → Run workflow**.

### Token para publicar (uma vez por computador)

1. Logado na conta dona do repositório, abra <https://github.com/settings/personal-access-tokens/new> (fine-grained token).
2. **Repository access:** *Only select repositories* → `Jogos4Gamers`.
3. **Permissions → Repository permissions → Contents:** *Read and write*. Nada mais.
4. Escolha a validade, gere e cole na janela “＋ Nova partida”. Ele fica salvo só no navegador daquele computador (“Esquecer token” apaga).

Celulares não precisam de token: só leem.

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

O progresso de cada jogo fica salvo no navegador de cada aparelho (localStorage). Para levar uma partida para outro aparelho, use as Partidas públicas ou os botões de backup em Preparação.
