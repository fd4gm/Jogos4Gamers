/* Recebe a partida pública aberta pela página central (assets/js/partidas.js).
   A central decifra a partida, guarda o conteúdo em PENDENTE e manda para o jogo;
   o jogo chama PartidaPublica.receber('<jogo>'), valida com as próprias regras e começa do zero. */
(() => {
  const PENDENTE = '4gamers-partida-publica-pendente';
  function receber(jogo) {
    try {
      const raw = localStorage.getItem(PENDENTE);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || p.jogo !== jogo) return null;
      localStorage.removeItem(PENDENTE);
      if (!(Date.now() - p.em < 10 * 60 * 1000)) return null; // pedido velho: ignora
      return p;
    } catch { return null; }
  }
  function aviso(texto, erro = false) {
    const mostrar = () => {
      const el = document.createElement('div');
      el.className = 'pp-toast' + (erro ? ' erro' : '');
      el.setAttribute('role', erro ? 'alert' : 'status');
      el.textContent = texto;
      el.onclick = () => el.remove();
      document.body.append(el);
      setTimeout(() => el.remove(), erro ? 9000 : 5000);
    };
    if (document.body) mostrar(); else addEventListener('DOMContentLoaded', mostrar);
  }
  window.PartidaPublica = { receber, aviso };
})();
