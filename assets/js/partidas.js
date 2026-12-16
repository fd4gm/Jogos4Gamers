/* Partidas públicas · página central
   Onde ficam: ramo "partidas" do repositório do site (não mistura com o código do main).
     index.json        lista pública: id, jogo, nome, criada, expira (sem senha e sem conteúdo)
     p/<id>.json       conteúdo da partida criptografado (AES-GCM, chave derivada da senha com PBKDF2)
   Quem publica: o computador do apresentador, com um token do GitHub salvo só nele.
   Quem lê: qualquer aparelho, sem login. Sem a senha, o arquivo não abre.
   Limpeza: a partida some 14 dias depois de criada ou renovada (Action diária + limpeza a cada publicação). */
(() => {
'use strict';
const REPO = 'fd4gm/Jogos4Gamers', BRANCH = 'partidas', DIAS = 14, ITER = 310000;
const TOKEN_KEY = '4gamers-partidas-token';
const LOCAL_KEY = '4gamers-partidas-local';
const PENDENTE_KEY = '4gamers-partida-publica-pendente';
const API = `https://api.github.com/repos/${REPO}`;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/* ---------- jogos que aceitam partida pública ---------- */
const JOGOS = {
  'resposta-rapida': {
    nome: 'Resposta Rápida', url: 'games/resposta-rapida/index.html#jogo', logo: 'assets/games/resposta-rapida.webp', cor: '#ff4d5e',
    chave: 'resposta-rapida-apresentador-v1',
    daPreparacao: s => s.jogo,
    doArquivo: o => (o.formato === 'resposta-rapida' ? o : o.jogo),
    resumo: c => { if (!plain(c) || !Array.isArray(c.itens) || !Array.isArray(c.jogadores)) throw Error('Isso não parece um jogo de Resposta Rápida.'); return `${c.titulo || 'Sem título'} · ${c.jogadores.join(' × ')} · ${c.itens.length} ${c.itens.length === 1 ? 'item' : 'itens'}`; },
  },
  'quem-sou-eu': {
    nome: 'Quem Sou Eu?', url: 'games/quem-sou-eu/index.html#jogo', logo: 'assets/games/quem-sou-eu.webp', cor: '#ffc93d',
    chave: '4gamers-quem-sou-eu-v1',
    daPreparacao: s => s.config,
    doArquivo: o => (o.formato === 'quem-sou-eu' ? o.data?.config : o.config),
    resumo: c => { if (!plain(c) || !Array.isArray(c.players) || !Array.isArray(c.identities)) throw Error('Isso não parece uma partida do Quem Sou Eu?.'); const n = c.identities.filter(p => p.some(s => s && s.trim())).length; return `${c.players.join(' × ')} · ${n} de 3 rodadas preenchidas`; },
  },
  'x1-da-sorte': {
    nome: 'X1 da Sorte', url: 'games/x1-da-sorte/index.html#jogo', logo: 'assets/games/x1-da-sorte.webp', cor: '#6ee35a',
    chave: 'x1-da-sorte-narrador-v1',
    daPreparacao: s => s.game,
    doArquivo: o => (Array.isArray(o.rodadas) ? o : o.game),
    resumo: c => { if (!plain(c) || !Array.isArray(c.rodadas) || !Array.isArray(c.jogadores)) throw Error('Isso não parece um jogo do X1 da Sorte.'); return `${c.titulo || 'X1 da Sorte'} · ${c.jogadores.join(' × ')} · ${c.rodadas.length} rodada${c.rodadas.length === 1 ? '' : 's'}`; },
  },
};

/* ---------- memória deste aparelho ---------- */
function local() {
  try { const v = JSON.parse(localStorage.getItem(LOCAL_KEY)); if (plain(v)) return { senhas: plain(v.senhas) ? v.senhas : {}, minhas: Array.isArray(v.minhas) ? v.minhas : [], ativa: plain(v.ativa) ? v.ativa : {} }; } catch {}
  return { senhas: {}, minhas: [], ativa: {} };
}
function salvarLocal(fn) { const v = local(); fn(v); try { localStorage.setItem(LOCAL_KEY, JSON.stringify(v)); } catch {} return v; }
const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };

/* ---------- senha ---------- */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normSenha = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const senhaOk = s => s.length >= 4 && s.length <= 24;
function senhaAleatoria(n = 6) { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => ALFABETO[x % ALFABETO.length]).join(''); }
function idAleatorio() { const b = crypto.getRandomValues(new Uint8Array(8)); return [...b].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 12); }

/* ---------- criptografia ---------- */
const te = new TextEncoder(), td = new TextDecoder();
function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function chave(senha, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function cifrar(obj, senha, id, jogo) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await chave(senha, salt, ITER);
  const dados = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(`${id}|${jogo}`) }, k, te.encode(JSON.stringify(obj))));
  return { versao: 1, id, jogo, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), dados: b64(dados) };
}
async function decifrar(arq, senha) {
  const k = await chave(senha, unb64(arq.salt), arq.iter);
  try {
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(arq.iv), additionalData: te.encode(`${arq.id}|${arq.jogo}`) }, k, unb64(arq.dados));
    return JSON.parse(td.decode(bytes));
  } catch { throw Error('Senha errada.'); }
}

/* ---------- GitHub ---------- */
async function gh(path, opts = {}) {
  const t = token();
  const r = await fetch(API + path, { ...opts, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) {
    const e = Error(r.status === 401 ? 'Token inválido ou vencido.' : r.status === 403 || r.status === 404 ? 'O token não tem permissão de escrita neste repositório.' : `GitHub respondeu ${r.status}.`);
    e.status = r.status; throw e;
  }
  return r.status === 204 ? null : r.json();
}
// leitura pública: API (sempre atual) e, se o limite sem login acabar, o raw (pode atrasar uns minutos)
async function lerArquivo(path, ref = BRANCH) {
  const t = token();
  try {
    const r = await fetch(`${API}/contents/${path}?ref=${ref}`, { cache: 'no-cache', headers: { Accept: 'application/vnd.github.raw+json', ...(t ? { Authorization: `Bearer ${t}` } : {}) } });
    if (r.status === 404) return null;
    if (r.ok) return JSON.parse(await r.text());
    if (r.status !== 403 && r.status !== 429) throw Error(`GitHub respondeu ${r.status}.`);
  } catch (e) { if (!(e instanceof TypeError) && !/403|429/.test(e.message)) throw e; }
  const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${ref}/${path}?t=${Date.now()}`, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw Error('Não consegui falar com o GitHub agora.');
  return r.json();
}
const vivas = idx => (idx?.partidas || []).filter(p => Date.parse(p.expira) > Date.now() && JOGOS[p.jogo]);

// um commit por alteração: muda index.json e os arquivos das partidas de uma vez, e já apaga as vencidas
async function commitar(mudar, mensagem) {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    let head = null;
    try { head = (await gh(`/git/ref/heads/${BRANCH}`)).object.sha; } catch (e) { if (e.status !== 404) throw e; }
    const idx = head ? (await lerArquivo('index.json', head)) || { versao: 1, partidas: [] } : { versao: 1, partidas: [] };
    const arquivos = {};
    const novo = mudar({ versao: 1, partidas: [...(idx.partidas || [])] }, arquivos);
    for (const p of novo.partidas.filter(p => !(Date.parse(p.expira) > Date.now()))) arquivos[`p/${p.id}.json`] = null;
    novo.partidas = novo.partidas.filter(p => Date.parse(p.expira) > Date.now());
    arquivos['index.json'] = JSON.stringify(novo, null, 1) + '\n';
    let tree = Object.entries(arquivos).map(([path, content]) => content === null ? { path, mode: '100644', type: 'blob', sha: null } : { path, mode: '100644', type: 'blob', content });
    if (!head) tree = tree.filter(x => x.sha !== null);
    const baseTree = head ? (await gh(`/git/commits/${head}`)).tree.sha : undefined;
    const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify(baseTree ? { base_tree: baseTree, tree } : { tree }) });
    const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: mensagem, tree: t.sha, parents: head ? [head] : [] }) });
    try {
      if (head) await gh(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) });
      else await gh('/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: c.sha }) });
      return novo;
    } catch (e) { if (e.status !== 409 && e.status !== 422) throw e; }
  }
  throw Error('Outra alteração aconteceu ao mesmo tempo. Tente de novo.');
}
const expiraEm = () => new Date(Date.now() + DIAS * 864e5).toISOString();

/* ---------- lista ---------- */
let indice = null, carregando = false;
const titulo = p => `${JOGOS[p.jogo].nome} - ${p.nome}`;
function quando(iso) {
  const d = Math.ceil((Date.parse(iso) - Date.now()) / 864e5);
  return d <= 1 ? 'some em menos de 1 dia' : `some em ${d} dias`;
}
async function carregar() {
  if (carregando) return;
  carregando = true;
  $('ppReload').disabled = true;
  try { indice = await lerArquivo('index.json'); render(); }
  catch (e) { $('ppList').innerHTML = `<li class="pp-empty">Não consegui carregar as partidas (${esc(e.message)}). Confira a internet e toque em ↻.</li>`; }
  finally { carregando = false; $('ppReload').disabled = false; }
}
function render() {
  const L = local(), lista = vivas(indice).sort((a, b) => Date.parse(b.criada) - Date.parse(a.criada));
  if (!lista.length) { $('ppList').innerHTML = '<li class="pp-empty">Nenhuma partida pública agora. Crie uma no computador em “＋ Nova partida”.</li>'; return; }
  $('ppList').innerHTML = lista.map(p => {
    const j = JOGOS[p.jogo], senha = L.senhas[p.id], minha = L.minhas.includes(p.id), ativa = L.ativa[p.jogo] === p.id;
    const botoes = senha
      ? `${ativa ? `<a class="btn primary" href="${j.url}">Continuar</a>` : ''}<button class="btn${ativa ? '' : ' primary'}" data-pp="recomecar" data-id="${p.id}">${ativa ? 'Recomeçar' : 'Abrir'}</button>`
      : `<button class="btn primary" data-pp="entrar" data-id="${p.id}">Entrar</button>`;
    const dono = minha && senha ? `<div class="pp-owner"><span>Senha <b>${esc(senha)}</b></span>${token() ? `<button class="pp-link" data-pp="renovar" data-id="${p.id}">Renovar ${DIAS} dias</button><button class="pp-link danger" data-pp="apagar" data-id="${p.id}">Apagar</button>` : ''}</div>` : '';
    return `<li class="pp-item" style="--game:${j.cor}">
      <img src="${j.logo}" alt="" class="pp-logo">
      <div class="pp-info"><strong>${esc(titulo(p))}</strong><small>${quando(p.expira)}${ativa ? ' · aberta neste aparelho' : ''}</small>${dono}</div>
      <div class="pp-actions">${botoes}</div>
    </li>`;
  }).join('');
}

/* ---------- entrar ---------- */
let alvo = null;
function abrirEntrada(p) {
  alvo = p;
  $('ppEnterTitle').textContent = titulo(p);
  $('ppSenha').value = '';
  $('ppEnterMsg').textContent = '';
  $('ppEnter').showModal();
  $('ppSenha').focus();
}
async function abrirPartida(p, senha) {
  if (!crypto.subtle) throw Error('Abra o site pelo endereço https (GitHub Pages) para usar partidas públicas.');
  const arq = await lerArquivo(`p/${p.id}.json`);
  if (!arq) throw Error('Essa partida não existe mais. Atualize a lista.');
  const conteudo = await decifrar(arq, senha);
  const L = local();
  const temOutra = (() => { try { return !!localStorage.getItem(JOGOS[p.jogo].chave); } catch { return false; } })() && L.ativa[p.jogo] !== p.id;
  if (temOutra && !confirm(`Isso troca a partida de ${JOGOS[p.jogo].nome} salva neste aparelho por “${p.nome}”. Continuar?`)) return false;
  if (L.ativa[p.jogo] === p.id && !confirm(`Recomeçar “${p.nome}” do zero? O progresso desta partida neste aparelho será apagado.`)) return false;
  localStorage.setItem(PENDENTE_KEY, JSON.stringify({ jogo: p.jogo, id: p.id, nome: p.nome, config: conteudo.config, em: Date.now() }));
  salvarLocal(v => { v.senhas[p.id] = senha; v.ativa[p.jogo] = p.id; });
  location.href = JOGOS[p.jogo].url;
  return true;
}
$('ppEnterForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (e.submitter?.value === 'cancel') { $('ppEnter').close(); return; }
  const senha = normSenha($('ppSenha').value);
  if (!senhaOk(senha)) { $('ppEnterMsg').textContent = 'A senha tem de 4 a 24 letras ou números.'; return; }
  const btn = $('ppEnterOk'); btn.disabled = true; $('ppEnterMsg').textContent = 'Abrindo…';
  try { if (!await abrirPartida(alvo, senha)) $('ppEnterMsg').textContent = ''; }
  catch (err) { $('ppEnterMsg').textContent = err.message; $('ppSenha').select(); }
  finally { btn.disabled = false; }
});

/* ---------- criar ---------- */
let origem = 'preparacao', arquivoConteudo = null;
function conteudoAtual() {
  const jogo = $('ppJogo').value, j = JOGOS[jogo];
  if (origem === 'arquivo') {
    if (!arquivoConteudo) throw Error('Escolha um arquivo JSON.');
    const c = j.doArquivo(arquivoConteudo);
    if (!c) throw Error(`Esse arquivo não é de ${j.nome}.`);
    return c;
  }
  let raw = null;
  try { raw = localStorage.getItem(j.chave); } catch {}
  if (!raw) throw Error(`Nada salvo de ${j.nome} neste navegador. Prepare na página do jogo ou use um arquivo.`);
  const c = j.daPreparacao(JSON.parse(raw));
  if (!c) throw Error('Não consegui ler a preparação salva.');
  return c;
}
function atualizarResumo() {
  try { const c = conteudoAtual(); $('ppResumo').textContent = '✓ ' + JOGOS[$('ppJogo').value].resumo(c); $('ppResumo').className = 'pp-resumo ok'; }
  catch (e) { $('ppResumo').textContent = e.message; $('ppResumo').className = 'pp-resumo bad'; }
}
function abrirCriacao() {
  const tem = !!token();
  $('ppTokenBox').hidden = tem; $('ppCreateForm').hidden = !tem; $('ppDone').hidden = true;
  $('ppCreateMsg').textContent = ''; $('ppTokenMsg').textContent = '';
  if (tem) { $('ppNome').value = ''; $('ppNovaSenha').value = ''; atualizarResumo(); }
  $('ppCreate').showModal();
}
$('ppJogo').addEventListener('change', atualizarResumo);
document.querySelectorAll('input[name="ppOrigem"]').forEach(r => r.addEventListener('change', () => { origem = r.value; $('ppArquivo').hidden = origem !== 'arquivo'; atualizarResumo(); }));
$('ppArquivo').addEventListener('change', async e => {
  arquivoConteudo = null;
  try { const f = e.target.files[0]; if (f) { if (f.size > 3e6) throw Error('Arquivo muito grande.'); arquivoConteudo = JSON.parse((await f.text()).replace(/^﻿/, '')); } } catch { arquivoConteudo = null; }
  atualizarResumo();
});
$('ppGerar').onclick = () => { $('ppNovaSenha').value = senhaAleatoria(); };
$('ppCreateForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (e.submitter?.value === 'cancel') { $('ppCreate').close(); return; }
  const jogo = $('ppJogo').value, nome = $('ppNome').value.trim().replace(/\s+/g, ' '), senha = normSenha($('ppNovaSenha').value);
  const msg = t => { $('ppCreateMsg').textContent = t; };
  if (!nome) return msg('Dê um nome para a partida.');
  if (!senhaOk(senha)) return msg('A senha precisa ter de 4 a 24 letras ou números (sem espaço nem acento).');
  let config;
  try { config = conteudoAtual(); JOGOS[jogo].resumo(config); } catch (err) { return msg(err.message); }
  const btn = $('ppPublicar'); btn.disabled = true; msg('Publicando…');
  try {
    const id = idAleatorio(), agora = new Date().toISOString();
    const arq = await cifrar({ jogo, nome, config }, senha, id, jogo);
    indice = await commitar((idx, arquivos) => {
      arquivos[`p/${id}.json`] = JSON.stringify(arq) + '\n';
      idx.partidas.push({ id, jogo, nome: nome.slice(0, 60), criada: agora, expira: expiraEm() });
      return idx;
    }, `Partida pública: ${JOGOS[jogo].nome} - ${nome}`);
    salvarLocal(v => { v.senhas[id] = senha; v.minhas.push(id); });
    $('ppCreateForm').hidden = true; $('ppDone').hidden = false;
    $('ppDoneTitle').textContent = `${JOGOS[jogo].nome} - ${nome}`;
    $('ppDoneSenha').textContent = senha;
    render();
  } catch (err) { msg(err.message); }
  finally { btn.disabled = false; }
});
$('ppDoneOk').onclick = () => $('ppCreate').close();

/* ---------- token (só no computador que publica) ---------- */
$('ppTokenForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (e.submitter?.value === 'cancel') { $('ppCreate').close(); return; }
  const t = $('ppTokenInput').value.trim();
  if (!t) { $('ppTokenMsg').textContent = 'Cole o token.'; return; }
  $('ppTokenMsg').textContent = 'Conferindo…';
  try {
    const r = await fetch(API, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${t}` } });
    if (r.status === 401) throw Error('Token inválido ou vencido.');
    if (!r.ok) throw Error('Esse token não enxerga o repositório Jogos4Gamers.');
    const info = await r.json();
    if (!info.permissions?.push) throw Error('O token precisa da permissão Contents: Read and write.');
    localStorage.setItem(TOKEN_KEY, t);
    $('ppTokenInput').value = '';
    abrirCriacao(); render();
  } catch (err) { $('ppTokenMsg').textContent = err.message; }
});
$('ppEsquecer').onclick = () => {
  if (!confirm('Apagar o token deste computador? Para publicar de novo será preciso colar outro.')) return;
  localStorage.removeItem(TOKEN_KEY); $('ppCreate').close(); render();
};

/* ---------- ações da lista ---------- */
$('ppList').addEventListener('click', async e => {
  const b = e.target.closest('[data-pp]');
  if (!b) return;
  const p = vivas(indice).find(x => x.id === b.dataset.id);
  if (!p) return carregar();
  const acao = b.dataset.pp;
  if (acao === 'entrar') return abrirEntrada(p);
  if (acao === 'recomecar') {
    b.disabled = true;
    try { await abrirPartida(p, local().senhas[p.id]); }
    catch (err) { if (err.message === 'Senha errada.') { salvarLocal(v => { delete v.senhas[p.id]; }); abrirEntrada(p); } else alert(err.message); }
    finally { b.disabled = false; }
    return;
  }
  if (acao === 'renovar' || acao === 'apagar') {
    if (acao === 'apagar' && !confirm(`Apagar “${titulo(p)}” para todo mundo? Não dá para desfazer.`)) return;
    b.disabled = true;
    try {
      indice = await commitar((idx, arquivos) => {
        if (acao === 'apagar') { idx.partidas = idx.partidas.filter(x => x.id !== p.id); arquivos[`p/${p.id}.json`] = null; }
        else idx.partidas.forEach(x => { if (x.id === p.id) x.expira = expiraEm(); });
        return idx;
      }, `Partida pública ${acao === 'apagar' ? 'apagada' : 'renovada'}: ${titulo(p)}`);
      if (acao === 'apagar') salvarLocal(v => { v.minhas = v.minhas.filter(x => x !== p.id); delete v.senhas[p.id]; });
      render();
    } catch (err) { alert(err.message); b.disabled = false; }
  }
});
document.querySelectorAll('dialog [data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('ppNew').onclick = abrirCriacao;
$('ppReload').onclick = carregar;
$('ppJogo').innerHTML = Object.entries(JOGOS).map(([k, j]) => `<option value="${k}">${j.nome}</option>`).join('');
document.addEventListener('visibilitychange', () => { if (!document.hidden && indice) render(); });
carregar();
})();
