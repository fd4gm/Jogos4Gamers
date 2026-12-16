/* X1 da Sorte · painel do narrador (Jogo + Preparação) */
(() => {
  'use strict';
  const STORAGE_KEY = 'x1-da-sorte-narrador-v1';
  const LEVELS = ['Ruim', 'Mediano', 'Bom'];
  const EXAMPLE = {
    titulo: 'X1 da Sorte',
    jogadores: ['Rodrigo', 'Marcos'],
    rodadas: [
      {
        categoria: 'Processadores',
        opcoes: [
          [
            {peca: 'AMD Ryzen 7 9800X3D', nivel: 'Bom'},
            {peca: 'Intel Core i3-2100', nivel: 'Ruim'},
            {peca: 'Intel Core i5-10400F', nivel: 'Mediano'}
          ],
          [
            {peca: 'Intel Core i5-750', nivel: 'Ruim'},
            {peca: 'AMD Ryzen 5 5600X', nivel: 'Mediano'},
            {peca: 'AMD Ryzen 9 9950X3D', nivel: 'Bom'}
          ]
        ]
      },
      {
        categoria: 'Placas de vídeo',
        opcoes: [
          [
            {peca: 'RTX 3060 12 GB', nivel: 'Mediano'},
            {peca: 'RTX 5090 32 GB', nivel: 'Bom'},
            {peca: 'GTX 1650 4 GB', nivel: 'Ruim'}
          ],
          [
            {peca: 'RTX 5070 12 GB', nivel: 'Bom'},
            {peca: 'GT 710 2 GB', nivel: 'Ruim'},
            {peca: 'GTX 1050 Ti 4 GB', nivel: 'Mediano'}
          ]
        ]
      },
      {
        categoria: 'Memória RAM',
        opcoes: [
          [
            {peca: '4 GB DDR3-1333 (1×4 GB)', nivel: 'Ruim'},
            {peca: '32 GB DDR5-6000 (2×16 GB)', nivel: 'Bom'},
            {peca: '16 GB DDR4-3200 (2×8 GB)', nivel: 'Mediano'}
          ],
          [
            {peca: '64 GB DDR5-6000 (2×32 GB)', nivel: 'Bom'},
            {peca: '16 GB DDR4-3200 (2×8 GB)', nivel: 'Mediano'},
            {peca: '8 GB DDR4-2666 (1×8 GB)', nivel: 'Ruim'}
          ]
        ]
      }
    ]
  };
  const $ = id => document.getElementById(id);
  const copy = value => JSON.parse(JSON.stringify(value));
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const icon = name => {
    const paths = {
      eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
      eyeOff: '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16.4 16.4 0 0 1-3.1 3.8M6 6.2C3.5 7.9 2 12 2 12s3.6 7 10 7a10.6 10.6 0 0 0 4.4-.9"/><path d="M9.9 9.8a3 3 0 0 0 4.3 4.3"/>',
      lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/>'
    };
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.info}</svg>`;
  };

  let game = copy(EXAMPLE);
  let selected = game.rodadas.map(() => [null, null]);
  let currentRound = 0;
  let visibleAll = false; // Por segurança, sempre volta oculto ao abrir/recarregar.
  let page = 'play';
  let toastTimeout;
  let saveOk = true;

  function normalizeLevel(value, where) {
    const txt = String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const result = LEVELS.find(v => v.toLowerCase() === txt);
    if (!result) throw new Error(`${where}: nível inválido. Use Ruim, Mediano ou Bom.`);
    return result;
  }
  function normalizeData(raw, allowDraft = false) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('O JSON precisa conter um objeto de jogo.');
    const rawPlayers = raw.jogadores ?? raw.players;
    const rawRounds = raw.rodadas ?? raw.rounds;
    if (!Array.isArray(rawPlayers) || rawPlayers.length !== 2) throw new Error('É necessário ter exatamente dois jogadores em "jogadores".');
    if (!Array.isArray(rawRounds) || rawRounds.length < 1 || rawRounds.length > 20) throw new Error('Inclua de 1 a 20 rodadas em "rodadas".');
    const players = rawPlayers.map((v, i) => {
      if (typeof v !== 'string' || (!allowDraft && !v.trim())) throw new Error(`O nome do jogador ${i+1} está vazio.`);
      return v.trim().slice(0,60);
    });
    const rounds = rawRounds.map((r, ri) => {
      if (!r || typeof r !== 'object') throw new Error(`Rodada ${ri+1}: formato incorreto.`);
      const category = r.categoria ?? r.category ?? r.name;
      const opts = r.opcoes ?? r.options ?? r.items;
      if (typeof category !== 'string' || (!allowDraft && !category.trim())) throw new Error(`Rodada ${ri+1}: falta "categoria".`);
      if (!Array.isArray(opts) || opts.length !== 2) throw new Error(`Rodada ${ri+1}: "opcoes" deve ter duas listas (uma por jogador).`);
      const options = opts.map((playerOpts, pi) => {
        if (!Array.isArray(playerOpts) || playerOpts.length !== 3) throw new Error(`Rodada ${ri+1}, ${players[pi]}: inclua exatamente três peças.`);
        return playerOpts.map((o, ni) => {
          if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error(`Rodada ${ri+1}, ${players[pi]}, número ${ni+1}: peça inválida.`);
          const piece = o.peca ?? o.name ?? o.modelo;
          if (typeof piece !== 'string') throw new Error(`Rodada ${ri+1}, ${players[pi]}, número ${ni+1}: falta "peca".`);
          return {
            peca: piece.slice(0,220),
            nivel: normalizeLevel(o.nivel ?? o.level, `Rodada ${ri+1}, ${players[pi]}, nº ${ni+1}`)
          };
        });
      });
      return { categoria: category.trim().slice(0,90), opcoes: options };
    });
    return { titulo: String(raw.titulo ?? raw.title ?? 'X1 da Sorte').slice(0,90), jogadores: players, rodadas: rounds };
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      game = normalizeData(saved.game, true);
      selected = game.rodadas.map((_, i) => {
        const s = saved.selected && saved.selected[i];
        return [0,1].map(p => Number.isInteger(s?.[p]) && s[p] >= 0 && s[p] < 3 ? s[p] : null);
      });
      currentRound = Number.isInteger(saved.currentRound) ? Math.max(0, Math.min(saved.currentRound, game.rodadas.length-1)) : 0;
    } catch (err) {
      console.warn('Não foi possível recuperar os dados salvos:', err);
      game = copy(EXAMPLE);
      selected = game.rodadas.map(() => [null, null]);
      currentRound = 0;
    }
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({game, selected, currentRound}));
      if (!saveOk) {
        $('saveStatus').classList.remove('problem');
        $('saveStatus').querySelector('span').textContent = 'Salvo neste aparelho';
      }
      saveOk = true;
    } catch (err) {
      saveOk = false;
      $('saveStatus').classList.add('problem');
      $('saveStatus').querySelector('span').textContent = 'Sem salvamento local';
    }
  }
  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { el.hidden = true; }, 3700);
  }
  function roundTabs(target, editable=false) {
    target.innerHTML = game.rodadas.map((r, i) => `
      <button type="button" class="round-btn ${i===currentRound?'active':''}" data-round="${i}" aria-current="${i===currentRound?'step':'false'}">
        <span class="round-num">${i+1}</span><span class="round-label">${escapeHTML(r.categoria || `Rodada ${i+1}`)}</span>
      </button>`).join('');
  }
  function renderTitle() {
    $('brandTitle').textContent = game.titulo || 'X1 da Sorte';
    document.title = `${game.titulo || 'X1 da Sorte'} · ${page === 'edit' ? 'Preparação' : 'Jogo'}`;
  }
  function renderPlay() {
    const round = game.rodadas[currentRound];
    renderTitle();
    $('roundEyebrow').textContent = `RODADA ${currentRound+1} DE ${game.rodadas.length}`;
    $('roundTitle').textContent = round.categoria || `Rodada ${currentRound+1}`;
    $('eyeButton').classList.toggle('on', visibleAll);
    $('eyeButton').setAttribute('aria-pressed', String(visibleAll));
    $('eyeButton').innerHTML = `${icon(visibleAll ? 'eyeOff' : 'eye')} ${visibleAll ? 'Ocultar todas' : 'Revelar todas'}`;
    roundTabs($('playRounds'));
    $('playPlayers').innerHTML = game.jogadores.map((name, playerIndex) => {
      const selection = selected[currentRound][playerIndex];
      const cards = round.opcoes[playerIndex].map((piece, number) => {
        const chosen = selection === number;
        const revealed = visibleAll || chosen;
        const pieceName = piece.peca.trim() || '(Peça ainda não cadastrada)';
        return `<button type="button" class="piece ${chosen ? 'selected' : ''} ${revealed ? 'revealed' : ''}"
                data-pick="${playerIndex}:${number}" aria-pressed="${chosen}" aria-label="${escapeHTML(name)}: número ${number+1}, ${chosen ? 'selecionado; toque para desfazer' : 'toque para selecionar e revelar'}">
          <span class="piece-num">${number+1}</span>
          <span class="piece-body"><span class="piece-name">${revealed ? escapeHTML(pieceName) : 'Peça oculta'}</span>
          <span class="piece-help">${chosen ? 'Escolha revelada • toque para desfazer' : (revealed ? 'Toque para escolher esta peça' : 'Toque para escolher e revelar')}</span></span>
          <span class="piece-right">${revealed ? `<span class="level ${piece.nivel}">${piece.nivel}</span>` : icon('lock')}</span>
        </button>`;
      }).join('');
      return `<article class="player"><div class="player-top"><div class="player-id"><span class="avatar">${playerIndex === 0 ? 'A' : 'B'}</span><span class="player-name">${escapeHTML(name)}</span></div><span class="choice-caption">Escolha 1 número</span></div>
        <div class="card-list">${cards}</div>
        <div class="player-foot">${selection===null ? `${icon('lock')} Nenhum número escolhido` : `${icon('check')} Selecionado: <strong>número ${selection+1}</strong>`}</div>
      </article>`;
    }).join('');
    $('previousRound').disabled = currentRound === 0;
    $('nextRound').innerHTML = currentRound === game.rodadas.length - 1 ? `Ver PCs montados →` : `Próxima rodada →`;
    renderSummary();
  }
  function renderSummary() {
    const total = game.rodadas.length * 2;
    const completed = selected.reduce((count, round) => count + round.filter(n => n !== null).length, 0);
    $('summaryCount').textContent = `${completed}/${total}`;
    $('summaryContent').innerHTML = game.jogadores.map((name,p) => `<div class="summary-person"><h3>${escapeHTML(name)}</h3>${game.rodadas.map((r,ri) => {
      const picked = selected[ri][p];
      const piece = picked === null ? null : r.opcoes[p][picked];
      return `<div class="summary-item"><div class="summary-cat">${escapeHTML(r.categoria || `Rodada ${ri+1}`)}</div>
      <div class="summary-value ${piece?'':'summary-empty'}">${piece ? escapeHTML(piece.peca || 'Peça não cadastrada') : 'Ainda não escolheu'}</div></div>`;
    }).join('')}</div>`).join('');
  }
  function renderEditor() {
    $('gameFields').innerHTML = `<label><span class="form-label">Nome do jogo</span><input class="field" type="text" maxlength="90" data-field="title" value="${escapeHTML(game.titulo)}"></label>
      ${game.jogadores.map((n,p) => `<label><span class="form-label">Jogador ${p+1}</span><input class="field" type="text" maxlength="60" data-field="player:${p}" value="${escapeHTML(n)}"></label>`).join('')}`;
    roundTabs($('editRounds'),true);
    const r = game.rodadas[currentRound];
    $('editRoundForm').innerHTML = `<div class="round-edit-head"><label class="field-wrap"><span class="form-label">Categoria / nome da rodada ${currentRound+1}</span><input class="field" type="text" maxlength="90" data-field="category" value="${escapeHTML(r.categoria)}"></label></div>
      <div class="editor-players">${game.jogadores.map((name,p) => `<div class="editor-player"><h3>${escapeHTML(name || `Jogador ${p+1}`)}</h3>${r.opcoes[p].map((piece,n) => `
        <div class="item-edit"><div class="item-edit-label">Número ${n+1}</div><div class="item-edit-row">
        <input class="field" type="text" maxlength="220" aria-label="Peça ${n+1} de ${escapeHTML(name)}" placeholder="Modelo exato da peça" data-field="piece:${p}:${n}" value="${escapeHTML(piece.peca)}">
        <select class="select" aria-label="Nível da peça ${n+1} de ${escapeHTML(name)}" data-field="level:${p}:${n}">${LEVELS.map(v => `<option value="${v}" ${piece.nivel===v?'selected':''}>${v}</option>`).join('')}</select>
        </div></div>`).join('')}</div>`).join('')}</div>`;
    $('deleteRoundButton').disabled = game.rodadas.length <= 1;
    $('addRoundButton').disabled = game.rodadas.length >= 20;
  }
  function setRound(i) {
    if (!Number.isInteger(i) || i < 0 || i >= game.rodadas.length) return;
    currentRound = i;
    visibleAll = false;
    save();
    if (page === 'play') renderPlay(); else renderEditor();
  }
  const navLinks = document.querySelectorAll('.g-nav [data-view]');
  function switchPage(next) {
    page = next;
    visibleAll = false;
    $('playView').hidden = next !== 'play';
    $('editView').hidden = next !== 'edit';
    navLinks.forEach(a => a.dataset.view === next ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (next === 'play') renderPlay(); else { renderEditor(); renderTitle(); }
    window.scrollTo({top:0,behavior:'instant'});
  }
  // Jogo e Preparação ficam na mesma página (compartilham o estado salvo) e são escolhidos pelo hash.
  function route() {
    if (location.hash === '#regras' || location.hash === '#manual') { location.replace('regras.html'); return; }
    switchPage(location.hash === '#preparacao' ? 'edit' : 'play');
  }
  function setPick(player, number) {
    const prior = selected[currentRound][player];
    selected[currentRound][player] = prior === number ? null : number;
    save();
    renderPlay();
  }
  function shuffle(items) {
    for (let i=items.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [items[i],items[j]] = [items[j],items[i]];
    }
  }
  function shuffleRounds(onlyCurrent) {
    const indices = onlyCurrent ? [currentRound] : game.rodadas.map((_,i)=>i);
    if (indices.some(i=>selected[i].some(s=>s !== null)) && !confirm('Embaralhar vai apagar as escolhas já feitas nas rodadas afetadas. Continuar?')) return;
    for (const i of indices) {
      for (const opts of game.rodadas[i].opcoes) shuffle(opts);
      selected[i] = [null,null];
    }
    save(); renderEditor();
    toast(onlyCurrent ? 'Rodada embaralhada para os dois jogadores.' : 'Todas as rodadas foram embaralhadas independentemente.');
  }
  function resetChoices() {
    if (!confirm('Limpar todas as escolhas reveladas? As peças e a ordem atual serão mantidas.')) return;
    selected = game.rodadas.map(()=>[null,null]);
    currentRound = 0;
    visibleAll = false;
    save(); renderEditor(); toast('Escolhas apagadas. Pode começar outra partida.');
  }
  function importData(jsonText) {
    try {
      const parsed = normalizeData(JSON.parse(jsonText.replace(/^\uFEFF/,'')));
      if (!confirm(`Importar ${parsed.rodadas.length} rodada(s) para ${parsed.jogadores.join(' e ')}? Isso substituirá as peças e apagará as escolhas atuais.`)) return false;
      game = parsed;
      selected = game.rodadas.map(()=>[null,null]);
      currentRound = 0;
      visibleAll = false;
      save(); renderEditor();
      toast('JSON importado! As peças já estão prontas para jogar.');
      return true;
    } catch (err) {
      alert(`Não foi possível importar o JSON:\n\n${err.message}`);
      return false;
    }
  }
  function exportData() {
    const text = JSON.stringify(game,null,2);
    const blob = new Blob([text],{type:'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'x1-da-sorte-itens.json';
    document.body.appendChild(link);
    link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('JSON exportado.');
  }
  function updateField(event) {
    const field = event.target.dataset.field;
    if (!field) return;
    const [kind, a, b] = field.split(':');
    const value = event.target.value;
    if (kind === 'title') game.titulo = value;
    else if (kind === 'player') game.jogadores[Number(a)] = value;
    else if (kind === 'category') game.rodadas[currentRound].categoria = value;
    else if (kind === 'piece') game.rodadas[currentRound].opcoes[Number(a)][Number(b)].peca = value;
    else if (kind === 'level') game.rodadas[currentRound].opcoes[Number(a)][Number(b)].nivel = value;
    if (kind === 'player') {
      const h = $('editRoundForm').querySelectorAll('.editor-player h3')[Number(a)];
      if (h) h.textContent = value || `Jogador ${Number(a)+1}`;
    }
    if (kind === 'category') {
      const label = $('editRounds').querySelector(`[data-round="${currentRound}"] .round-label`);
      if (label) label.textContent = value || `Rodada ${currentRound+1}`;
    }
    save();
  }

  $('eyeButton').addEventListener('click',()=>{visibleAll = !visibleAll; renderPlay();});
  $('playRounds').addEventListener('click',e=>{const btn=e.target.closest('[data-round]'); if(btn) setRound(Number(btn.dataset.round));});
  $('editRounds').addEventListener('click',e=>{const btn=e.target.closest('[data-round]'); if(btn) setRound(Number(btn.dataset.round));});
  $('playPlayers').addEventListener('click',e=>{
    const btn = e.target.closest('[data-pick]');
    if (!btn) return;
    const [p,n] = btn.dataset.pick.split(':').map(Number);
    setPick(p,n);
  });
  $('previousRound').addEventListener('click',()=>setRound(currentRound-1));
  $('nextRound').addEventListener('click',()=>{
    if (currentRound < game.rodadas.length-1) setRound(currentRound+1);
    else { visibleAll = false; renderPlay(); $('summaryDetails').open = true; $('summaryDetails').scrollIntoView({behavior:'smooth',block:'start'}); }
  });
  $('gameFields').addEventListener('input',updateField);
  $('editRoundForm').addEventListener('input',updateField);
  $('editRoundForm').addEventListener('change',updateField);
  $('addRoundButton').addEventListener('click',()=>{
    if (game.rodadas.length >= 20) return toast('Limite de 20 rodadas.');
    game.rodadas.push({categoria:`Rodada ${game.rodadas.length+1}`,opcoes:[0,1].map(()=>[0,1,2].map(()=>({peca:'',nivel:'Mediano'})))});
    selected.push([null,null]); currentRound = game.rodadas.length-1;
    save(); renderEditor(); toast('Rodada adicionada. Preencha os modelos.');
  });
  $('deleteRoundButton').addEventListener('click',()=>{
    if (game.rodadas.length<=1) return;
    if (!confirm(`Excluir a rodada "${game.rodadas[currentRound].categoria}"?`)) return;
    game.rodadas.splice(currentRound,1); selected.splice(currentRound,1);
    currentRound = Math.max(0,Math.min(currentRound,game.rodadas.length-1));
    save(); renderEditor(); toast('Rodada removida.');
  });
  $('shuffleRoundButton').addEventListener('click',()=>shuffleRounds(true));
  $('shuffleAllButton').addEventListener('click',()=>shuffleRounds(false));
  $('resetChoicesButton').addEventListener('click',resetChoices);
  $('restoreButton').addEventListener('click',()=>{
    if (!confirm('Restaurar as três rodadas originais? Isso substituirá todas as suas edições e escolhas.')) return;
    game = copy(EXAMPLE); selected = game.rodadas.map(()=>[null,null]); currentRound = 0; visibleAll = false;
    save(); renderEditor(); toast('Exemplo original restaurado.');
  });
  $('importFileButton').addEventListener('click',()=>$('jsonFile').click());
  $('jsonFile').addEventListener('change',async e=>{
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      importData(content);
    } catch (err) { alert('Não foi possível ler o arquivo: '+err.message); }
    finally { e.target.value = ''; }
  });
  $('importPasteButton').addEventListener('click',()=>{$('pasteText').value='';$('pasteDialog').showModal();});
  $('cancelPaste').addEventListener('click',()=>$('pasteDialog').close());
  $('confirmPaste').addEventListener('click',()=>{if(importData($('pasteText').value)) $('pasteDialog').close();});
  $('exportButton').addEventListener('click',exportData);

  load();
  // partida pública aberta pela central: começa do zero com as peças recebidas
  const pub = window.PartidaPublica?.receber('x1-da-sorte');
  if (pub) {
    try {
      game = normalizeData(pub.config);
      selected = game.rodadas.map(() => [null, null]);
      currentRound = 0;
      visibleAll = false;
      PartidaPublica.aviso(`Partida pública “${pub.nome}” carregada. Bom jogo!`);
    } catch (err) { PartidaPublica.aviso('Não foi possível abrir a partida pública: ' + err.message, true); }
  }
  save();
  route();
  addEventListener('hashchange', route);
})();
