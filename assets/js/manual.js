/* Renderiza o manual.md do jogo dentro de regras.html.
   Markdown suportado: títulos, parágrafos, listas (2 níveis), tabelas,
   blocos de código, citações, linhas horizontais, **negrito**, *itálico*,
   `código` e [links](url). */
(() => {
  'use strict';
  const target = document.getElementById('manual');
  if (!target) return;
  const src = target.dataset.src || 'manual.md';

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

  function inline(text) {
    const codes = [];
    let s = esc(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])_([^_]+)_(?=$|[\s.,:;!?)])/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) =>
        /^(https?:|mailto:|#|\.{0,2}\/|[\w-]+\.(md|html|json)$)/i.test(url)
          ? `<a href="${url.replace(/"/g, '&quot;')}">${label}</a>` : label);
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }

  function render(md) {
    const lines = md.replace(/\r\n?/g, '\n').split('\n');
    const out = [], toc = [];
    let i = 0;
    const isTable = l => /^\s*\|.*\|\s*$/.test(l);
    const isList = l => /^\s*([-*+]|\d+[.)])\s+/.test(l);
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      let m;
      if (/^```/.test(line)) {
        const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
      }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
        const level = Math.min(4, m[1].length + 0), text = m[2].trim(), id = slug(text);
        if (level === 2) toc.push({ id, text });
        out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`); i++; continue;
      }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (isTable(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        const row = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
        const head = row(line); i += 2;
        const body = [];
        while (i < lines.length && isTable(lines[i])) body.push(row(lines[i++]));
        out.push(`<div class="table-wrap"><table><thead><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${
          body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (/^\s*>/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push(`<blockquote>${render(buf.join('\n')).html}</blockquote>`); continue;
      }
      if (isList(line)) {
        const html = [], stack = [];
        while (i < lines.length) {
          const l = lines[i];
          if (!l.trim()) {
            let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && (isList(lines[j]) && /^\s+/.test(lines[j]) || (isList(lines[j]) && stack.length === 1 && /\d/.test(lines[j]) === (stack[0] === 'ol')))) { i = j; continue; }
            break;
          }
          if (!isList(l) && !(/^\s{2,}/.test(l) && stack.length)) break;
          const lm = l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
          if (!lm) { html.push(' ' + inline(l.trim())); i++; continue; }
          const depth = Math.min(stack.length, lm[1].replace(/\t/g, '    ').length >= 2 ? 1 : 0);
          const tag = /\d/.test(lm[2]) ? 'ol' : 'ul';
          while (stack.length > depth + 1) html.push(`</li></${stack.pop()}>`);
          if (stack.length === depth) { html.push(`<${tag}>`); stack.push(tag); }
          else html.push('</li>');
          html.push(`<li>${inline(lm[3])}`); i++;
        }
        while (stack.length) html.push(`</li></${stack.pop()}>`);
        out.push(html.join('')); continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*>)/.test(lines[i]) && !isList(lines[i]) && !isTable(lines[i]) && !/^\s*(-{3,}|\*{3,})\s*$/.test(lines[i])) buf.push(lines[i++].trim());
      out.push(`<p>${buf.map(inline).join('<br>')}</p>`);
    }
    return { html: out.join('\n'), toc };
  }

  fetch(src, { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(md => {
      const { html, toc } = render(md);
      target.innerHTML = html;
      const nav = document.getElementById('manualToc');
      if (nav && toc.length) {
        nav.innerHTML = toc.map(t => `<li><a href="#${t.id}">${esc(t.text.replace(/^[^\p{L}\p{N}]+/u, ''))}</a></li>`).join('');
        nav.hidden = false;
      }
      if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    })
    .catch(() => {
      target.innerHTML = `<div class="warn">Não foi possível carregar o manual aqui (acontece ao abrir o arquivo direto do computador, sem servidor). <a href="${esc(src)}">Abra o arquivo ${esc(src)}</a> ou use o site publicado no GitHub Pages.</div>`;
    });
})();
