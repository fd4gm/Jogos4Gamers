/* Leilão das Peças v2 · painel do apresentador
   Fluxo: abertura → leilões individuais → banco, loja e montagem → julgamento → resultado.
   As cartas são escolhidas na hora: o apresentador informa categoria e qualidade (nome é opcional)
   e o painel calcula valor-base, lance inicial e revenda pela tabela da Preparação. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const KEY = '4gamers-leilao-das-pecas-v2';
const FORMAT = 'leilao-das-pecas', VERSION = 2;

const Q = ['ruim', 'normal', 'bom'];
const QL = { ruim: 'Ruim', normal: 'Normal', bom: 'Bom' };
const CATS = [
  { id: 'gabinete', name: 'Gabinete', ico: '🗄️' },
  { id: 'refrigeracao', name: 'Refrigeração', ico: '❄️' },
  { id: 'cpu', name: 'CPU', ico: '🧠' },
  { id: 'gpu', name: 'GPU', ico: '🎮' },
  { id: 'ram', name: 'RAM', ico: '📏' },
  { id: 'disco', name: 'Disco', ico: '💽' },
  { id: 'fonte', name: 'Fonte', ico: '⚡' },
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const PHASES = [
  ['setup', 'Abertura'], ['auction', 'Leilões'], ['final', 'Banco, loja e montagem'], ['judging', 'Julgamento'], ['done', 'Resultado'],
];

const DEFAULTS = {
  players: ['Rodrigo', 'Marcos'], budget: 10000, step: 100, pct: 50,
  bidSeconds: 5, finalSeconds: 180, defenseSeconds: 45,
  cats: {
    gabinete: { prices: { ruim: 400, normal: 600, bom: 1000 }, lots: 3, shopRuim: 1, shopNormal: 0 },
    refrigeracao: { prices: { ruim: 400, normal: 600, bom: 1000 }, lots: 3, shopRuim: 1, shopNormal: 0 },
    cpu: { prices: { ruim: 1000, normal: 1800, bom: 3000 }, lots: 4, shopRuim: 1, shopNormal: 0 },
    gpu: { prices: { ruim: 1800, normal: 3000, bom: 5000 }, lots: 4, shopRuim: 1, shopNormal: 0 },
    ram: { prices: { ruim: 600, normal: 1000, bom: 1600 }, lots: 4, shopRuim: 1, shopNormal: 0 },
    disco: { prices: { ruim: 400, normal: 800, bom: 1400 }, lots: 3, shopRuim: 1, shopNormal: 0 },
    fonte: { prices: { ruim: 600, normal: 1000, bom: 2000 }, lots: 3, shopRuim: 1, shopNormal: 0 },
  },
  disputes: [
    { name: 'Jogos Pesados', question: 'Qual entrega a melhor experiência em jogos graficamente exigentes?', priorities: '' },
    { name: 'Jogos Competitivos', question: 'Qual entrega mais desempenho e estabilidade para competir?', priorities: '' },
    { name: 'PC Mais Redondo', question: 'Qual entrega a experiência mais completa, com menos limitações relevantes?', priorities: '' },
  ],
};

/* ---------- estado ---------- */
const clone = v => structuredClone(v);
function newGame(cfg) {
  return {
    phase: 'setup', priority: null, lots: [], current: null, nextId: 1,
    players: [0, 1].map(() => ({
      balance: cfg.budget, cards: [], build: {},
      shop: Object.fromEntries(CATS.map(c => [c.id, { ruim: cfg.cats[c.id].shopRuim, normal: cfg.cats[c.id].shopNormal }])),
    })),
    locked: null,
    viability: [{ cond: false, note: '' }, { cond: false, note: '' }],
    repairExtra: [0, 0],
    judge: { first: null, points: [null, null, null], mode: null },
    log: [],
  };
}
let data = { config: clone(DEFAULTS), game: newGame(DEFAULTS), undo: [] };
let draft = { name: '' };
const cfg = () => data.config, g = () => data.game, names = () => cfg().players;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); $('saveStatus').textContent = 'Salvo neste aparelho'; }
  catch { $('saveStatus').textContent = 'Não foi possível salvar. Baixe um backup.'; }
}

/* ---------- validação (backup e localStorage) ---------- */
const isInt = (v, min = 0, max = 1e9) => Number.isInteger(v) && v >= min && v <= max;
function validConfig(c) {
  if (!c || !Array.isArray(c.players) || c.players.length !== 2 || c.players.some(n => typeof n !== 'string' || !n.trim() || n.length > 40)) throw Error('Nomes inválidos.');
  if (!isInt(c.budget, 100) || !isInt(c.step, 1) || !isInt(c.pct, 1, 100) || !isInt(c.bidSeconds, 1, 60) || !isInt(c.finalSeconds, 10, 1800) || !isInt(c.defenseSeconds, 5, 600)) throw Error('Valores gerais inválidos.');
  if (!c.cats || CATS.some(({ id }) => { const k = c.cats[id]; return !k || !k.prices || Q.some(q => !isInt(k.prices[q], 0)) || !isInt(k.lots, 0, 99) || !isInt(k.shopRuim, 0, 9) || !isInt(k.shopNormal, 0, 9); })) throw Error('Tabela de valores inválida.');
  if (!Array.isArray(c.disputes) || c.disputes.length !== 3 || c.disputes.some(d => !d || typeof d.name !== 'string' || typeof d.question !== 'string' || typeof d.priorities !== 'string')) throw Error('Disputas inválidas.');
  return c;
}
function validGame(s) {
  if (!s || !PHASES.some(([k]) => k === s.phase) || !Array.isArray(s.players) || s.players.length !== 2 || !Array.isArray(s.lots) || !Array.isArray(s.log)) throw Error('Partida inválida.');
  s.players.forEach(p => { if (!Number.isFinite(p.balance) || !Array.isArray(p.cards) || !p.build || !p.shop) throw Error('Jogador inválido.'); });
  return s;
}
function load(raw) {
  const v = { config: validConfig(raw.config), game: validGame(raw.game), undo: [] };
  return v;
}
try { const raw = localStorage.getItem(KEY); if (raw) data = load(JSON.parse(raw)); }
catch { setTimeout(() => { $('saveStatus').textContent = 'Partida salva ilegível: começando do zero.'; }); }

/* ---------- utilidades ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const money = n => 'R$ ' + Number(n).toLocaleString('pt-BR');
const base = (cat, q) => cfg().cats[cat].prices[q];
const half = (cat, q) => Math.round(base(cat, q) * cfg().pct / 100);
const totalLots = () => CATS.reduce((s, c) => s + cfg().cats[c.id].lots, 0);
const appeared = cat => g().lots.filter(l => l.cat === cat).length + (g().current?.cat === cat ? 1 : 0);
const remaining = cat => Math.max(0, cfg().cats[cat].lots - appeared(cat));
const remainingTotal = () => CATS.reduce((s, c) => s + remaining(c.id), 0);
const priorityOf = i => (g().priority + i) % 2;
const other = p => 1 - p;
const cardLabel = c => `${CAT[c.cat].name} ${QL[c.q]}${c.name ? ' · ' + c.name : ''}`;
const qBadge = q => `<span class="q q-${q}">${QL[q]}</span>`;
function log(text) { g().log.push(text); }
function snapshot() { data.undo.push(JSON.stringify(data.game)); if (data.undo.length > 120) data.undo.shift(); }
function mutate(fn) { snapshot(); fn(); save(); render(); }
function missing(p, build = g().players[p].build) { return CATS.filter(c => !build[c.id]).map(c => c.id); }
function findCard(p, id) { return g().players[p].cards.find(c => c.id === id); }
function giveCard(p, card) {
  const pl = g().players[p];
  pl.cards.push(card);
  if (!pl.build[card.cat]) pl.build[card.cat] = card.id;
}

async function ask(text, okLabel = 'Confirmar', title = 'Confirmar') {
  const d = $('confirmDialog');
  if (typeof d.showModal !== 'function') return confirm(text);
  $('confirmTitle').textContent = title; $('confirmText').textContent = text; $('confirmOk').textContent = okLabel;
  d.returnValue = '';
  d.showModal();
  return new Promise(res => d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true }));
}

/* ---------- cronômetro único ---------- */
const timer = { ctx: '', total: 5000, left: 5000, deadline: 0, iv: 0, label: '', hint: '', doneHint: '' };
function timerSet(ctx, seconds, label, hint, doneHint, start) {
  clearInterval(timer.iv);
  Object.assign(timer, { ctx, total: seconds * 1000, left: seconds * 1000, deadline: 0, label, hint, doneHint });
  if (start) timerStart(); else paintTimer();
}
function timerStart() { clearInterval(timer.iv); if (!timer.left) timer.left = timer.total; timer.deadline = Date.now() + timer.left; timer.iv = setInterval(tickTimer, 100); tickTimer(); }
function timerPause() { timer.left = Math.max(0, timer.deadline - Date.now()); clearInterval(timer.iv); timer.deadline = 0; paintTimer(); }
function timerStop() { clearInterval(timer.iv); timer.ctx = ''; timer.deadline = 0; }
function tickTimer() { timer.left = Math.max(0, timer.deadline - Date.now()); if (!timer.left) { clearInterval(timer.iv); timer.deadline = 0; } paintTimer(); }
function paintTimer() {
  const dock = $('timerDock'), arenaPhase = data.game.phase === 'auction';
  dock.hidden = arenaPhase || !timer.ctx || data.game.phase === 'done';
  if (arenaPhase) return paintArenaTimer();
  if (dock.hidden) return;
  const s = Math.ceil(timer.left / 1000);
  $('timerValue').textContent = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s;
  $('timer').style.setProperty('--p', `${(timer.left / timer.total) * 360}deg`);
  $('timer').setAttribute('aria-label', `${s} segundos`);
  const over = !timer.left;
  dock.classList.toggle('over', over);
  dock.classList.toggle('urgent', !over && s <= Math.min(5, Math.ceil(timer.total / 3000)) && timer.total > 5000);
  $('timerLabel').textContent = over ? 'Tempo!' : timer.label;
  $('timerHint').textContent = over ? timer.doneHint : timer.hint;
  $('timerToggle').textContent = timer.deadline ? 'Pausar' : (timer.left && timer.left < timer.total ? 'Continuar' : 'Iniciar');
}
function paintArenaTimer() {
  const el = $('arenaTimer'), root = $('arena');
  if (!el || !root) return;
  const s = Math.ceil(timer.left / 1000), over = !!timer.ctx && !timer.left, idle = !timer.deadline && timer.left === timer.total;
  el.querySelector('.a-timer-v').textContent = s;
  el.style.setProperty('--p', `${(timer.left / timer.total) * 360}deg`);
  el.setAttribute('aria-label', `${s} segundos. ${timer.deadline ? 'Pausar' : 'Iniciar'} cronômetro`);
  root.classList.toggle('over', over);
  root.classList.toggle('idle', idle);
  root.classList.toggle('running', !!timer.deadline);
  $('arenaTimerHint').textContent = over ? 'Tempo! Sem resposta' : timer.deadline ? 'correndo' : idle ? 'toque para valer' : 'pausado';
}
const toggleTimer = () => { if (!timer.ctx) return; if (timer.deadline) timerPause(); else timerStart(); };
$('timerToggle').onclick = toggleTimer;
$('timerReset').onclick = () => { clearInterval(timer.iv); timer.deadline = 0; timer.left = timer.total; paintTimer(); };
document.addEventListener('visibilitychange', () => { if (timer.deadline) tickTimer(); });
function bidTimer(p, start = true) {
  timerSet('bid', cfg().bidSeconds, `Resposta: ${names()[p]}`, `${cfg().bidSeconds} s para responder`, 'Sem resposta no prazo: confirme “Vendido!” ou o descarte.', start);
}

/* ---------- render geral ---------- */
function render() {
  const s = g();
  $('stepper').innerHTML = PHASES.map(([k, label], i) => {
    const cur = PHASES.findIndex(([x]) => x === s.phase);
    return `<li class="${i < cur ? 'done' : i === cur ? 'current' : ''}"${i === cur ? ' aria-current="step"' : ''}><b>${i + 1}</b>${label}</li>`;
  }).join('');
  renderPlayers();
  $('players').hidden = s.phase === 'auction';
  $('undoRow').hidden = s.phase === 'auction';
  const view = { setup: viewSetup, auction: viewAuction, final: viewFinal, judging: viewJudging, done: viewDone }[s.phase];
  $('phaseView').innerHTML = view();
  $('undo').disabled = !data.undo.length;
  $('history').innerHTML = s.log.length ? s.log.map(t => `<li>${esc(t)}</li>`).join('') : '<li class="subtle">Nada registrado ainda.</li>';
  paintTimer();
}

function renderPlayers() {
  const s = g(), cur = s.current, pts = points();
  $('players').innerHTML = s.players.map((pl, p) => {
    const turn = s.phase === 'auction' && cur && cur.turn === p;
    const lead = s.phase === 'auction' && cur?.stage === 'bidding' && cur.leader === p;
    const chips = pl.cards.length ? pl.cards.map(c => `<span class="chip q-${c.q}${pl.build[c.cat] === c.id ? ' in-build' : ''}" title="${esc(cardLabel(c))}">${CAT[c.cat].ico} ${CAT[c.cat].name}</span>`).join('') : '<span class="subtle">Nenhuma carta ainda</span>';
    const showPts = s.phase === 'judging' || s.phase === 'done';
    return `<article class="player p${p}${turn ? ' turn' : ''}${lead ? ' lead' : ''}">
      <header><strong>${esc(names()[p])}</strong>${turn ? '<span class="tag">vez</span>' : ''}${lead ? '<span class="tag lead">lidera</span>' : ''}${showPts ? `<span class="pts">${pts[p]} pt${pts[p] === 1 ? '' : 's'}</span>` : ''}</header>
      <div class="balance">${money(pl.balance)}</div>
      <div class="chips">${chips}</div>
    </article>`;
  }).join('');
}

function stockChips() {
  return `<div class="stock">${CATS.map(c => { const left = remaining(c.id), tot = cfg().cats[c.id].lots; return `<span class="stock-chip${left ? '' : ' empty'}">${c.ico} ${c.name} <b>${left}</b>/${tot}</span>`; }).join('')}</div>`;
}

/* ---------- 1. abertura ---------- */
function viewSetup() {
  const c = cfg();
  return `<section class="panel">
    <p class="eyebrow">Etapa 1 · Abertura</p>
    <h2>Antes do primeiro lote</h2>
    <ol class="steps">
      <li>Apresente as 3 disputas e o que cada uma prioriza.</li>
      <li>Entregue <strong>${money(c.budget)}</strong> e uma <strong>Placa-Mãe Mágica 4Gamers</strong> para cada jogador.</li>
      <li>Explique as 7 categorias obrigatórias, a tabela de valores e que a venda ao banco só existe no final.</li>
      <li>Mostre a loja (estoque individual e idêntico) e as quantidades de cada categoria nos leilões.</li>
      <li>Sorteie quem tem a prioridade de abertura no 1º lote. Ela alterna a cada lote.</li>
    </ol>
  </section>
  <section class="panel">
    <h2>Disputas</h2>
    <div class="disputes">${c.disputes.map((d, i) => `<div class="dispute"><b>${i + 1}. ${esc(d.name)}</b><p>${esc(d.question)}</p>${d.priorities ? `<p class="prio">${esc(d.priorities)}</p>` : '<p class="subtle">Prioridades não preenchidas na Preparação.</p>'}</div>`).join('')}</div>
  </section>
  <section class="panel">
    <h2>Peças nos leilões · ${totalLots()} lotes</h2>
    ${stockChips()}
    <h2 class="mt">Prioridade de abertura do 1º lote</h2>
    <div class="row-actions">
      <button class="btn primary" data-act="drawPriority">🎲 Sortear</button>
      ${names().map((n, p) => `<button class="btn" data-act="setPriority" data-p="${p}">${esc(n)} começa</button>`).join('')}
    </div>
  </section>`;
}

/* ---------- 2. leilões (arena: lida de relance) ----------
   Layout fixo: jogador 1 à esquerda, carta e preço no meio, jogador 2 à direita.
   Os botões aparecem sempre na coluna de quem tem a vez, no mesmo lugar, para dar para operar sem ler. */
function viewAuction() {
  const s = g(), cur = s.current, total = totalLots();
  const recent = s.lots.slice(-8).reverse().map(l => `<li>${l.n}. ${CAT[l.cat].ico} ${CAT[l.cat].name} ${qBadge(l.q)}${l.name ? ' ' + esc(l.name) : ''} — ${l.result === 'sold' ? `<strong class="pc${l.winner}">${esc(names()[l.winner])}</strong> por ${money(l.price)}` : '<span class="subtle">ninguém abriu, saiu da partida</span>'}</li>`).join('');
  const recentBox = recent ? `<details class="panel"><summary>Lotes anteriores (${s.lots.length})</summary><ul class="recent">${recent}</ul></details>` : '';
  if (!cur && !remainingTotal()) {
    return `<section class="panel center">
      <p class="eyebrow">Fim dos leilões</p><h2>Todos os ${total} lotes já saíram</h2>
      <p>Próxima etapa: ${Math.round(cfg().finalSeconds / 60 * 10) / 10} min simultâneos para vender ao banco, comprar na loja e fechar os PCs.</p>
      <button class="btn primary big" data-act="openFinal">Abrir banco, loja e montagem →</button></section>${recentBox}`;
  }
  const keys = cur
    ? (cur.stage === 'opening' ? '<kbd>A</kbd> abre · <kbd>P</kbd> passa' : '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> lances · <kbd>V</kbd> vendido')
      + ' · <kbd>Espaço</kbd> cronômetro · <kbd>Z</kbd> desfazer'
    : '<kbd>Z</kbd> desfazer';
  return `<section class="arena ${cur ? 'live stage-' + cur.stage : 'drafting'}" id="arena">
    <header class="arena-top">
      <span class="lot-no">Lote <b>${s.lots.length + 1}</b> de ${total}</span>
      <div class="mini-stock" aria-label="Peças que ainda vão sair">${CATS.map(c => { const left = remaining(c.id); return `<span class="ms${left ? '' : ' out'}" title="${c.name}: ${left} ainda vão sair">${c.ico}<b>${left}</b></span>`; }).join('')}</div>
      <button class="btn sm ghost" data-act="undo" ${data.undo.length ? '' : 'disabled'}>↶ Desfazer</button>
    </header>
    <div class="arena-grid">
      ${arenaCol(0)}
      <div class="arena-center">${cur ? arenaCard(cur) : arenaDraft()}</div>
      ${arenaCol(1)}
    </div>
    <p class="keys">Teclado: ${keys}</p>
  </section>
  ${recentBox}
  ${!cur ? '<div class="row-actions end"><button class="btn ghost sm" data-act="openFinalEarly">Encerrar leilões antes do fim…</button></div>' : ''}`;
}

function ownedRow(p) {
  const pl = g().players[p];
  return `<div class="owned" aria-label="Peças de ${esc(names()[p])}">${CATS.map(c => {
    const ks = pl.cards.filter(k => k.cat === c.id);
    const best = ks.map(k => k.q).sort((a, b) => Q.indexOf(b) - Q.indexOf(a))[0];
    return `<span class="own ${best ? 'q-' + best : 'none'}" title="${c.name}: ${ks.length ? ks.map(k => QL[k.q]).join(', ') : 'nenhuma'}">${c.ico}${ks.length > 1 ? `<sup>${ks.length}</sup>` : ''}</span>`;
  }).join('')}</div>`;
}

function arenaCol(p) {
  const s = g(), cur = s.current, pl = s.players[p], P = names();
  const active = !!cur && cur.turn === p;
  const leader = cur?.stage === 'bidding' && cur.leader === p;
  const prio = !cur && priorityOf(s.lots.length) === p;
  let tag = '', body = '';
  if (prio) tag = '<span class="tag">abre o próximo</span>';
  if (cur?.stage === 'opening') {
    if (active) {
      const start = half(cur.cat, cur.q), can = pl.balance >= start;
      tag = '<span class="tag">vez</span>';
      body = `<button class="act act-go" data-act="open" ${can ? '' : 'disabled'}><small>Abre por</small>${money(start)}<kbd>A</kbd></button>
        ${can ? '' : '<p class="col-warn">Sem saldo para abrir</p>'}
        <button class="act act-pass" data-act="pass"><small>${cur.passed ? 'os dois passaram: carta sai' : 'passa a abertura'}</small>Passa<kbd>P</kbd></button>`;
    } else if (cur.passed) tag = '<span class="tag dim">passou</span>';
  } else if (cur?.stage === 'bidding') {
    if (leader) {
      tag = '<span class="tag lead">lidera</span>';
      body = `<div class="leading">Leva por <b>${money(cur.bid)}</b><br>se ${esc(P[other(p)])} desistir</div>`;
    } else {
      const step = cfg().step, min = cur.bid + step;
      tag = '<span class="tag">vez</span>';
      body = `${pl.balance < min ? '<p class="col-warn">Sem saldo para cobrir</p>' : ''}
        <div class="raise">${[1, 2, 5].map((k, i) => { const v = cur.bid + k * step; return `<button class="act act-bid" data-act="bid" data-v="${v}" ${v > pl.balance ? 'disabled' : ''}><small>+${money(k * step)}</small>${money(v)}<kbd>${i + 1}</kbd></button>`; }).join('')}</div>
        <form class="custom-bid" data-form="bid" novalidate><input id="customBid" type="number" inputmode="numeric" min="${min}" step="${step}" placeholder="Outro valor" aria-label="Outro valor de lance"><button class="btn sm">Lance</button></form>
        <p id="bidError" class="error" role="alert"></p>
        <button class="act act-sell" data-act="sell"><small>desistiu ou acabou o tempo</small>🔨 Vendido p/ ${esc(P[cur.leader])}<kbd>V</kbd></button>`;
    }
  }
  return `<article class="a-col p${p}${active ? ' active' : ''}${leader ? ' leader' : ''}${prio ? ' prio' : ''}">
    <header><strong>${esc(P[p])}</strong>${tag}</header>
    <div class="a-bal">${money(pl.balance)}</div>
    ${ownedRow(p)}
    <div class="a-actions">${body}</div>
  </article>`;
}

function arenaCard(cur) {
  const P = names(), start = half(cur.cat, cur.q);
  const price = cur.stage === 'opening'
    ? `<b>${money(start)}</b><span>lance inicial</span>`
    : `<b>${money(cur.bid)}</b><span>de <strong class="pc${cur.leader}">${esc(P[cur.leader])}</strong></span>`;
  const trail = cur.bids.length > 1 ? `<p class="trail">${cur.bids.map(b => `<span class="pc${b.p}">${money(b.v)}</span>`).join(' → ')}</p>` : '';
  return `<div class="a-card q-${cur.q}"><span class="a-ico" aria-hidden="true">${CAT[cur.cat].ico}</span><span class="a-cat">${CAT[cur.cat].name}</span>${qBadge(cur.q)}${cur.name ? `<span class="a-name">${esc(cur.name)}</span>` : ''}</div>
    <div class="a-price">${price}</div>
    <button class="a-timer" id="arenaTimer" data-act="timer" type="button"><span class="a-timer-v">${cfg().bidSeconds}</span></button>
    <small class="a-timer-hint" id="arenaTimerHint"></small>
    ${trail}
    <p class="a-meta">Valor-base ${money(base(cur.cat, cur.q))} · revenda ao banco ${money(start)}</p>
    ${cur.stage === 'opening' && !cur.passed ? '<button class="linkish" data-act="unreveal">Corrigir carta</button>' : ''}`;
}

function arenaDraft() {
  const s = g(), P = names(), last = s.lots[s.lots.length - 1];
  const lastHtml = !last ? '' : last.result === 'sold'
    ? `<div class="a-last">🔨 ${CAT[last.cat].ico} ${CAT[last.cat].name} ${qBadge(last.q)} → <b class="pc${last.winner}">${esc(P[last.winner])}</b> por <b>${money(last.price)}</b></div>`
    : `<div class="a-last">${CAT[last.cat].ico} ${CAT[last.cat].name} ${qBadge(last.q)} — ninguém abriu, saiu da partida</div>`;
  return `${lastHtml}
    <p class="a-ask">Qual carta saiu?</p>
    <div class="pick">${CATS.map(c => { const left = remaining(c.id); return `<div class="pick-row${left ? '' : ' out'}">
      <span class="pick-cat">${c.ico} ${c.name}<small>${left ? `faltam ${left}` : 'esgotado'}</small></span>
      ${Q.map(q => `<button class="pick-q q-${q}" data-act="reveal" data-cat="${c.id}" data-q="${q}" ${left ? '' : 'disabled'}>${QL[q]}<small><span class="pick-abre">abre </span>${money(half(c.id, q))}</small></button>`).join('')}
    </div>`; }).join('')}</div>
    <input id="draftName" class="a-model" maxlength="80" placeholder="Modelo da carta (opcional, antes de tocar)" value="${esc(draft.name)}" autocomplete="off" aria-label="Modelo da carta (opcional)">`;
}

/* ---------- 3. banco, loja e montagem ---------- */
function viewFinal() {
  const s = g(), P = names();
  const cols = s.players.map((pl, p) => {
    const miss = missing(p);
    const slots = CATS.map(c => {
      const own = pl.cards.filter(k => k.cat === c.id);
      return `<div class="slot${pl.build[c.id] ? '' : ' empty'}"><span>${c.ico} ${c.name}</span>
        <select data-build="${p}" data-cat="${c.id}" aria-label="${c.name} do PC de ${esc(P[p])}">
          <option value="">— vazio —</option>
          ${own.map(k => `<option value="${k.id}" ${pl.build[c.id] === k.id ? 'selected' : ''}>${QL[k.q]}${k.name ? ' · ' + esc(k.name) : ''}${k.source === 'loja' ? ' (loja)' : ''}</option>`).join('')}
        </select></div>`;
    }).join('');
    const cards = pl.cards.length ? pl.cards.map(k => `<li><span>${CAT[k.cat].ico} <b>${CAT[k.cat].name}</b> ${qBadge(k.q)} ${esc(k.name)} <small class="subtle">${k.source === 'loja' ? 'loja' : 'leilão'} · pagou ${money(k.paid)}${pl.build[k.cat] === k.id ? ' · no PC' : ''}</small></span>
        <button class="btn sm" data-act="sellBank" data-p="${p}" data-id="${k.id}">Vender +${money(half(k.cat, k.q))}</button></li>`).join('') : '<li class="subtle">Sem cartas.</li>';
    const shop = CATS.map(c => {
      const st = pl.shop[c.id];
      return ['ruim', 'normal'].filter(q => st[q] > 0 || q === 'ruim').map(q => {
        const price = base(c.id, q), ok = st[q] > 0 && pl.balance >= price;
        return `<li><span>${c.ico} ${c.name} ${qBadge(q)} <small class="subtle">${st[q]} no estoque</small></span><button class="btn sm" data-act="buyShop" data-p="${p}" data-cat="${c.id}" data-q="${q}" ${ok ? '' : 'disabled'}>Comprar ${money(price)}</button></li>`;
      }).join('');
    }).join('');
    return `<section class="panel col p${p}">
      <header class="col-head"><h2>${esc(P[p])}</h2><span class="balance sm">${money(pl.balance)}</span></header>
      <p class="${miss.length ? 'warn' : 'ok'}">${miss.length ? `Faltam: ${miss.map(id => CAT[id].name).join(', ')}` : '7 de 7 categorias + Placa-Mãe Mágica'}</p>
      <h3>PC montado</h3><div class="slots">${slots}</div>
      <details open><summary>Cartas · vender ao banco (${cfg().pct}% do valor-base)</summary><ul class="list">${cards}</ul></details>
      <details><summary>Loja de apoio (valor-base integral)</summary><ul class="list">${shop}</ul></details>
    </section>`;
  }).join('');
  return `<section class="panel"><p class="eyebrow">Etapa 3 · ${Math.round(cfg().finalSeconds / 6) / 10} min simultâneos</p><h2>Banco, loja e montagem</h2>
    <p>Confirme cada venda ou compra em voz alta antes de tocar. Sem trocas entre jogadores. Excedentes não contam no julgamento.</p></section>
    <div class="cols">${cols}</div>
    <div class="row-actions center"><button class="btn primary big" data-act="lock">🔒 Travar os dois PCs</button></div>`;
}

/* ---------- 4. julgamento ---------- */
function functional(p) { const s = g(); return !missing(p, s.locked.builds[p]).length && !s.viability[p].cond; }
function points() {
  const pts = [0, 0];
  g().judge.points.forEach(w => { if (w === 0 || w === 1) pts[w]++; });
  return pts;
}
function repairCost(p) {
  const s = g(), miss = missing(p, s.locked.builds[p]);
  let cost = 0;
  for (const cat of miss) {
    const st = s.players[p].shop[cat], opts = ['ruim', 'normal'].filter(q => st[q] > 0).map(q => base(cat, q));
    if (!opts.length) return null;
    cost += Math.min(...opts);
  }
  return cost + (Number(s.repairExtra[p]) || 0);
}
function viewJudging() {
  const s = g(), P = names(), L = s.locked;
  const summary = [0, 1].map(p => {
    const b = L.builds[p], miss = missing(p, b), ok = functional(p);
    return `<section class="panel col p${p}">
      <header class="col-head"><h2>${esc(P[p])}</h2><span class="status ${ok ? 'ok' : 'bad'}">${ok ? 'Funcional' : 'Inviável'}</span></header>
      <ul class="build">${CATS.map(c => { const k = b[c.id]; return `<li class="${k ? '' : 'missing'}"><span>${c.ico} ${c.name}</span>${k ? `${qBadge(k.q)} ${esc(k.name || '')}` : '<b>faltando</b>'}</li>`; }).join('')}<li><span>🟪 Placa-mãe</span>Mágica 4Gamers</li></ul>
      <p class="subtle">Saldo final: <strong>${money(L.balances[p])}</strong>${miss.length ? ` · faltam ${miss.length} categoria(s)` : ''}</p>
      <label class="check"><input type="checkbox" data-cond="${p}" ${s.viability[p].cond ? 'checked' : ''}> Inviável por fonte, refrigeração ou espaço</label>
      ${s.viability[p].cond ? `<label class="label">Motivo<input data-note="${p}" maxlength="140" value="${esc(s.viability[p].note)}" placeholder="Ex.: fonte não segura a GPU"></label>` : ''}
    </section>`;
  }).join('');
  const f = [functional(0), functional(1)];
  let body;
  if (f[0] && f[1]) body = viewDisputes();
  else if (f[0] !== f[1]) {
    const w = f[0] ? 0 : 1;
    body = `<section class="panel center"><p class="eyebrow">Só um PC funciona</p><h2>${esc(P[w])} vence as 3 disputas (3 a 0)</h2>
      <p>As configurações ainda podem ser apresentadas para explicar as decisões e a falha de montagem.</p>
      <button class="btn primary big" data-act="award3" data-p="${w}" data-mode="single">Confirmar 3 a 0 para ${esc(P[w])}</button></section>`;
  } else {
    const c = [repairCost(0), repairCost(1)];
    let sug = null, why = '';
    if (c[0] === null && c[1] === null) why = 'Nenhum dos dois é reparável com o catálogo da loja.';
    else if (c[0] === null || c[1] === null) { sug = c[0] === null ? 1 : 0; why = `Só a montagem de ${P[sug]} é reparável com a loja.`; }
    else if (c[0] !== c[1]) { sug = c[0] < c[1] ? 0 : 1; why = `Menor custo bruto de reparo: ${P[sug]}.`; }
    else why = 'Custos de reparo iguais.';
    if (sug === null) {
      if (L.balances[0] !== L.balances[1]) { sug = L.balances[0] > L.balances[1] ? 0 : 1; why += ` Desempate por saldo: ${P[sug]} tem mais dinheiro.`; }
      else why += ' Saldos iguais: Fellipe decide e explica.';
    }
    body = `<section class="panel"><p class="eyebrow">Os dois PCs são inviáveis · regra provisória</p><h2>Desempate de montagem</h2>
      <p>Compara o menor custo bruto para tornar cada PC funcional usando só a loja (sem descontar saldo nem revenda). É só um cálculo: a loja não reabre.</p>
      <div class="cols">${[0, 1].map(p => `<div class="repair"><b>${esc(P[p])}</b><span>${c[p] === null ? 'Irreparável com a loja' : money(c[p])}</span>
        <small class="subtle">Peças faltantes pela opção mais barata disponível no estoque individual${s.viability[p].cond ? ' + ajuste das condições' : ''}.</small>
        ${s.viability[p].cond ? `<label class="label">Custo para corrigir a condição (R$)<input type="number" min="0" step="100" data-extra="${p}" value="${s.repairExtra[p] || 0}"></label>` : ''}</div>`).join('')}</div>
      <p class="notice">${esc(why)}</p>
      <div class="row-actions">${[0, 1].map(p => `<button class="btn ${sug === p ? 'primary' : ''}" data-act="award3" data-p="${p}" data-mode="repair">${esc(P[p])} vence por desempate de montagem</button>`).join('')}</div></section>`;
  }
  return `<div class="cols">${summary}</div>${body}`;
}

function viewDisputes() {
  const s = g(), P = names(), j = s.judge, L = s.locked;
  if (j.first === null) return `<section class="panel center"><p class="eyebrow">Etapa 4 · Julgamento</p><h2>Quem defende primeiro em ${esc(cfg().disputes[0].name)}?</h2>
    <p>A ordem alterna nas disputas seguintes. Cada defesa tem até ${cfg().defenseSeconds} s.</p>
    <div class="row-actions center"><button class="btn primary" data-act="drawFirst">🎲 Sortear</button>${P.map((n, p) => `<button class="btn" data-act="setFirst" data-p="${p}">${esc(n)} primeiro</button>`).join('')}</div></section>`;
  const tie = L.balances[0] === L.balances[1] ? 'Saldos iguais: Fellipe dá o voto decisivo e explica.' : `Sem superioridade técnica: ${P[L.balances[0] > L.balances[1] ? 0 : 1]} vence pelo saldo (${money(Math.max(...L.balances))} × ${money(Math.min(...L.balances))}).`;
  const pts = points();
  const cards = cfg().disputes.map((d, i) => {
    const a = (j.first + i) % 2, b = other(a), w = j.points[i];
    return `<article class="panel dispute-live${w !== null ? ' decided' : ''}">
      <p class="eyebrow">Disputa ${i + 1} de 3</p><h2>${esc(d.name)}</h2><p>${esc(d.question)}</p>
      ${d.priorities ? `<p class="prio">${esc(d.priorities)}</p>` : ''}
      <div class="row-actions">${[a, b].map((p, k) => `<button class="btn" data-act="defense" data-p="${p}" data-i="${i}">${k + 1}º · Defesa de ${esc(P[p])} (${cfg().defenseSeconds} s)</button>`).join('')}</div>
      <p class="label">Ponto da disputa</p>
      <div class="row-actions">${[0, 1].map(p => `<button class="btn point${w === p ? ' on' : ''}" data-act="point" data-i="${i}" data-p="${p}" aria-pressed="${w === p}">🏆 ${esc(P[p])}</button>`).join('')}</div>
    </article>`;
  }).join('');
  const all = j.points.every(w => w !== null);
  return `<section class="panel"><p class="eyebrow">Etapa 4 · Julgamento</p><h2>Placar ${pts[0]} × ${pts[1]}</h2>
    <p>Ordem de análise: <strong>funcionamento → adequação à disputa → limitações relevantes → resultado</strong>. Não invente FPS nem percentuais.</p>
    <p class="notice">${esc(tie)}</p></section>
    ${cards}
    ${all ? '<div class="row-actions center"><button class="btn primary big" data-act="finish">Ver resultado →</button></div>' : '<p class="subtle center">Apresente as três disputas mesmo que alguém já tenha 2 pontos.</p>'}`;
}

/* ---------- 5. resultado ---------- */
function viewDone() {
  const s = g(), P = names(), pts = points(), w = pts[0] > pts[1] ? 0 : 1;
  const why = s.judge.mode === 'single' ? 'Único PC funcional.' : s.judge.mode === 'repair' ? 'Vitória por desempate de montagem (os dois PCs eram inviáveis).' : 'Decidido nas três disputas.';
  return `<section class="panel winner">
    <p class="eyebrow">Resultado</p><h2>🏆 ${esc(P[w])} vence o Leilão das Peças!</h2>
    <p class="score-final">${pts[0]} × ${pts[1]}</p><p>${esc(why)}</p>
    <ol class="steps">${cfg().disputes.map((d, i) => `<li>${esc(d.name)}: <strong>${s.judge.points[i] === null ? '—' : esc(P[s.judge.points[i]])}</strong></li>`).join('')}</ol>
    <div class="row-actions center"><button class="btn" data-act="reopenJudging">Voltar ao julgamento</button><button class="btn primary" data-act="newGame">Nova partida</button></div>
  </section>`;
}

/* ---------- ações ---------- */
const actions = {
  drawPriority() { const p = Math.random() < .5 ? 0 : 1; mutate(() => { g().priority = p; g().phase = 'auction'; log(`Sorteio: ${names()[p]} tem a prioridade do 1º lote.`); }); },
  setPriority(el) { const p = +el.dataset.p; mutate(() => { g().priority = p; g().phase = 'auction'; log(`${names()[p]} tem a prioridade do 1º lote (definido pela mesa).`); }); },
  reveal(el) {
    const cat = el.dataset.cat, q = el.dataset.q;
    if (!CAT[cat] || !QL[q] || !remaining(cat)) return;
    const p = priorityOf(g().lots.length);
    // o cronômetro fica parado: o apresentador anuncia a carta e toca para valer
    bidTimer(p, false);
    mutate(() => { g().current = { cat, q, name: draft.name.trim(), stage: 'opening', turn: p, passed: false, bids: [] }; });
    draft.name = '';
  },
  unreveal() { const c = g().current; draft.name = c.name; timerStop(); mutate(() => { g().current = null; }); },
  timer: toggleTimer,
  undo: doUndo,
  open() {
    const s = g(), c = s.current, p = c.turn, v = half(c.cat, c.q);
    if (s.players[p].balance < v) return;
    mutate(() => { Object.assign(c, { stage: 'bidding', leader: p, bid: v, turn: other(p) }); c.bids.push({ p, v }); });
    bidTimer(other(p));
  },
  pass() {
    const c = g().current;
    if (!c.passed) { mutate(() => { c.passed = true; c.turn = other(c.turn); }); bidTimer(c.turn); return; }
    mutate(() => { const s = g(); s.lots.push({ n: s.lots.length + 1, cat: c.cat, q: c.q, name: c.name, result: 'discarded' }); log(`Lote ${s.lots.length}: ${cardLabel(c)} — os dois passaram; carta saiu da partida.`); s.current = null; });
    draft.name = ''; timerStop(); render();
  },
  bid(el) { placeBid(+el.dataset.v); },
  sell() {
    const c = g().current;
    mutate(() => {
      const s = g(), p = c.leader;
      s.players[p].balance -= c.bid;
      const card = { id: s.nextId++, cat: c.cat, q: c.q, name: c.name, paid: c.bid, source: 'leilao', lot: s.lots.length + 1 };
      giveCard(p, card);
      s.lots.push({ n: s.lots.length + 1, cat: c.cat, q: c.q, name: c.name, result: 'sold', winner: p, price: c.bid });
      log(`Lote ${s.lots.length}: ${cardLabel(c)} vendido para ${names()[p]} por ${money(c.bid)}.`);
      s.current = null;
    });
    draft.name = ''; timerStop(); render();
  },
  async openFinalEarly() {
    if (!await ask(`Ainda faltam ${remainingTotal()} lote(s). Encerrar os leilões e abrir a etapa final?`, 'Encerrar leilões')) return;
    actions.openFinal();
  },
  openFinal() {
    mutate(() => { g().phase = 'final'; g().current = null; log('Leilões encerrados. Banco, loja e montagem abertos.'); });
    timerSet('final', cfg().finalSeconds, 'Banco, loja e montagem', 'Tempo simultâneo para os dois jogadores', 'Tempo encerrado: trave os PCs.', false);
  },
  sellBank(el) {
    const p = +el.dataset.p, id = +el.dataset.id, k = findCard(p, id);
    if (!k) return;
    mutate(() => {
      const pl = g().players[p], v = half(k.cat, k.q);
      pl.cards = pl.cards.filter(c => c.id !== id);
      if (pl.build[k.cat] === id) { const alt = pl.cards.find(c => c.cat === k.cat); pl.build[k.cat] = alt ? alt.id : null; }
      pl.balance += v;
      log(`${names()[p]} vendeu ao banco ${cardLabel(k)} por ${money(v)}.`);
    });
  },
  buyShop(el) {
    const p = +el.dataset.p, cat = el.dataset.cat, q = el.dataset.q, price = base(cat, q), pl = g().players[p];
    if (pl.shop[cat][q] <= 0 || pl.balance < price) return;
    mutate(() => {
      const s = g(), pl2 = s.players[p];
      pl2.balance -= price; pl2.shop[cat][q]--;
      giveCard(p, { id: s.nextId++, cat, q, name: '', paid: price, source: 'loja' });
      log(`${names()[p]} comprou na loja ${CAT[cat].name} ${QL[q]} por ${money(price)}.`);
    });
  },
  async lock() {
    const miss = [0, 1].map(p => missing(p)).map((m, p) => m.length ? `${names()[p]}: falta ${m.map(id => CAT[id].name).join(', ')}` : '').filter(Boolean);
    if (!await ask(`Travar os dois PCs ao mesmo tempo? Depois disso não dá para comprar, vender nem trocar.${miss.length ? ' Atenção — ' + miss.join(' · ') + '.' : ''}`, 'Travar PCs')) return;
    mutate(() => {
      const s = g();
      s.locked = { builds: s.players.map(pl => Object.fromEntries(CATS.map(c => [c.id, pl.build[c.id] ? clone(pl.cards.find(k => k.id === pl.build[c.id])) : null]))), balances: s.players.map(pl => pl.balance) };
      s.phase = 'judging';
      log(`PCs travados. Saldos: ${names()[0]} ${money(s.locked.balances[0])} · ${names()[1]} ${money(s.locked.balances[1])}.`);
    });
    timerStop(); render();
  },
  drawFirst() { const p = Math.random() < .5 ? 0 : 1; mutate(() => { g().judge.first = p; log(`Sorteio: ${names()[p]} defende primeiro.`); }); },
  setFirst(el) { const p = +el.dataset.p; mutate(() => { g().judge.first = p; }); },
  defense(el) { const p = +el.dataset.p, d = cfg().disputes[+el.dataset.i]; timerSet('defense', cfg().defenseSeconds, `Defesa de ${names()[p]}`, d.name, 'Tempo da defesa encerrado.', true); },
  point(el) {
    const i = +el.dataset.i, p = +el.dataset.p;
    mutate(() => { const j = g().judge; j.points[i] = j.points[i] === p ? null : p; j.mode = 'disputes'; if (j.points[i] !== null) log(`${cfg().disputes[i].name}: ponto para ${names()[p]}.`); });
  },
  award3(el) {
    const p = +el.dataset.p, mode = el.dataset.mode;
    mutate(() => { const j = g().judge; j.points = [p, p, p]; j.mode = mode; g().phase = 'done'; log(`${names()[p]} vence por 3 a 0 (${mode === 'single' ? 'único PC funcional' : 'desempate de montagem'}).`); });
    timerStop(); render();
  },
  finish() { mutate(() => { g().phase = 'done'; const pts = points(); log(`Fim: ${names()[0]} ${pts[0]} × ${pts[1]} ${names()[1]}.`); }); timerStop(); render(); },
  reopenJudging() { mutate(() => { g().phase = 'judging'; if (g().judge.mode !== 'disputes') { g().judge.points = [null, null, null]; g().judge.mode = null; } }); },
  async newGame() {
    if (!await ask('Começar uma nova partida com a mesma configuração? A partida atual será apagada (baixe um backup se quiser guardar).', 'Nova partida')) return;
    resetGame();
  },
};
function resetGame() { data.game = newGame(cfg()); data.undo = []; draft = { name: '' }; timerStop(); save(); render(); }

function placeBid(v) {
  const s = g(), c = s.current, p = c.turn, step = cfg().step, err = $('bidError');
  const fail = msg => { if (err) err.textContent = msg; };
  if (!Number.isInteger(v) || v % step) return fail(`O lance precisa ser múltiplo de ${money(step)}.`);
  if (v < c.bid + step) return fail(`O lance mínimo agora é ${money(c.bid + step)}.`);
  if (v > s.players[p].balance) return fail(`${names()[p]} só tem ${money(s.players[p].balance)}. Lance ignorado — o prazo não reinicia.`);
  mutate(() => { c.bids.push({ p, v }); Object.assign(c, { bid: v, leader: p, turn: other(p) }); });
  bidTimer(other(p));
}

$('phaseView').addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el);
});
$('phaseView').addEventListener('submit', e => {
  if (e.target.dataset.form !== 'bid') return;
  e.preventDefault();
  placeBid(Number($('customBid').value));
});
$('phaseView').addEventListener('input', e => {
  if (e.target.id === 'draftName') draft.name = e.target.value;
});
$('phaseView').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.build !== undefined) {
    const p = +t.dataset.build, cat = t.dataset.cat;
    mutate(() => { g().players[p].build[cat] = t.value ? +t.value : null; });
  } else if (t.dataset.cond !== undefined) {
    const p = +t.dataset.cond;
    mutate(() => { g().viability[p].cond = t.checked; log(`${names()[p]}: ${t.checked ? 'marcado como inviável por condição' : 'condição de inviabilidade removida'}.`); });
  } else if (t.dataset.note !== undefined) {
    g().viability[+t.dataset.note].note = t.value.slice(0, 140); save();
  } else if (t.dataset.extra !== undefined) {
    const v = Math.max(0, Math.round(Number(t.value) || 0));
    mutate(() => { g().repairExtra[+t.dataset.extra] = v; });
  }
});
function doUndo() {
  if (!data.undo.length) return;
  data.game = JSON.parse(data.undo.pop());
  const c = g().current;
  if (g().phase === 'auction' && c) bidTimer(c.turn, false); else if (g().phase !== 'final') timerStop();
  save(); render();
}
$('undo').onclick = doUndo;

/* atalhos de teclado da arena (só no Jogo, durante os leilões, fora de campos de texto) */
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.altKey || e.metaKey || e.repeat) return;
  if ($('playView').hidden || $('confirmDialog').open || g().phase !== 'auction') return;
  const t = e.target;
  if (t.closest?.('input,textarea,select')) return;
  const k = e.key.toLowerCase();
  if (k === 'z') { e.preventDefault(); doUndo(); return; }
  if (e.ctrlKey) return;
  if (e.key === ' ') { e.preventDefault(); if (t instanceof HTMLButtonElement) t.blur(); toggleTimer(); return; }
  const arena = $('arena');
  if (!arena) return;
  let btn = null;
  if (k === 'a') btn = arena.querySelector('[data-act="open"]');
  else if (k === 'p') btn = arena.querySelector('[data-act="pass"]');
  else if (k === 'v') btn = arena.querySelector('[data-act="sell"]');
  else if (/^[1-3]$/.test(k)) btn = arena.querySelectorAll('.raise [data-act="bid"]')[+k - 1];
  if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
});

/* ---------- preparação ---------- */
function fillSettings(c) {
  $('player0').value = c.players[0]; $('player1').value = c.players[1];
  ['budget', 'step', 'pct', 'bidSeconds', 'finalSeconds', 'defenseSeconds'].forEach(k => { $(k).value = c[k]; });
  const num = (cat, field, v, extra = '') => `<input type="number" min="0" step="${field === 'lots' || field.startsWith('shop') ? 1 : 100}" data-cat="${cat}" data-field="${field}" value="${v}" ${extra} aria-label="${CAT[cat].name} ${field}">`;
  $('priceTable').innerHTML = `<thead><tr><th>Categoria</th><th>Ruim</th><th>Normal</th><th>Bom</th><th>Lotes</th><th>Loja Ruim</th><th>Loja Normal</th></tr></thead><tbody>${
    CATS.map(cat => { const k = c.cats[cat.id]; return `<tr><th>${cat.ico} ${cat.name}</th>${Q.map(q => `<td>${num(cat.id, 'price-' + q, k.prices[q])}</td>`).join('')}<td>${num(cat.id, 'lots', k.lots, 'max="99"')}</td><td>${num(cat.id, 'shopRuim', k.shopRuim, 'max="9"')}</td><td>${num(cat.id, 'shopNormal', k.shopNormal, 'max="9"')}</td></tr>`; }).join('')}</tbody>`;
  $('disputeFields').innerHTML = c.disputes.map((d, i) => `<fieldset><legend>Disputa ${i + 1}</legend>
    <label>Nome<input id="dName${i}" maxlength="60" value="${esc(d.name)}" required></label>
    <label>Pergunta que decide o ponto<input id="dQuestion${i}" maxlength="200" value="${esc(d.question)}"></label>
    <label>Prioridades anunciadas (jogos, resolução, qualidade, uso…)<textarea id="dPrio${i}" rows="2" maxlength="500">${esc(d.priorities)}</textarea></label></fieldset>`).join('');
  updateTotals();
}
function readSettings() {
  const n = id => Math.round(Number($(id).value));
  const c = {
    players: [$('player0').value.trim(), $('player1').value.trim()],
    budget: n('budget'), step: n('step'), pct: n('pct'), bidSeconds: n('bidSeconds'), finalSeconds: n('finalSeconds'), defenseSeconds: n('defenseSeconds'),
    cats: {}, disputes: [0, 1, 2].map(i => ({ name: $(`dName${i}`).value.trim(), question: $(`dQuestion${i}`).value.trim(), priorities: $(`dPrio${i}`).value.trim() })),
  };
  CATS.forEach(cat => {
    const v = f => Math.round(Number(document.querySelector(`[data-cat="${cat.id}"][data-field="${f}"]`).value));
    c.cats[cat.id] = { prices: Object.fromEntries(Q.map(q => [q, v('price-' + q)])), lots: v('lots'), shopRuim: v('shopRuim'), shopNormal: v('shopNormal') };
  });
  return c;
}
function updateTotals() {
  try {
    const c = readSettings();
    const tot = q => CATS.reduce((s, cat) => s + c.cats[cat.id].prices[q], 0);
    const lots = CATS.reduce((s, cat) => s + c.cats[cat.id].lots, 0);
    $('priceTotals').innerHTML = `PC completo: Ruim <b>${money(tot('ruim'))}</b> · Normal <b>${money(tot('normal'))}</b> · Bom <b>${money(tot('bom'))}</b> · Lotes no leilão: <b>${lots}</b> · Kit Ruim da loja: <b>${money(tot('ruim'))}</b>`;
  } catch { /* formulário ainda montando */ }
}
$('priceTable').addEventListener('input', updateTotals);
$('settings').onsubmit = async e => {
  e.preventDefault();
  let c;
  try { c = validConfig(readSettings()); } catch (err) { alert(err.message); return; }
  if (c.disputes.some(d => !d.name)) { alert('Dê um nome para as 3 disputas.'); return; }
  const started = g().phase !== 'setup' || g().lots.length;
  if (started && !await ask('Regras e preços não mudam no meio da partida. Salvar vai reiniciar a partida atual.', 'Salvar e reiniciar')) return;
  data.config = c; resetGame(); location.hash = '#jogo';
};
$('restoreDefaults').onclick = () => fillSettings(clone(DEFAULTS));
$('resetGame').onclick = async () => { if (await ask('Apagar a partida atual e voltar para a abertura? A configuração é mantida.', 'Reiniciar partida')) { resetGame(); location.hash = '#jogo'; } };
$('exportData').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ formato: FORMAT, versao: VERSION, data: { config: data.config, game: data.game } }, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `leilao-das-pecas-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('importData').onchange = async e => {
  try {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 3e6) throw Error('Arquivo muito grande.');
    const raw = JSON.parse(await file.text());
    if (raw.formato !== FORMAT || raw.versao !== VERSION) throw Error('Use um backup do Leilão das Peças (versão 2).');
    const next = load(raw.data);
    if (!await ask('Substituir a partida e a configuração atuais pelo backup?', 'Importar')) return;
    data = next; timerStop(); save(); fillSettings(cfg()); render(); location.hash = '#jogo';
  } catch (err) { alert(err.message); } finally { e.target.value = ''; }
};

/* ---------- subpáginas (#jogo / #preparacao) ---------- */
const navLinks = document.querySelectorAll('.g-nav [data-view]');
function page(mode) {
  $('playView').hidden = mode !== 'play'; $('editView').hidden = mode !== 'edit';
  navLinks.forEach(a => a.dataset.view === mode ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (mode === 'edit') fillSettings(cfg());
}
function route() {
  if (location.hash === '#regras') { location.replace('regras.html'); return; }
  page(location.hash === '#preparacao' ? 'edit' : 'play');
}
if (g().phase === 'auction' && g().current) bidTimer(g().current.turn, false);
if (g().phase === 'final') timerSet('final', cfg().finalSeconds, 'Banco, loja e montagem', 'Tempo simultâneo para os dois jogadores', 'Tempo encerrado: trave os PCs.', false);
save(); render(); route();
addEventListener('hashchange', route);
})();
