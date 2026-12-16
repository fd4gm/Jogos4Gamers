(()=>{
'use strict';
const EXAMPLE={
  "formato": "resposta-rapida",
  "versao": 1,
  "titulo": "Resposta Rápida",
  "apresentador": "Fellipe",
  "jogadores": [
    "Rodrigo",
    "Marcos"
  ],
  "itens": [
    {
      "id": "item-1",
      "resposta": "Placa de Vídeo RTX 3050 (4GB)",
      "dicas": [
        "Lançada em 2021, ela veio primeiro para notebooks antes de chegar aos desktops.",
        "É uma placa de vídeo dedicada da NVIDIA.",
        "O preço no mercado brasileiro costuma variar por volta de R$ 1.300 a R$ 2.000.",
        "Essa placa gerou muita polêmica e memes na comunidade pelo seu custo-benefício duvidoso.",
        "Faz parte da série 30... e tem apenas 4GB de VRAM na sua versão mais polêmica."
      ]
    },
    {
      "id": "item-2",
      "resposta": "Pasta Térmica de Metal Líquido (Liquid Metal)",
      "dicas": [
        "Incrivelmente eficiente na condução térmica, mas se aplicada incorretamente pode causar curto-circuito na placa.",
        "É um item auxiliar de montagem e manutenção de alto desempenho.",
        "Já vem aplicada de fábrica no PlayStation 5 (PS5), o que gerou debates e polêmicas sobre vazamentos.",
        "É totalmente prateada e substitui a versão tradicional pastosa de silicone.",
        "Vai diretamente sobre o die do processador e é composta principalmente por gálio."
      ]
    },
    {
      "id": "item-3",
      "resposta": "Placa de Vídeo GTX 750 Ti",
      "dicas": [
        "Foi o grande milagre da eficiência energética da arquitetura Maxwell original da NVIDIA.",
        "Lançada em 2014, foi considerada por muitos anos o rei absoluto do custo-benefício.",
        "Funciona até hoje e se recusa a se aposentar, rodando GTA V no Low a ~55 FPS em setups modestos.",
        "É uma placa da NVIDIA que costumava vir acompanhada de apenas 2GB de VRAM.",
        "A nomenclatura da série é 700 e o número do modelo termina exatamente com \"50 Ti\"."
      ]
    },
    {
      "id": "item-4",
      "resposta": "Processador Intel Xeon (Linhas E5 / LGA 2011 do AliExpress)",
      "dicas": [
        "Originalmente não foi projetado para jogos, mas sim para uso corporativo e servidores pesados.",
        "Virou febre de vendas no Brasil entre 2019 e 2022 devido às compras sem taxa no AliExpress.",
        "Exige o uso de placas-mãe chinesas adaptadas de marcas como Huananzhi, Machinist ou X99.",
        "São processadores de servidor com muitos núcleos e threads, mas com clock individual relativamente baixo.",
        "É a linha de CPUs da Intel que alimentou a lendária \"Era de Ouro\" dos PCs gamers ultra baratos da China."
      ]
    },
    {
      "id": "item-5",
      "resposta": "Placa de Vídeo RX 580 (8GB - Especialmente as do AliExpress)",
      "dicas": [
        "Placa de vídeo da AMD baseada na arquitetura Polaris.",
        "Lançada em 2017, foi utilizada massivamente para mineração de criptomoedas por anos.",
        "Inundou o mercado brasileiro vinda da China por preços absurdamente baixos (R$ 200 a R$ 400).",
        "Famosa por vir com BIOS modificada de mineração e exigir *undervolt* ou troca imediata de pasta térmica.",
        "É a placa da AMD de 8GB que virou o maior símbolo de PC Gamer de entrada no Brasil."
      ]
    }
  ]
};
const KEY='resposta-rapida-apresentador-v1';
const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={check:'<path d="m5 12 4 4L19 6"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',off:'<path d="m3 3 18 18M9 5.5A11 11 0 0 1 12 5c6.5 0 10 7 10 7a20 20 0 0 1-3 4M6 7C3.5 9 2 12 2 12s3.5 7 10 7c2 0 3.5-.5 5-1.5"/>',pause:'<path d="M8 5v14M16 5v14"/>',box:'<rect x="4" y="4" width="16" height="16" rx="4"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.box}</svg>`;
const tokens=t=>t.trim().split(/\s+/u);
const characters=t=>Array.from(t);
const fresh=item=>({dicaAtual:0,lidas:item.dicas.map(()=>false),pausas:item.dicas.map(()=>null),vencedor:null,revelados:0,faseFinal:false});
const progressFor=g=>({itemAtual:g.itens[0].id,rodadas:Object.fromEntries(g.itens.map(item=>[item.id,fresh(item)]))});
let game=clone(EXAMPLE),progress=progressFor(game),font=25,answerHidden=false,page='play',draft=null,editIndex=0,dirty=false,toastTimer,storageBlocked=false;
function plain(x){return x!==null&&typeof x==='object'&&!Array.isArray(x)}
function str(v,label,max){if(typeof v!=='string'||!v.trim())throw Error(`${label}: preencha um texto.`);if(v.length>max)throw Error(`${label}: limite de ${max} caracteres.`);return v.trim()}
function validate(raw){
 if(!plain(raw))throw Error('O JSON precisa ser um objeto de Resposta Rápida.');
 if(raw.formato!=='resposta-rapida'||raw.versao!==1)throw Error('Formato incompatível. Use "formato": "resposta-rapida" e "versao": 1. O JSON do X1 da Sorte não funciona aqui.');
 if(!Array.isArray(raw.jogadores)||raw.jogadores.length!==2)throw Error('Informe exatamente 2 jogadores.');
 if(!Array.isArray(raw.itens)||raw.itens.length<1||raw.itens.length>50)throw Error('Inclua de 1 a 50 itens.');
 const ids=new Set();
 const g={formato:'resposta-rapida',versao:1,titulo:str(raw.titulo,'Título',90),apresentador:str(raw.apresentador??'Fellipe','Apresentador',60),jogadores:raw.jogadores.map((v,i)=>str(v,`Jogador ${i+1}`,40)),itens:raw.itens.map((it,i)=>{
  if(!plain(it))throw Error(`Item ${i+1}: formato inválido.`);
  const id=str(it.id,`ID do item ${i+1}`,80);
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw Error(`ID do item ${i+1}: use letras, números, hífen ou sublinhado.`);
  if(ids.has(id))throw Error(`ID repetido: ${id}. Cada item precisa de um ID único.`);ids.add(id);
  if(!Array.isArray(it.dicas)||it.dicas.length<1||it.dicas.length>10)throw Error(`Item ${i+1}: inclua de 1 a 10 dicas.`);
  return{id,resposta:str(it.resposta,`Resposta do item ${i+1}`,220),dicas:it.dicas.map((d,j)=>str(d,`Item ${i+1}, dica ${j+1}`,2000))};
 })};
 return g;
}
function validateProgress(raw,g){
 if(raw===undefined)return progressFor(g);
 if(!plain(raw)||!g.itens.some(i=>i.id===raw.itemAtual)||!plain(raw.rodadas))throw Error('Progresso inválido: confira itemAtual e rodadas.');
 const p={itemAtual:raw.itemAtual,rodadas:{}};
 for(const item of g.itens){
  const s=raw.rodadas[item.id],n=item.dicas.length;
  if(!plain(s)||!Number.isInteger(s.dicaAtual)||s.dicaAtual<0||s.dicaAtual>=n)throw Error(`Progresso inválido em ${item.id}: dicaAtual.`);
  if(!Array.isArray(s.lidas)||s.lidas.length!==n||!s.lidas.every(v=>typeof v==='boolean'))throw Error(`Progresso inválido em ${item.id}: lidas.`);
  if(!Array.isArray(s.pausas)||s.pausas.length!==n||!s.pausas.every((v,j)=>v===null||(Number.isInteger(v)&&v>=0&&v<tokens(item.dicas[j]).length)))throw Error(`Progresso inválido em ${item.id}: pausas.`);
  if(![null,0,1,'sem-ponto'].includes(s.vencedor))throw Error(`Progresso inválido em ${item.id}: vencedor.`);
  if(!Number.isInteger(s.revelados)||s.revelados<0||s.revelados>characters(item.resposta).length||typeof s.faseFinal!=='boolean')throw Error(`Progresso inválido em ${item.id}: revelação.`);
  p.rodadas[item.id]={dicaAtual:s.dicaAtual,lidas:[...s.lidas],pausas:[...s.pausas],vencedor:s.vencedor,revelados:s.revelados,faseFinal:s.faseFinal};
 }
 return p;
}
function current(){return game.itens.find(i=>i.id===progress.itemAtual)}
function state(){return progress.rodadas[progress.itemAtual]}
function roundIndex(){return game.itens.findIndex(i=>i.id===progress.itemAtual)}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function storageIssue(message){$('saveStatus').classList.add('problem');$('saveStatus').textContent='Exporte um backup';$('storageWarning').textContent=message;$('storageWarning').hidden=false}
function save(){
 if(storageBlocked)return;
 try{localStorage.setItem(KEY,JSON.stringify({jogo:game,progresso:progress,fonte:font,respostaOculta:answerHidden}));$('saveStatus').textContent='Salvo neste aparelho';$('saveStatus').classList.remove('problem');$('storageWarning').hidden=true}
 catch(e){storageIssue('O navegador não conseguiu salvar. Você pode continuar, mas exporte um backup antes de fechar.')}
}
function load(){
 try{const raw=localStorage.getItem(KEY);if(!raw)return;const saved=JSON.parse(raw),g=validate(saved.jogo),p=validateProgress(saved.progresso,g);game=g;progress=p;font=[21,25,29,33,37].includes(saved.fonte)?saved.fonte:25;answerHidden=saved.respostaOculta===true}
 catch(e){storageBlocked=true;storageIssue('Não foi possível abrir a partida salva. O exemplo foi carregado sem sobrescrevê-la. Importe um backup ou use “Zerar partida” para liberar o salvamento.')}
}
function renderBrand(){document.title=`${game.titulo} · Jogo`;$('brandTitle').textContent=game.titulo;$('hostLabel').textContent=`${game.apresentador} · painel do apresentador`;document.documentElement.style.setProperty('--reading',`${font}px`)}
function renderPlay(){
 renderBrand();const item=current(),s=state(),ri=roundIndex();const scores=game.jogadores.map((_,p)=>game.itens.filter(i=>progress.rodadas[i.id].vencedor===p).length);
 $('scoreboard').innerHTML=game.jogadores.map((name,p)=>`${p?'<span class="versus">VS</span>':''}<div class="score"><span class="name">${esc(name)}</span><strong class="number" aria-label="${scores[p]} pontos">${scores[p]}</strong></div>`).join('');
 $('roundLabel').textContent=`ROUND ${ri+1} DE ${game.itens.length}`;
 $('roundTabs').innerHTML=game.itens.map((it,i)=>`<button class="round ${i===ri?'active':''} ${progress.rodadas[it.id].vencedor!==null?'finished':''}" data-round="${i}" aria-current="${i===ri?'step':'false'}">Round ${i+1}</button>`).join('');
 $('answerName').textContent=answerHidden?'Resposta oculta':item.resposta;$('toggleAnswer').innerHTML=icon(answerHidden?'off':'eye');$('toggleAnswer').setAttribute('aria-label',answerHidden?'Mostrar resposta':'Ocultar resposta');$('toggleAnswer').setAttribute('aria-pressed',String(answerHidden));
 $('clueTabs').innerHTML=item.dicas.map((_,i)=>`<button class="clue-tab ${i===s.dicaAtual?'active':''} ${s.lidas[i]?'done':''} ${s.pausas[i]!==null?'paused':''}" data-clue="${i}" aria-current="${i===s.dicaAtual?'step':'false'}" aria-label="Dica ${i+1}${s.lidas[i]?', lida':s.pausas[i]!==null?', pausada':''}">${i+1}${s.lidas[i]?icon('check'):s.pausas[i]!==null?icon('pause'):''}</button>`).join('');
 renderReader();renderList();renderFinal();
 $('roundResult').hidden=s.vencedor===null;
 if(s.vencedor!==null)$('roundResult').innerHTML=`<p><strong>${s.vencedor==='sem-ponto'?'Round encerrado sem ponto':`Ponto de ${esc(game.jogadores[s.vencedor])}`}</strong>. ${s.vencedor==='sem-ponto'?'':'O placar já foi atualizado.'}</p><div class="toolbar"><button class="btn ghost" data-action="reopen">Reabrir round</button><span class="subtle">Para corrigir, escolha outro jogador abaixo.</span></div>`;
 $('pointPrompt').textContent=s.vencedor===null?'Quem levou o ponto deste round?':'Ponto registrado · toque para corrigir';
 $('noPoint').textContent=s.vencedor==='sem-ponto'?'Sem ponto ✓':'Encerrar sem ponto';
 $('pointButtons').innerHTML=game.jogadores.map((name,p)=>`<button class="point-btn ${s.vencedor===p?'selected':''}" data-winner="${p}" aria-pressed="${s.vencedor===p}">${s.vencedor===p?'✓':'＋1'} ${esc(name)}</button>`).join('');
 $('prevRound').disabled=ri===0;$('nextRound').textContent=ri===game.itens.length-1?'Ver resultado ↓':'Próximo round →';
 const completed=game.itens.filter(i=>progress.rodadas[i.id].vencedor!==null).length;
 $('completedLabel').textContent=`${completed}/${game.itens.length} encerrados`;$('summaryMessage').hidden=completed!==game.itens.length;
 if(completed===game.itens.length)$('summaryMessage').textContent=scores[0]===scores[1]?`Partida empatada · ${scores[0]} a ${scores[1]}`:`${game.jogadores[scores[0]>scores[1]?0:1]} venceu · ${scores[0]} a ${scores[1]}`;
 $('results').innerHTML=game.itens.map((it,i)=>{const winner=progress.rodadas[it.id].vencedor;return `<div class="result-row"><span>Round ${i+1}</span><button class="btn ghost" data-round="${i}">${winner===null?'Em aberto':winner==='sem-ponto'?'Sem ponto':esc(game.jogadores[winner])+' · +1'}</button></div>`}).join('');
}
function renderReader(){
 const it=current(),s=state(),ci=s.dicaAtual,mark=s.pausas[ci],words=tokens(it.dicas[ci]);
 $('clueLabel').textContent=`Dica ${ci+1} de ${it.dicas.length}`;$('clueState').textContent=s.lidas[ci]?'Lida':mark!==null?'Pausada':'Para ler';$('clueState').className='state-tag '+(s.lidas[ci]?'done':mark!==null?'paused':'');
 $('words').innerHTML=words.map((word,i)=>`<button class="word ${mark!==null&&i<mark?'before':''} ${i===mark?'marked':''}" data-word="${i}" aria-pressed="${i===mark}" aria-label="Parei em: ${esc(word)}">${esc(word)}</button>`).join(' ');
 $('bookmark').hidden=mark===null;$('wordTip').hidden=mark!==null;
 if(mark!==null)$('bookmarkText').innerHTML=`Parei em <strong>“${esc(words[mark])}”</strong>.<br>${mark<words.length-1?`Retome em <strong>“${esc(words[mark+1])}”</strong>.`:'Você chegou ao fim desta dica.'}`;
 $('checkClue').innerHTML=icon(s.lidas[ci]?'check':'box')+(s.lidas[ci]?'Lida · desfazer':'Marcar como lida');$('checkClue').classList.toggle('checked',s.lidas[ci]);$('checkClue').setAttribute('aria-pressed',String(s.lidas[ci]));
 $('prevClue').disabled=ci===0;$('nextClue').disabled=ci===it.dicas.length-1;$('fontDown').disabled=font<=21;$('fontUp').disabled=font>=37;
}
function renderList(){const it=current(),s=state();$('allCluesSummary').textContent=`Visão geral · ${s.lidas.filter(Boolean).length}/${it.dicas.length} dicas lidas`;$('clueList').innerHTML=it.dicas.map((text,i)=>`<div class="clue-row"><button class="icon-btn ${s.lidas[i]?'check-btn checked':''}" data-check="${i}" aria-pressed="${s.lidas[i]}" aria-label="${s.lidas[i]?'Desmarcar':'Marcar'} dica ${i+1} como lida">${icon(s.lidas[i]?'check':'box')}</button><button class="clue-jump" data-clue="${i}"><strong>DICA ${i+1}${s.pausas[i]!==null?' · PAUSADA':''}</strong>${esc(text)}</button></div>`).join('')}
function renderFinal(){
 const s=state(),it=current(),eligible=s.lidas.every(Boolean)||s.dicaAtual===it.dicas.length-1;$('finalPhase').hidden=!eligible&&!s.faseFinal;
 if(!s.faseFinal){$('finalPhase').innerHTML='<h3>Ninguém acertou?</h3><p class="subtle">Depois de ler todas as dicas, revele o nome aos poucos na Morte Sólida.</p><button class="btn" style="margin-top:12px" data-action="startFinal">Iniciar revelação lenta</button>';return}
 const chars=characters(it.resposta),revealed=chars.map((c,i)=>/\s/.test(c)?c:i<s.revelados?c:'•').join('');
 $('finalPhase').innerHTML=`<p class="eyebrow" style="color:var(--yellow)">Morte Sólida</p><div class="reveal-name" aria-label="Nome parcialmente revelado">${esc(revealed)}</div><div class="toolbar"><button class="btn" data-action="revealBack" ${s.revelados===0?'disabled':''}>← Ocultar letra</button><button class="btn primary" data-action="reveal" ${s.revelados>=chars.length?'disabled':''}>Revelar letra →</button><button class="btn ghost" data-action="stopFinal">Sair</button></div><p class="subtle">Acertou: ponto para quem respondeu. Errou: dê o ponto ao adversário nos botões abaixo.</p>`;
}
function changeRound(index){if(index<0||index>=game.itens.length)return;progress.itemAtual=game.itens[index].id;save();renderPlay();$('allClues').open=false;$('roundTabs').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})}
function changeClue(index){if(index<0||index>=current().dicas.length)return;state().dicaAtual=index;save();renderPlay();document.querySelector('.reader').scrollIntoView({block:'start',behavior:'instant'})}
function checkClue(index){const s=state();s.lidas[index]=!s.lidas[index];if(s.lidas[index])s.pausas[index]=null;save();renderPlay()}
function setWinner(winner){if(state().vencedor===winner)return toast('Este ponto já está registrado.');state().vencedor=winner;save();renderPlay();toast(winner==='sem-ponto'?'Round encerrado sem ponto.':`Ponto de ${game.jogadores[winner]}.`)}
function switchPage(next){
 if(next===page)return true;if(page==='edit'&&dirty&&!confirm('Sair sem salvar as alterações do roteiro?'))return false;
 page=next;dirty=false;$('playView').hidden=page!=='play';$('editView').hidden=page!=='edit';$('pointDock').hidden=page!=='play';
 if(page==='edit'){draft=clone(game);editIndex=roundIndex();renderEditor()}else{draft=null;renderPlay()}window.scrollTo({top:0,behavior:'instant'});
 return true;
}
// Jogo e Preparação dividem o mesmo HTML e o mesmo estado salvo: a vista é escolhida pelo hash (#jogo / #preparacao).
const navLinks=document.querySelectorAll('.g-nav [data-view]');
function route(){
 if(location.hash==='#regras'){location.replace('regras.html');return}
 // Cancelou a saída com alterações pendentes: volta o endereço para a Preparação sem gerar outro hashchange.
 if(!switchPage(location.hash==='#preparacao'?'edit':'play'))history.replaceState(null,'','#preparacao');
 navLinks.forEach(a=>a.dataset.view===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
}
function markDirty(){dirty=true;renderDirty()}
function renderDirty(){
 $('draftStatus').textContent=dirty?'Alterações pendentes':'Tudo salvo';$('saveEdits').disabled=!dirty;$('jsonDirty').hidden=!dirty;
 ['importFile','importPaste','exportScript','exportBackup','viewJson','resetGame','restoreExample'].forEach(id=>$(id).disabled=dirty);
}
function renderEditor(){
 $('gameFields').innerHTML=`<label class="field-wrap"><span class="field-label">Título da partida</span><input class="field" data-field="titulo" maxlength="90" value="${esc(draft.titulo)}"></label><label class="field-wrap"><span class="field-label">Apresentador</span><input class="field" data-field="apresentador" maxlength="60" value="${esc(draft.apresentador)}"></label><div class="grid-two">${draft.jogadores.map((n,i)=>`<label><span class="field-label">Jogador ${i+1}</span><input class="field" data-player="${i}" maxlength="40" value="${esc(n)}"></label>`).join('')}</div>`;
 renderEditorItem();renderDirty();
}
function renderEditorItem(){
 const item=draft.itens[editIndex];$('editSelect').innerHTML=draft.itens.map((it,i)=>`<option value="${i}" ${i===editIndex?'selected':''}>${i+1}. ${esc(it.resposta||'Novo item')}</option>`).join('');
 $('itemFields').innerHTML=`<label class="field-wrap"><span class="field-label">Resposta / nome do item</span><input class="field" data-answer maxlength="220" value="${esc(item.resposta)}" placeholder="Ex.: Placa de vídeo GTX 750 Ti"></label><p class="subtle">ID: ${esc(item.id)} · dicas da mais difícil para a mais fácil</p>${item.dicas.map((d,i)=>`<div class="editor-clue"><div class="editor-clue-head"><label class="field-label" for="editClue${i}">Dica ${i+1}</label><button class="text-btn" data-remove-clue="${i}" ${item.dicas.length<=1?'disabled':''}>Remover</button></div><textarea class="field" id="editClue${i}" data-edit-clue="${i}" maxlength="2000" placeholder="Escreva a dica...">${esc(d)}</textarea></div>`).join('')}<button class="btn" data-action="addClue" ${item.dicas.length>=10?'disabled':''}>+ Adicionar dica</button>`;
 $('moveUp').disabled=editIndex===0;$('moveDown').disabled=editIndex===draft.itens.length-1;$('deleteItem').disabled=draft.itens.length<=1;$('addItem').disabled=draft.itens.length>=50;
}
function saveDraft(){
 try{
 const next=validate(draft),affected=next.itens.filter(it=>{const prior=game.itens.find(x=>x.id===it.id);return prior&&JSON.stringify(prior)!==JSON.stringify(it)}).map(it=>it.id),removed=game.itens.filter(it=>!next.itens.some(x=>x.id===it.id)).map(it=>it.id);
 const started=id=>{const s=progress.rodadas[id];return s&&(s.vencedor!==null||s.lidas.some(Boolean)||s.pausas.some(v=>v!==null)||s.faseFinal||s.dicaAtual>0)};
 if([...affected,...removed].some(started)&&!confirm('Os itens alterados ou excluídos já têm progresso. Salvar vai limpar as marcações e o ponto desses itens. Os outros serão mantidos. Continuar?'))return;
 const prev=progress;progress={itemAtual:next.itens.some(it=>it.id===prev.itemAtual)?prev.itemAtual:next.itens[0].id,rodadas:Object.fromEntries(next.itens.map(it=>[it.id,prev.rodadas[it.id]&&!affected.includes(it.id)?prev.rodadas[it.id]:fresh(it)]))};
 game=next;draft=clone(game);dirty=false;save();renderBrand();renderEditor();toast('Roteiro salvo. Pronto para apresentar.');
 }catch(e){alert(e.message)}
}
function newId(){let id;do{id='item-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)}while(draft.itens.some(i=>i.id===id));return id}
function exportObject(backup=false){return backup?{...clone(game),progresso:clone(progress)}:clone(game)}
function download(backup){
 const json=JSON.stringify(exportObject(backup),null,2),url=URL.createObjectURL(new Blob([json],{type:'application/json;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`resposta-rapida-${backup?'backup':'roteiro'}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(backup?'Backup exportado com a partida atual.':'Roteiro exportado para uma partida nova.');
}
function openJson(mode,text=''){
 const importing=mode==='import';$('jsonTitle').textContent=importing?'Importar JSON':'Roteiro JSON';$('jsonHelp').textContent=importing?'Cole um roteiro ou backup no novo padrão. A substituição só acontece depois da validação e da sua confirmação.':'Copie este roteiro para usar como modelo. O backup com progresso fica disponível no botão “Backup com placar”.';$('jsonText').value=text;$('jsonText').readOnly=!importing;$('applyImport').hidden=!importing;$('copyJson').hidden=importing;$('jsonError').hidden=true;$('jsonDialog').showModal();
}
function applyImport(){
 try{
 const text=$('jsonText').value;if(text.length>2*1024*1024)throw Error('O JSON ultrapassa o limite de 2 MB.');const raw=JSON.parse(text.replace(/^\uFEFF/,'')),g=validate(raw),p=validateProgress(raw.progresso,g),isBackup=raw.progresso!==undefined;
 if(!confirm(`Importar ${g.itens.length} item(ns) para ${g.jogadores.join(' e ')}? Isso substituirá o roteiro e a partida atuais. ${isBackup?'O placar e as marcações do backup serão restaurados.':'A nova partida começa zerada.'}`))return;
 game=g;progress=p;storageBlocked=false;draft=clone(game);editIndex=roundIndex();dirty=false;save();renderBrand();renderEditor();$('jsonDialog').close();toast(isBackup?'Backup restaurado. Pode continuar a partida.':'Roteiro importado. Pronto para jogar.');
 }catch(e){$('jsonError').textContent=`Não foi possível importar: ${e.message}`;$('jsonError').hidden=false}
}
function reset(example){
 if(!confirm(example?'Restaurar os itens do manual? Isso substitui o roteiro, os pontos e todas as marcações.':'Zerar pontos, checks e pausas? Seu roteiro será mantido.'))return;
 if(example)game=clone(EXAMPLE);progress=progressFor(game);storageBlocked=false;draft=clone(game);editIndex=0;dirty=false;save();renderBrand();renderEditor();toast(example?'Exemplo do manual restaurado.':'Partida zerada.');
}
$('backToPlay').onclick=()=>{location.hash='#jogo'};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('toggleAnswer').onclick=()=>{answerHidden=!answerHidden;save();renderPlay()};
$('playView').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.round!==undefined){changeRound(Number(b.dataset.round));return}
 if(b.dataset.clue!==undefined){changeClue(Number(b.dataset.clue));return}
 if(b.dataset.check!==undefined){checkClue(Number(b.dataset.check));return}
 if(b.dataset.word!==undefined){const s=state();s.pausas[s.dicaAtual]=Number(b.dataset.word);s.lidas[s.dicaAtual]=false;save();renderPlay();return}
 const s=state(),action=b.dataset.action;
 if(action==='reopen'){s.vencedor=null;save();renderPlay();toast('Round reaberto. Ponto removido do placar.')}
 if(action==='startFinal'){s.faseFinal=true;save();renderFinal()}
 if(action==='stopFinal'){s.faseFinal=false;save();renderFinal()}
 if(action==='reveal'||action==='revealBack'){const chars=characters(current().resposta);if(action==='reveal'){do{s.revelados++}while(s.revelados<chars.length&&/\s/.test(chars[s.revelados-1]));s.revelados=Math.min(chars.length,s.revelados)}else{do{s.revelados--}while(s.revelados>0&&/\s/.test(chars[s.revelados-1]));s.revelados=Math.max(0,s.revelados)}save();renderFinal()}
});
$('checkClue').onclick=()=>checkClue(state().dicaAtual);$('prevClue').onclick=()=>changeClue(state().dicaAtual-1);$('nextClue').onclick=()=>changeClue(state().dicaAtual+1);$('clearBookmark').onclick=()=>{state().pausas[state().dicaAtual]=null;save();renderPlay()};
$('prevRound').onclick=()=>changeRound(roundIndex()-1);$('nextRound').onclick=()=>{if(roundIndex()<game.itens.length-1)changeRound(roundIndex()+1);else $('summary').scrollIntoView({behavior:'smooth',block:'start'})};
$('fontDown').onclick=()=>{font=Math.max(21,font-4);save();renderPlay()};$('fontUp').onclick=()=>{font=Math.min(37,font+4);save();renderPlay()};
$('pointButtons').onclick=e=>{const b=e.target.closest('[data-winner]');if(b)setWinner(Number(b.dataset.winner))};$('noPoint').onclick=()=>setWinner('sem-ponto');
$('gameFields').oninput=e=>{if(e.target.dataset.field)draft[e.target.dataset.field]=e.target.value;if(e.target.dataset.player!==undefined)draft.jogadores[Number(e.target.dataset.player)]=e.target.value;markDirty()};
$('itemFields').oninput=e=>{if(e.target.hasAttribute('data-answer')){draft.itens[editIndex].resposta=e.target.value;$('editSelect').options[editIndex].textContent=`${editIndex+1}. ${e.target.value||'Novo item'}`}if(e.target.dataset.editClue!==undefined)draft.itens[editIndex].dicas[Number(e.target.dataset.editClue)]=e.target.value;markDirty()};
$('itemFields').onclick=e=>{const b=e.target.closest('button');if(!b)return;const item=draft.itens[editIndex];if(b.dataset.removeClue!==undefined&&item.dicas.length>1){const i=Number(b.dataset.removeClue);if(item.dicas[i].trim()&&!confirm(`Remover a dica ${i+1}?`))return;item.dicas.splice(i,1);markDirty();renderEditorItem()}if(b.dataset.action==='addClue'&&item.dicas.length<10){item.dicas.push('');markDirty();renderEditorItem();Array.from($('itemFields').querySelectorAll('textarea')).at(-1)?.focus()}};
$('editSelect').onchange=e=>{editIndex=Number(e.target.value);renderEditorItem()};$('saveEdits').onclick=saveDraft;
$('addItem').onclick=()=>{if(draft.itens.length>=50)return;draft.itens.push({id:newId(),resposta:'',dicas:Array(5).fill('')});editIndex=draft.itens.length-1;markDirty();renderEditorItem();$('itemFields').querySelector('input').focus()};
$('deleteItem').onclick=()=>{if(draft.itens.length<=1||!confirm(`Excluir o item “${draft.itens[editIndex].resposta||'Novo item'}”? A exclusão será aplicada ao salvar.`))return;draft.itens.splice(editIndex,1);editIndex=Math.min(editIndex,draft.itens.length-1);markDirty();renderEditorItem()};
function moveItem(delta){const target=editIndex+delta;if(target<0||target>=draft.itens.length)return;[draft.itens[editIndex],draft.itens[target]]=[draft.itens[target],draft.itens[editIndex]];editIndex=target;markDirty();renderEditorItem()}
$('moveUp').onclick=()=>moveItem(-1);$('moveDown').onclick=()=>moveItem(1);$('resetGame').onclick=()=>reset(false);$('restoreExample').onclick=()=>reset(true);
$('importFile').onclick=()=>$('jsonFile').click();$('importPaste').onclick=()=>openJson('import');$('applyImport').onclick=applyImport;
$('jsonFile').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>2*1024*1024)throw Error('O arquivo ultrapassa 2 MB.');openJson('import',await file.text())}catch(err){alert('Não foi possível abrir o arquivo: '+err.message)}finally{e.target.value=''}};
$('exportScript').onclick=()=>download(false);$('exportBackup').onclick=()=>download(true);$('viewJson').onclick=()=>openJson('view',JSON.stringify(exportObject(),null,2));$('copyJson').onclick=async()=>{try{await navigator.clipboard.writeText($('jsonText').value);toast('JSON copiado.')}catch(e){$('jsonText').focus();$('jsonText').select();toast('Selecione “Copiar” no menu do navegador.')}};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
$('schemaExample').textContent=JSON.stringify({formato:'resposta-rapida',versao:1,titulo:'Resposta Rápida · Episódio 2',apresentador:'Fellipe',jogadores:['Rodrigo','Marcos'],itens:[{id:'gtx-750-ti',resposta:'Placa de vídeo GTX 750 Ti',dicas:['Primeira dica, mais difícil.','Segunda dica.','Terceira dica.','Quarta dica.','Última dica, mais direta.']}]},null,2);
load();
// partida pública aberta pela central: começa do zero com o roteiro recebido
{const pub=window.PartidaPublica?.receber('resposta-rapida');if(pub){try{game=validate(pub.config);progress=progressFor(game);answerHidden=false;storageBlocked=false;draft=clone(game);dirty=false;save();PartidaPublica.aviso(`Partida pública “${pub.nome}” carregada. Bom jogo!`)}catch(err){PartidaPublica.aviso('Não foi possível abrir a partida pública: '+err.message,true)}}}
renderPlay();
route();
addEventListener('hashchange',route);
})();
