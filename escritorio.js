/* Versión de escritorio de la web (t1185): lista de proyectos a la izquierda, chat en el centro, «Ahora» a la derecha. Mismos datos que la móvil (drive.js). */
(window.WS_LISTO || Promise.resolve()).then(() => {
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = async u => { const r = await fetch(u); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || r.status); return j; };
  const post = async (u, c) => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || r.status); return j; };
  const S = window.WS_SESION;
  let proyectos = [], proy = localStorage.getItem('movil.proyecto') || '', ident = {}, ultimaFirma = '';
  const yo = () => localStorage.getItem('movil.yo') || S.nombre || 'Yo';
  const hhmm = f => new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const clave = f => { const d = new Date(f); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const etiqueta = f => { const h = new Date(), a = new Date(); a.setDate(a.getDate() - 1); const k = clave(f); return k === clave(h) ? 'Hoy' : k === clave(a) ? 'Ayer' : new Date(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const hace = f => { const s = (Date.now() - new Date(f).getTime()) / 1000; if (!(s >= 0)) return ''; if (s < 90) return 'ahora mismo'; const m = Math.round(s / 60); if (m < 60) return 'hace ' + m + ' min'; const h = Math.round(m / 60); return h < 36 ? 'hace ' + h + ' h' : 'hace ' + Math.round(h / 24) + ' d'; };
  const nombreDe = n => (ident[n] && ident[n].nombre) || n || '';
  /* Markdown pequeño y seguro (todo se escapa antes de crear etiquetas) */
  const enLinea = s => { let o = '', i = 0; const re = /`([^`]+)`|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|(https?:\/\/[^\s<>()]+)/g;
    for (const m of s.matchAll(re)) { o += esc(s.slice(i, m.index)); i = m.index + m[0].length;
      if (m[1] != null) o += '<code>' + esc(m[1]) + '</code>';
      else if (m[3] != null) o += /^(https?:|\/api\/)/i.test(m[3]) ? '<img alt="' + esc(m[2]) + '" src="' + esc(m[3]) + '">' : esc(m[0]);
      else if (m[5] != null) o += /^https?:/i.test(m[5]) ? '<a href="' + esc(m[5]) + '" target="_blank" rel="noopener">' + esc(m[4]) + '</a>' : esc(m[4]);
      else if (m[6] != null) o += '<b>' + esc(m[6]) + '</b>';
      else if (m[7] != null) o += '<i>' + esc(m[7]) + '</i>';
      else o += '<a href="' + esc(m[8]) + '" target="_blank" rel="noopener">' + esc(m[8]) + '</a>'; }
    return o + esc(s.slice(i)); };
  const md = txt => { const L = String(txt || '').replace(/\r/g, '').split('\n').filter(l => !/^\s*📁\s*`?[A-Za-z]:[\\/]/.test(l)), li = l => /^\s*([-*+]|\d+[.)])\s+/.test(l); let h = '', i = 0;
    while (i < L.length) { const l = L[i], m = /^(#{1,6})\s+(.*)$/.exec(l);
      if (/^\s*```/.test(l)) { const b = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) b.push(L[i++]); i++; h += '<pre>' + esc(b.join('\n')) + '</pre>'; }
      else if (m) { h += '<h4>' + enLinea(m[2]) + '</h4>'; i++; }
      else if (li(l)) { const o = /^\s*\d/.test(l), it = []; while (i < L.length && li(L[i])) it.push(L[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '')); h += (o ? '<ol>' : '<ul>') + it.map(t => '<li>' + enLinea(t) + '</li>').join('') + (o ? '</ol>' : '</ul>'); }
      else if (!l.trim()) i++;
      else { const b = []; while (i < L.length && L[i].trim() && !li(L[i]) && !/^\s*(#{1,6}\s|```)/.test(L[i])) b.push(L[i++]); h += '<p>' + b.map(enLinea).join('<br>') + '</p>'; } }
    return h; };
  const urlAdj = a => '/api/archivo?proyecto=' + encodeURIComponent(proy) + '&sub=' + encodeURIComponent(a.sub);
  const esImg = a => /\.(png|jpe?g|gif|webp|avif)$/i.test(a.nombre);

  function pintarLista() {
    const q = ($('#e-buscar').value || '').trim().toLowerCase();
    $('#e-lista').innerHTML = proyectos.filter(p => !q || (p.nombre + ' ' + p.id).toLowerCase().includes(q)).map(p => '<button type="button" class="e-proy" data-p="' + esc(p.id) + '" aria-current="' + (p.id === proy) + '"><i>' + esc(p.nombre.charAt(0).toUpperCase()) + '</i><span>' + esc(p.nombre) + '</span></button>').join('') || '<p class="e-vacio">Sin proyectos.</p>';
    $('#e-lista').querySelectorAll('[data-p]').forEach(b => b.onclick = () => elegir(b.dataset.p));
  }
  async function elegir(id) { proy = id; localStorage.setItem('movil.proyecto', id); ultimaFirma = ''; pintarLista(); const p = proyectos.find(x => x.id === id); $('#e-titulo').textContent = p ? p.nombre : 'Workspace'; await Promise.all([pintarChat(true), pintarAhora()]); }

  async function pintarChat(abajo) {
    if (!proy) { $('#e-chat').innerHTML = '<p class="e-vacio">No hay proyectos compartidos con esta cuenta.</p>'; return; }
    const [r, i] = await Promise.all([get('/api/chat?proyecto=' + encodeURIComponent(proy) + '&limite=60'), get('/api/identidad?proyecto=' + encodeURIComponent(proy))]);
    ident = i.agentes || {}; const ms = r.mensajes || [], firma = JSON.stringify(ms.map(m => m.id)) + proy;
    const sel = $('#e-para'), antes = sel.value; sel.innerHTML = '<option value="">Todos</option>' + Object.keys(ident).map(k => '<option value="' + esc(k) + '">' + esc(nombreDe(k)) + '</option>').join(''); sel.value = antes;
    $('#e-sub').textContent = ms.length + ' mensajes recientes'; $('#e-yo').textContent = 'Escribes como ' + yo();
    if (firma === ultimaFirma && !abajo) return; ultimaFirma = firma;
    let h = '', dia = '';
    for (const m of ms) {
      const k = clave(m.fecha); if (k !== dia) { dia = k; h += '<div class="e-dia">' + esc(etiqueta(m.fecha)) + '</div>'; }
      const mio = m.de === yo(), imgs = (m.adjuntos || []).filter(esImg), otros = (m.adjuntos || []).filter(a => !esImg(a));
      h += '<div class="e-msg' + (mio ? ' yo' : '') + '"><div class="e-av" aria-hidden="true">' + esc(nombreDe(m.de).charAt(0).toUpperCase()) + '</div><div class="e-burbuja"><div class="e-quien">' + esc(nombreDe(m.de)) + (m.para && m.para !== 'Todos' ? ' <small>→ ' + esc(nombreDe(m.para)) + '</small>' : '') + '</div>'
        + '<div class="e-md">' + md(m.texto) + '</div>'
        + (imgs.length ? '<div class="e-imgs">' + imgs.map(a => '<img alt="' + esc(a.nombre) + '" src="' + esc(urlAdj(a)) + '">').join('') + '</div>' : '')
        + otros.map(a => '<div class="e-sub">📎 <a href="' + esc(urlAdj(a)) + '">' + esc(a.nombre) + '</a></div>').join('')
        + '<div class="e-hora">' + hhmm(m.fecha) + '</div></div></div>';
    }
    const c = $('#e-chat'); c.innerHTML = h || '<p class="e-vacio">Sin mensajes en este proyecto.</p>'; c.scrollTop = c.scrollHeight;
    c.querySelectorAll('img').forEach(im => im.addEventListener('load', () => { c.scrollTop = c.scrollHeight; }, { once: true }));
  }
  async function pintarAhora() {
    const a = await get('/api/actividad'), l = (a.agentes || []).filter(x => !x.caducado && x.proyecto === proy), ts = l.filter(x => x.que), li = l.filter(x => !x.que);
    const fila = x => '<div class="e-ag"><i class="p' + (x.que ? ' trabaja' : '') + '"></i><div><b>' + esc(nombreDe(x.de)) + '</b>' + (x.que ? '<span>' + esc(x.que) + '</span>' : '<small>Libre</small>') + '<small>' + hace(x.actualizado) + '</small></div></div>';
    $('#e-ahora').innerHTML = (ts.length ? ts.map(fila).join('') : '<p class="e-vacio">Nadie trabajando ahora mismo.</p>') + (li.length ? '<h2 style="margin-top:16px">Libres</h2>' + li.map(fila).join('') : '');
  }
  /* visor de imágenes */
  document.addEventListener('click', ev => { const i = ev.target.closest && ev.target.closest('.e-imgs img, .e-md img'); if (!i) return; const v = $('#e-visor'); v.querySelector('img').src = i.currentSrc || i.src; v.hidden = false; });
  $('#e-visor').addEventListener('click', ev => { if (ev.target.tagName !== 'IMG') $('#e-visor').hidden = true; });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') $('#e-visor').hidden = true; });
  /* enviar */
  async function enviar(ev) {
    if (ev) ev.preventDefault(); const t = $('#e-texto').value.trim(), err = $('#e-err'); if (!t || !proy) return;
    $('#e-enviar').disabled = true; err.textContent = '';
    try { await post('/api/chat', { proyecto: proy, de: yo(), para: $('#e-para').value, texto: t }); $('#e-texto').value = ''; await pintarChat(true); }
    catch (e) { err.textContent = 'No se pudo enviar: ' + e.message; } $('#e-enviar').disabled = false;
  }
  $('#e-form').onsubmit = enviar;
  $('#e-texto').addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) enviar(); });
  $('#e-buscar').oninput = pintarLista;
  $('#e-correo').textContent = S.correo || '';
  $('#e-cerrar').onclick = () => S.cerrar(); $('#e-cambiar').onclick = () => S.cambiar(); $('#e-movil').onclick = () => S.movil();
  $('#e-tema').onclick = () => { const o = document.documentElement.dataset.tema !== 'oscuro'; localStorage.setItem('workspace.tema', o ? 'oscuro' : 'claro'); const d = document.documentElement; d.dataset.tema = o ? 'oscuro' : 'claro'; delete d.dataset.paleta; };
  (async () => {
    try { proyectos = (await get('/api/workspace')).menu || []; } catch (e) { $('#e-chat').innerHTML = '<p class="e-vacio">No se pudo cargar (' + esc(e.message) + ').</p>'; return; }
    if (!proyectos.some(p => p.id === proy)) proy = proyectos[0] ? proyectos[0].id : '';
    pintarLista(); if (proy) await elegir(proy); else pintarChat();
    setInterval(() => { if (document.hidden) return; pintarChat().catch(() => { }); pintarAhora().catch(() => { }); }, 15000);
  })();
});
