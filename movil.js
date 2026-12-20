(window.WS_LISTO || Promise.resolve()).then(() => {
// Página móvil propia del Workspace (Kamaji, 19-dic-2026, el usuario: «versión móvil» y luego «mejorar el diseño como se ve en el móvil»).
// Cuatro zonas con datos reales de la API: Chats (como una app de mensajería), Ahora, Tareas y Destacado. v3: avatares de /api/identidad, burbujas, hoja de proyecto, contadores.
// Sin alert/confirm: los detalles y las listas, en un <dialog> propio (hoja inferior).
(() => {
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = async u => { const r = await fetch(u, { headers: { 'X-Workspace': '1' } }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const post = async (u, c) => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Workspace': '1' }, body: JSON.stringify(c) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || r.status); return j; };
  const ZONAS = { chats: 'Chats', ahora: 'Ahora', tareas: 'Tareas', destacado: 'Destacado' };
  let proyectos = [], proy = localStorage.getItem('movil.proyecto') || 'workspace', zona = 'chats', para = '', responde = null;   /* responde: {id, de} del mensaje al que se contesta */
  const MSGS = {};   /* id -> mensaje, para el menú ⋯ */
  const identidades = {};
  const yo = () => localStorage.getItem('movil.yo') || (window.WS_SESION && window.WS_SESION.nombre) || 'Yo';
  const hhmm = f => { try { return new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  const claveDia = f => { const d = new Date(f); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const etiquetaDia = f => { const d = new Date(), a = new Date(); a.setDate(a.getDate() - 1); const k = claveDia(f); return k === claveDia(d) ? 'Hoy' : k === claveDia(a) ? 'Ayer' : new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
  const hace = f => { const s = (Date.now() - new Date(f).getTime()) / 1000; if (!(s >= 0)) return ''; if (s < 90) return 'ahora mismo'; const m = Math.round(s / 60); if (m < 60) return 'hace ' + m + ' min'; const h = Math.round(m / 60); if (h < 36) return 'hace ' + h + ' h'; return 'hace ' + Math.round(h / 24) + ' d'; };
  /* 20-dic-2026 (el usuario): Ahora, Tareas y los contadores solo del proyecto elegido; en «workspace» (vista general) se ve todo */
  const delProy = x => proy === 'workspace' || x.proyecto === proy;
  const nombreProy = id => (proyectos.find(p => p.id === id) || {}).nombre || id || '';

  /* Equipo de cada proyecto, igual que agentesDe() del escritorio (Kamaji, 20-dic-2026, el usuario: «Ahora» enseña a todo el equipo; el que no trabaja aquí, libre) */
  const AGENTES = ['Claude', 'Kamaji', 'Recepción', 'Bender', 'ChatGPT', 'Gemini', 'Miyazaki', 'Wall-E', 'Uematsu', 'Satsuki', 'Shizuku', 'Finanzas', 'Ollama', 'Hermes'];
  const SOLO_MARCADOS = ['Finanzas', 'Recepción', 'Gemini'], ANTES_2NOV = ['Claude', 'Bender', 'ChatGPT', 'Miyazaki', 'Wall-E', 'Uematsu'];
  const POR_DEFECTO = { gemini: ['Claude', 'Kamaji', 'Gemini'], quasimodo: ['Claude', 'Kamaji', 'Bender', 'ChatGPT', 'Miyazaki', 'Wall-E', 'Uematsu', 'Satsuki', 'Shizuku'] };
  const equipoDe = id => { const p = proyectos.find(x => x.id === id) || { id };
    if (!Array.isArray(p.agentes)) return POR_DEFECTO[p.id] ? [...POR_DEFECTO[p.id]] : AGENTES.filter(n => !SOLO_MARCADOS.includes(n));
    const con = Array.isArray(p.agentesConocidos) ? p.agentesConocidos : p.agentes.some(n => !ANTES_2NOV.includes(n)) ? AGENTES : ANTES_2NOV;
    const l = [...p.agentes, ...AGENTES.filter(n => !p.agentes.includes(n) && !con.includes(n) && !SOLO_MARCADOS.includes(n))];
    const k = l.indexOf('Kamaji'); if (k >= 0 && l.includes('Claude')) { l.splice(k, 1); l.splice(l.indexOf('Claude') + 1, 0, 'Kamaji'); }
    return l; };

  let ARBOL = [];
  async function listaProyectos() {
    if (proyectos.length) return proyectos;
    const d = await get('/api/workspace'), out = [];
    /* también los de las subcategorías (grupos): Juegos › Godot › Quasimodo no salía (el usuario, 20-dic-2026: «debería ver todos los proyectos…
       organizados como los tengo aquí por categorías»). ARBOL = las categorías del menú, para la hoja de «Proyecto» */
    const rama = (m, ruta) => { const hijos = []; for (const x of m || []) {
      if (x.proyectos || x.grupos) { const sub = rama([...(x.proyectos || []), ...(x.grupos || [])], [...ruta, (x.icono ? x.icono + ' ' : '') + (x.nombre || x.id)]); if (sub.length) hijos.push({ cat: x.nombre || x.id, icono: x.icono || '', hijos: sub }); }
      else if (x.id && !out.some(o => o.id === x.id)) { out.push({ id: x.id, nombre: x.nombre || x.id, agentes: x.agentes, agentesConocidos: x.agentesConocidos }); hijos.push({ id: x.id, nombre: x.nombre || x.id }); }
    } return hijos; };
    ARBOL = rama(d.menu, []);
    return proyectos = out;
  }
  // Nombre y avatar de cada agente EN ese proyecto (como en el Workspace).
  async function identidad(p) { if (!p) return {}; if (!identidades[p]) identidades[p] = get('/api/identidad?proyecto=' + encodeURIComponent(p)).then(j => j.agentes || {}).catch(() => ({})); return identidades[p]; }
  const urlAv = (a, id) => a && a.startsWith('imagenes/') ? '/api/archivo?proyecto=' + encodeURIComponent(id) + '&sub=' + encodeURIComponent('- Workspace/- Portada/' + a) : a;
  const avatar = (ag, de, peq, id) => { const x = ag && ag[de], c = 'm-av' + (peq ? ' peq' : ''); const nom = (x && x.nombre) || de || '?'; return x && x.avatar ? '<img class="' + c + '" alt="" data-ini="' + esc(nom.trim().charAt(0).toUpperCase()) + '" src="' + esc(urlAv(x.avatar, id || proy)) + '">' : '<span class="' + c + '" aria-hidden="true">' + esc(nom.trim().charAt(0).toUpperCase()) + '</span>'; };
  // Si un avatar no existe (ruta vieja en la identidad), se pinta la inicial en su lugar.
  /* Visor de imágenes propio con botón de cerrar (Kamaji, 20-dic-2026, el usuario: «mejorar el visor del móvil, poner botón de cerrar»). */
  function abrirVisor(src, alt) {
    const v = document.createElement('div'); v.className = 'm-visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Imagen');
    v.innerHTML = '<button type="button" class="m-visor-x" aria-label="Cerrar imagen">✕</button><img alt="">';
    const im = v.querySelector('img'); im.src = src; im.alt = alt || '';
    const cerrar = () => { v.remove(); document.removeEventListener('keydown', tecla); }, tecla = e => { if (e.key === 'Escape') cerrar(); };
    v.addEventListener('click', e => { if (e.target !== im) cerrar(); }); document.addEventListener('keydown', tecla); document.body.appendChild(v);
  }
  document.addEventListener('click', ev => { const i = ev.target.closest && ev.target.closest('.m-imgs img, .m-burbuja img:not(.m-av)'); if (!i || i.classList.contains('m-av')) return; ev.preventDefault(); abrirVisor(i.currentSrc || i.src, i.alt); });
  document.addEventListener('error', ev => { const i = ev.target; if (i && i.tagName === 'IMG' && i.classList.contains('m-av')) { const s = document.createElement('span'); s.className = i.className; s.textContent = i.dataset.ini || '?'; i.replaceWith(s); } }, true);
  const nombreDe = (ag, de) => (ag && ag[de] && ag[de].nombre) || de || '';

  // Markdown pequeño y seguro (Kamaji, 19-dic-2026, el usuario): todo se escapa antes; solo se crean etiquetas conocidas. Enlaces: solo http(s); imágenes: de /api/archivo o http(s).
  const enLinea = s => { let o = '', i = 0; const re = /`([^`]+)`|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|(https?:\/\/[^\s<>()]+)/g;
    for (const m of s.matchAll(re)) { o += esc(s.slice(i, m.index)); i = m.index + m[0].length;
      if (m[1] != null) o += '<code>' + esc(m[1]) + '</code>';
      else if (m[3] != null) o += /^(https?:|\/api\/)/i.test(m[3]) ? '<img alt="' + esc(m[2]) + '" loading="lazy" src="' + esc(m[3]) + '">' : esc(m[0]);
      else if (m[5] != null) o += /^https?:/i.test(m[5]) ? '<a href="' + esc(m[5]) + '" target="_blank" rel="noopener">' + enLinea(m[4]) + '</a>' : enLinea(m[4]);
      else if (m[6] != null || m[7] != null) o += '<b>' + enLinea(m[6] ?? m[7]) + '</b>';
      else if (m[8] != null) o += '<i>' + enLinea(m[8]) + '</i>';
      else o += '<a href="' + esc(m[9]) + '" target="_blank" rel="noopener">' + esc(m[9]) + '</a>'; }
    return o + esc(s.slice(i)); };
  const md = txt => { const L = String(txt || '').replace(/\r\n?/g, '\n').split('\n').filter(l => !/^\s*📁\s*`?[A-Za-z]:[\\/]/.test(l)) /* «📁 ruta» es local del PC: en el móvil no sale (el usuario, 20-dic-2026) */, li = l => /^\s*([-*+]|\d+[.)])\s+/.test(l); let h = '', i = 0;
    while (i < L.length) { const l = L[i], m = /^(#{1,6})\s+(.*)$/.exec(l);
      if (/^\s*```/.test(l)) { const b = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) b.push(L[i++]); i++; h += '<pre>' + esc(b.join('\n')) + '</pre>'; }
      else if (m) { h += '<h4>' + enLinea(m[2]) + '</h4>'; i++; }
      else if (li(l)) { const o = /^\s*\d/.test(l), it = []; while (i < L.length && li(L[i])) it.push(L[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '')); h += (o ? '<ol>' : '<ul>') + it.map(t => '<li>' + enLinea(t) + '</li>').join('') + (o ? '</ol>' : '</ul>'); }
      else if (!l.trim()) i++;
      else { const b = []; while (i < L.length && L[i].trim() && !li(L[i]) && !/^\s*(#{1,6}\s|```)/.test(L[i])) b.push(L[i++]); h += '<p>' + b.map(enLinea).join('<br>') + '</p>'; } }
    return h; };

  const urlAdj = a => '/api/archivo?proyecto=' + encodeURIComponent(proy) + '&sub=' + encodeURIComponent(a.sub);
  const esImg = a => /\.(png|jpe?g|gif|webp|avif)$/i.test(a.nombre), esAudio = a => /\.(webm|ogg|oga|m4a|mp3|wav|opus)$/i.test(a.nombre);

  // Hoja inferior (un <dialog> con el estilo del Workspace).
  const hoja = (titulo, html, alCerrar) => { const d = $('#m-dialogo'); d.innerHTML = '<h3>' + esc(titulo) + '</h3>' + html + '<button class="m-cerrar" type="button">Cerrar</button>'; d.querySelector('.m-cerrar').onclick = () => d.close(); d.onclick = ev => { if (ev.target === d) d.close(); }; if (!d.open) d.showModal(); return d; };

  const preguntas = async () => { const pq = await get('/api/chat/pendientes?proyecto=' + encodeURIComponent(proy) + '&persona=' + encodeURIComponent(yo())).catch(() => ({ pendientes: [] })); return pq.pendientes || []; };
  const htmlPregunta = (q, ag) => '<div class="m-tarjeta m-pend" data-q="' + esc(q.id) + '" data-de="' + esc(q.de) + '" data-titulo="' + esc(q.titulo) + '"><h3>Pregunta: ' + esc(q.titulo || 'sin título') + '</h3><div class="m-meta" style="display:flex;gap:6px;align-items:center">' + avatar(ag, q.de, true) + esc(nombreDe(ag, q.de)) + ' · ' + hace(q.fecha) + '</div>'
    + (q.texto ? '<details style="margin-top:6px"><summary>Leer el mensaje</summary><div class="m-md">' + md(q.texto) + '</div></details>' : '')
    + '<div class="m-ops">' + (q.opciones || []).map(o => '<button type="button" data-n="' + esc(o.n) + '" data-texto="' + esc(o.texto) + '"><b>' + esc(o.n) + ')</b> ' + esc(o.texto) + '</button>').join('') + '</div>'
    + '<input class="m-detalle" placeholder="Detalle o tu respuesta" aria-label="Detalle"><button class="m-enviar-dec" type="button">Enviar decisión</button><span class="m-err"></span></div>';

  const zonas = {
    async chats() {
      const [r, ag, pend] = await Promise.all([get('/api/chat?proyecto=' + encodeURIComponent(proy) + '&limite=40'), identidad(proy), preguntas()]);
      const ms = (r.mensajes || []).slice().sort((a, b) => new Date(a.fecha) - new Date(b.fecha));   /* la API ya da los últimos 40 del más viejo al más nuevo: abajo, el último */
      let h = '', dia = '', prev = null;
      for (const m of ms) {
        const k = claveDia(m.fecha); if (k !== dia) { dia = k; prev = null; h += '<div class="m-dia"><span>' + etiquetaDia(m.fecha) + '</span></div>'; }
        const mio = m.de === yo(), t = m.texto || '', largo = t.length > 600, imgs = (m.adjuntos || []).filter(esImg), auds = (m.adjuntos || []).filter(esAudio), otros = (m.adjuntos || []).filter(a => !esImg(a) && !esAudio(a));
        const cont = prev && prev.de === m.de && (new Date(m.fecha) - new Date(prev.fecha)) < 5 * 60000; prev = m;
        MSGS[m.id] = m;
        /* el tema: la primera línea en negrita («**Título** 🎮») va a la cabecera, al lado del nombre (el usuario, 19-dic) */
        const lin = t.split('\n'), mt = /^\s*\*\*(.+?)\*\*\s*(.*)$/.exec(lin[0] || ''), tema = mt ? (mt[1] + (mt[2] ? ' ' + mt[2] : '')).trim() : '', cuerpo = mt ? lin.slice(1).join('\n').replace(/^\s+/, '') : t;
        const mas = '<button type="button" class="m-mas" data-msg="' + esc(m.id) + '" aria-label="Opciones del mensaje">⋯</button>';
        const cab = mio ? '<div class="m-cab-msg"><div class="m-cab-tx">' + (tema ? '<div class="m-tema">' + esc(tema) + '</div>' : '') + '</div>' + mas + '</div>'
          : '<div class="m-cab-msg">' + (cont ? '' : avatar(ag, m.de, true)) + '<div class="m-cab-tx">' + (cont ? '' : '<div class="m-quien">' + esc(nombreDe(ag, m.de)) + (m.paraCab && m.paraCab !== yo() ? ' <small>→ ' + esc(nombreDe(ag, m.paraCab)) + '</small>' : '') + '</div>') + (tema ? '<div class="m-tema">' + esc(tema) + '</div>' : '') + '</div>' + mas + '</div>';
        h += '<div class="m-fila-msg' + (mio ? ' yo' : '') + (cont ? ' cont' : '') + (tema ? '' : ' sin-tema') + '">'
          + '<div class="m-burbuja">' + cab
          + (largo ? '<details><summary>' + esc(cuerpo.replace(/[*_`#]/g, '').slice(0, 90)) + '…</summary><div class="m-md">' + md(cuerpo) + '</div></details>' : (cuerpo.trim() ? '<div class="m-md">' + md(cuerpo) + '</div>' : ''))
          + (imgs.length ? '<div class="m-imgs">' + imgs.map(a => '<a href="' + esc(urlAdj(a)) + '" target="_blank"><img loading="lazy" alt="' + esc(a.nombre) + '" src="' + esc(urlAdj(a)) + '"></a>').join('') + '</div>' : '')
          + auds.map(a => '<audio class="m-audio" controls preload="none" src="' + esc(urlAdj(a)) + '"></audio>').join('')
          + otros.map(a => '<div class="m-meta">📎 <a href="' + esc(urlAdj(a)) + '" target="_blank">' + esc(a.nombre) + '</a></div>').join('')
          + '<div class="m-hora">' + hhmm(m.fecha) + '</div></div></div>';
      }
      return (pend.length ? '<button class="m-aviso" data-ir="destacado">' + pend.length + (pend.length === 1 ? ' pregunta espera' : ' preguntas esperan') + ' tu respuesta <span>Ver ›</span></button>' : '') + (h || '<p class="m-vacio">Sin mensajes en este proyecto.</p>');
    },
    async ahora() {
      const r = await get('/api/actividad'); let todos = (r.agentes || []).filter(a => !a.caducado && delProy(a));
      /* 20-dic-2026 (el usuario): en un proyecto salen TODOS los de su equipo, con su nombre; el que no trabaja en ESTE proyecto, «Libre» */
      await listaProyectos();
      if (proy !== 'workspace') todos = equipoDe(proy).map(de => todos.find(a => a.de === de && a.que) || { de, que: '', proyecto: proy, actualizado: ((r.agentes || []).find(a => a.de === de && !a.instancia) || {}).actualizado });
      const card = async a => { const ag = await identidad(a.proyecto), trabaja = !!a.que;
        /* 20-dic-2026 (el usuario): punto verde = libre; en vez de «Libre», su rol; y la tarjeta se pulsa para escribirle (texto, voz o adjuntos) */
        const x = (ag && ag[a.de]) || {}, rol = x.especialidad || x.funciones || '';
        return '<button type="button" class="m-tarjeta m-agente' + (trabaja ? '' : ' libre') + '" data-escribir="' + esc(a.de) + '" data-p="' + esc(a.proyecto || '') + '" title="Escribir a ' + esc(nombreDe(ag, a.de)) + '">' + avatar(ag, a.de, false, a.proyecto) + '<div><h3><i class="m-punto' + (trabaja ? ' trabaja' : ' libre') + '" title="' + (trabaja ? 'Trabajando' : 'Libre') + '"></i>' + esc(nombreDe(ag, a.de)) + '</h3>'
          + (trabaja ? '<div class="m-que">' + esc(a.que) + '</div>' : '') + (rol && !trabaja ? '<div class="m-que m-rol">' + esc(rol) + '</div>' : '') + '<div class="m-meta">' + (trabaja ? '' : 'Libre · ') + (a.proyecto && a.proyecto !== proy ? esc(nombreProy(a.proyecto)) + ' · ' : '') + hace(a.actualizado) + '</div></div><span class="m-escribir" aria-hidden="true">✎</span></button>'; };
      const tr = todos.filter(a => a.que), li = todos.filter(a => !a.que);
      return (r.paradoTodo ? '<div class="m-tarjeta m-pend"><h3>Parada solicitada</h3></div>' : '')
        + (tr.length ? '<div class="m-seccion">Trabajando (' + tr.length + ')</div>' + (await Promise.all(tr.map(card))).join('') : '<p class="m-vacio">Nadie trabajando ahora mismo.</p>')
        + (li.length ? '<div class="m-seccion">Libres</div>' + (await Promise.all(li.map(card))).join('') : '');
    },
    async tareas() {
      const r = await get('/api/tareas'), hoy = r.hoy || new Date().toISOString().slice(0, 10), todas = (r.tareas || []).filter(t => delProy(t) && t.estado !== 'hecho' && t.estado !== 'hecha');
      const venc = todas.filter(t => t.fecha && t.fecha < hoy), resto = todas.filter(t => !venc.includes(t));
      const curso = resto.filter(t => t.estado === 'curso'), pend = resto.filter(t => t.estado !== 'curso').sort((a, b) => (a.prioridad ?? 2) - (b.prioridad ?? 2));
      const NP = ['Muy alta', 'Alta', 'Normal', 'Baja', 'Mínima'];
      const fila = async t => { const ag = await identidad(t.proyecto), p = t.prioridad ?? 2;
        return '<button class="m-tarjeta m-tarea" data-t="' + esc(t.id) + '"><h3>' + esc(t.titulo) + '</h3><div class="m-meta">' + esc(nombreProy(t.proyecto) || '—') + (t.fecha ? ' · <span' + (t.fecha < hoy ? ' class="m-venc"' : '') + '>' + esc(t.fecha) + '</span>' : '') + '</div>'
          + '<div class="m-fila-t"><span class="m-pri p' + p + '">' + (NP[p] || 'Normal') + '</span>' + (t.responsable ? '<span class="m-resp">' + avatar(ag, t.responsable, true, t.proyecto) + esc(nombreDe(ag, t.responsable)) + '</span>' : '') + '</div></button>'; };
      const grupo = async (cl, tit, l, max) => l.length ? '<div class="m-grupo-' + cl + '"><div class="m-seccion">' + tit + ' (' + l.length + ')</div>' + (await Promise.all(l.slice(0, max).map(fila))).join('') + (l.length > max ? '<p class="m-meta" style="text-align:center">y ' + (l.length - max) + ' más</p>' : '') + '</div>' : '';
      const h = await grupo('venc', 'Vencidas', venc, 30) + await grupo('curso', 'En curso', curso, 30) + await grupo('pend', 'Pendientes', pend, 30);
      return h || '<p class="m-vacio">Sin tareas abiertas.</p>';
    },
    async destacado() {
      const [r, ag, pend] = await Promise.all([get('/api/ws?proyecto=' + encodeURIComponent(proy)), identidad(proy), preguntas()]), t = r.portada && r.portada.texto;
      return pend.map(q => htmlPregunta(q, ag)).join('') + (t && t.trim() ? '<div class="m-tarjeta m-dest"><div class="m-dest-t">Destacado</div><div class="m-md">' + md(t.slice(0, 4000)) + '</div></div>' : '<p class="m-vacio">Sin nada destacado en este proyecto.</p>');
    },
  };

  // Compositor tipo WhatsApp (Kamaji, 19-dic-2026, el usuario): píldora con el texto y 📎 dentro, y fuera un botón redondo que es 🎤 con la caja vacía y ➤ con texto; mensajes de voz con Whisper en el servidor.
  const ICONO_ENVIAR = '<svg viewBox="0 0 24 24"><path d="M3 20.5l18-8.5L3 3.5v6.6l11 1.9-11 1.9z"/></svg>';
  const ICONO_MIC = '<svg viewBox="0 0 24 24"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4.5a7.5 7.5 0 0 0 6.75 7.46V22h1.5v-3.04A7.5 7.5 0 0 0 19.5 11.5z"/></svg>';
  const ICONO_CLIP = '<svg viewBox="0 0 24 24"><path d="M16.5 6.5v9.8a4.5 4.5 0 0 1-9 0V5.8a3 3 0 0 1 6 0v9.7a1.5 1.5 0 0 1-3 0V6.5H9.5v9a3 3 0 0 0 6 0V5.8a4.5 4.5 0 0 0-9 0v10.5a6 6 0 0 0 12 0V6.5z"/></svg>';
  const ICONO_BASURA = '<svg viewBox="0 0 24 24"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/></svg>';
  let adjuntosPend = [];        /* [{nombre, datos}] por enviar */
  let grab = null;              /* {rec, trozos, flujo, t0, timer} mientras se graba */
  const aBase64 = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(r.error); r.readAsDataURL(f); });
  const mmss = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function pararFlujo() { if (grab) { clearInterval(grab.timer); try { grab.flujo.getTracks().forEach(t => t.stop()); } catch (e) { } } }
  async function empezarGrabar() {
    const err = $('#m-err');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { err.textContent = 'El micrófono necesita https o localhost.'; return; }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true }), tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
      const rec = tipo ? new MediaRecorder(flujo, { mimeType: tipo }) : new MediaRecorder(flujo), trozos = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) trozos.push(e.data); };
      grab = { rec, trozos, flujo, t0: Date.now(), tipo: rec.mimeType || tipo || 'audio/webm' };
      rec.start(250); err.textContent = '';
      grab.timer = setInterval(() => { const c = $('#m-rec-t'); if (c) c.textContent = mmss(Date.now() - grab.t0); }, 250);
      pintarCaja();
    } catch (e) { grab = null; err.textContent = (e && e.name === 'NotAllowedError') ? 'Permiso de micrófono denegado.' : 'El micrófono necesita https o localhost (' + (e && e.name || 'error') + ').'; }
  }
  function cancelarGrabar() { if (!grab) return; try { grab.rec.onstop = null; grab.rec.stop(); } catch (e) { } pararFlujo(); grab = null; pintarCaja(); }
  async function enviarVoz() {
    if (!grab) return; const g = grab, err = $('#m-err');
    const blob = await new Promise(ok => { g.rec.onstop = () => ok(new Blob(g.trozos, { type: g.tipo })); try { g.rec.stop(); } catch (e) { ok(new Blob(g.trozos, { type: g.tipo })); } });
    pararFlujo(); grab = null;
    if (blob.size < 200) { err.textContent = 'No se grabó nada.'; pintarCaja(); return; }
    const cajaE = $('#m-caja'); if (cajaE) cajaE.innerHTML = '<div class="m-rec"><span class="m-rec-t">Transcribiendo…</span></div>';
    try {
      const ext = /ogg/.test(g.tipo) ? 'ogg' : /mp4/.test(g.tipo) ? 'm4a' : 'webm';
      await post('/api/chat/voz', Object.assign({ proyecto: proy, de: yo(), para, nombre: 'voz.' + ext, datos: await aBase64(blob) }, responde ? { responde: responde.id } : {}));
      responde = null; await pintar();
    } catch (e) { err.textContent = 'No se pudo enviar el audio: ' + e.message; pintarCaja(); }
  }
  /* la caja (píldora + botón redondo): se repinta sola al escribir, adjuntar o grabar, sin tocar los chips */
  function pintarCaja() {
    const caja = $('#m-caja'); if (!caja) return;
    const borrador = ($('#m-texto') || {}).value || '';
    if (grab) {
      caja.innerHTML = '<div class="m-rec"><button type="button" class="m-rec-x" id="m-rec-cancel" aria-label="Cancelar">' + ICONO_BASURA + '</button><i class="m-rec-punto"></i><span class="m-rec-t" id="m-rec-t">' + mmss(Date.now() - grab.t0) + '</span><span class="m-rec-cancel-txt">Grabando…</span></div><button type="button" class="m-redondo" id="m-rec-ok" aria-label="Enviar audio">' + ICONO_ENVIAR + '</button>';
      $('#m-rec-cancel').onclick = cancelarGrabar; $('#m-rec-ok').onclick = enviarVoz; return;
    }
    caja.innerHTML = '<div class="m-pildora"><textarea id="m-texto" rows="1" placeholder="Mensaje" aria-label="Mensaje"></textarea><button type="button" class="m-clip" id="m-clip" aria-label="Adjuntar">' + ICONO_CLIP + '</button><input type="file" id="m-file" multiple hidden></div>'
      + '<button type="submit" class="m-redondo" id="m-redondo"></button>';
    const tx = $('#m-texto'); tx.value = borrador;
    const estado = () => { const b = $('#m-redondo'), hay = tx.value.trim() || adjuntosPend.length; b.type = hay ? 'submit' : 'button'; b.innerHTML = hay ? ICONO_ENVIAR : ICONO_MIC; b.setAttribute('aria-label', hay ? 'Enviar' : 'Grabar mensaje de voz'); b.classList.toggle('mic', !hay); };
    const ajustar = () => { tx.style.height = 'auto'; tx.style.height = Math.min(tx.scrollHeight, 120) + 'px'; };
    tx.oninput = () => { ajustar(); estado(); }; ajustar(); estado();
    $('#m-redondo').onclick = ev => { if ($('#m-redondo').type === 'button') { ev.preventDefault(); empezarGrabar(); } };
    $('#m-clip').onclick = () => $('#m-file').click();
    $('#m-file').onchange = async ev => { const err = $('#m-err'); try { for (const f of ev.target.files) { if (f.size > 20 * 1048576) { err.textContent = f.name + ' pasa de 20 MB.'; continue; } adjuntosPend.push({ nombre: f.name, datos: await aBase64(f) }); } } catch (e) { err.textContent = 'No se pudo leer el archivo.'; } pintarAdj(); estado(); };
    pintarAdj();
  }
  function pintarAdj() {
    const z = $('#m-adj'); if (!z) return;
    z.innerHTML = adjuntosPend.map((a, i) => '<button type="button" class="m-chip" data-i="' + i + '">📎 ' + esc(a.nombre) + ' ✕</button>').join('');
    z.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { adjuntosPend.splice(+b.dataset.i, 1); pintarAdj(); const r = $('#m-redondo'), tx = $('#m-texto'); if (r && tx) { const hay = tx.value.trim() || adjuntosPend.length; r.type = hay ? 'submit' : 'button'; r.innerHTML = hay ? ICONO_ENVIAR : ICONO_MIC; r.classList.toggle('mic', !hay); } });
  }
  async function pintarPie() {
    const pie = $('#m-pie');
    if (zona !== 'chats') { pie.innerHTML = ''; return; }
    const ag = await identidad(proy), borrador = ($('#m-texto') || {}).value || '';
    pie.innerHTML = '<form class="m-pie-caja" id="m-form"><div class="m-chips"><button type="button" class="m-chip' + (para ? '' : ' gris') + '" id="m-chip-para">Para: ' + esc(para ? nombreDe(ag, para) : 'nadie en concreto') + '</button><button type="button" class="m-chip gris" id="m-chip-de">De: ' + esc(yo()) + '</button>' + (responde ? '<button type="button" class="m-chip" id="m-chip-resp">↩ Respondiendo a ' + esc(nombreDe(ag, responde.de)) + ' ✕</button>' : '') + '</div>'
      + '<div class="m-chips" id="m-adj"></div><div class="m-caja" id="m-caja"></div><span class="m-err" id="m-err"></span></form>';
    pintarCaja(); const tx = $('#m-texto'); if (tx) { tx.value = borrador; tx.dispatchEvent(new Event('input')); }
    $('#m-chip-para').onclick = () => { const d = hoja('Para quién', '<button class="m-hoja-op" data-v="" aria-current="' + !para + '"><b>Nadie en concreto</b></button>' + Object.keys(ag).map(k => '<button class="m-hoja-op" data-v="' + esc(k) + '" aria-current="' + (k === para) + '">' + avatar(ag, k) + '<b>' + esc(nombreDe(ag, k)) + '</b></button>').join(''));
      d.querySelectorAll('.m-hoja-op').forEach(b => b.onclick = () => { para = b.dataset.v; d.close(); pintarPie(); }); };
    if ($('#m-chip-resp')) $('#m-chip-resp').onclick = () => { responde = null; pintarPie(); };
    $('#m-chip-de').onclick = () => { const d = hoja('Quién escribe', '<input class="m-detalle" id="m-de-in" aria-label="Tu nombre" value="' + esc(yo()) + '"><button class="m-enviar-dec" id="m-de-ok" type="button">Guardar</button>'); d.querySelector('#m-de-ok').onclick = () => { const v = d.querySelector('#m-de-in').value.trim(); if (v) localStorage.setItem('movil.yo', v); d.close(); pintar(); }; };
    $('#m-form').onsubmit = async ev => { ev.preventDefault(); const tx2 = $('#m-texto'), t = tx2 ? tx2.value.trim() : '', err = $('#m-err');
      if (!t && !adjuntosPend.length) return;
      const sub = $('#m-redondo');
      try { if (sub) sub.disabled = true; await post('/api/chat', Object.assign({ proyecto: proy, de: yo(), para, pide: '', texto: t, adjuntos: adjuntosPend }, responde ? { responde: responde.id } : {})); tx2.value = ''; adjuntosPend = []; responde = null; err.textContent = ''; await pintar(); }
      catch (e) { err.textContent = 'No se pudo enviar: ' + e.message; if (sub) sub.disabled = false; } };
  }

  // Contadores de la barra: preguntas sin responder (Chats), agentes trabajando (punto en Ahora), tareas vencidas (Tareas).
  function marca(z, n, punto) { const e = document.querySelector('.m-pestanas [data-z=' + z + '] em'); if (!e) return; e.hidden = !n; e.className = punto ? 'punto' : ''; e.textContent = punto ? '' : n > 99 ? '99+' : n; }
  async function contadores() {
    try { marca('chats', (await preguntas()).length); } catch { /* sin dato */ }
    try { const a = await get('/api/actividad'); marca('ahora', (a.agentes || []).filter(x => !x.caducado && x.que && delProy(x)).length, true); } catch { /* sin dato */ }
    try { const r = await get('/api/tareas'), hoy = r.hoy || ''; marca('tareas', (r.tareas || []).filter(t => delProy(t) && t.estado !== 'hecho' && t.estado !== 'hecha' && t.fecha && t.fecha < hoy).length); } catch { /* sin dato */ }
  }

  /* Cabecera: el logo del proyecto centrado (el de su portada); sin logo, su nombre centrado y más grande (el usuario, 20-dic-2026) */
  const LOGOS = {};
  async function ponerLogo(id) {
    if (!(id in LOGOS)) { LOGOS[id] = null; try { const w = await get('/api/ws?proyecto=' + encodeURIComponent(id)); const im = w && w.portada && w.portada.imagen; LOGOS[id] = im ? '/api/archivo?proyecto=' + encodeURIComponent(id) + '&sub=' + encodeURIComponent(im) : ''; } catch { LOGOS[id] = ''; } }
    if (id !== proy) return;
    const t = $('#m-proy .m-proy-t'), url = LOGOS[id];
    let img = t.querySelector('.m-logo');
    if (url) { if (!img) { img = document.createElement('img'); img.className = 'm-logo'; img.alt = ''; t.prepend(img); img.onerror = () => { LOGOS[id] = ''; t.classList.remove('con-logo'); img.remove(); }; img.onload = () => tallaLogo(img); } if (img.getAttribute('src') !== url) img.src = url; img.alt = nombreProy(id); t.classList.add('con-logo'); }
    else { if (img) img.remove(); t.classList.remove('con-logo'); }
  }
  /* Tamaño del logo (el usuario, 20-dic-2026: Quasimodo, Flora Arcana y AuraDrop quedaban pequeños; Ocre, grande y pegado): según su DETALLE.
     Las ilustraciones (mucho borde dentro: Quasimodo 0,51, Flora 0,55, AuraDrop 0,40) llenan la zona; un rótulo de letras lisas (Ocre 0,16)
     sale más pequeño. Detalle = píxeles con borde / píxeles opacos, a 240 px de ancho */
  function detalleLogo(img) {
    try { const w = 240, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth)), c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
      const g = i => (d[i] + d[i + 1] + d[i + 2]) / 3; let op = 0, borde = 0;
      for (let y = 0; y < h - 1; y++) for (let xx = 0; xx < w - 1; xx++) { const i = (y * w + xx) * 4; if (d[i + 3] <= 128) continue; op++; if (Math.abs(g(i) - g(i + 4)) > 25 || Math.abs(g(i) - g(i + w * 4)) > 25) borde++; }
      return op ? borde / op : .5; } catch { return .5; }
  }
  function tallaLogo(img) {
    const r = img.naturalWidth / img.naturalHeight; if (!r) return;
    const t = Math.max(0, Math.min(1, (detalleLogo(img) - .15) / .25)), maxW = Math.min(window.innerWidth - 120, 250);
    const ancho = Math.min(maxW, 160 + (250 - 160) * t), h = Math.max(36, Math.min(80, ancho / r));
    img.style.height = Math.round(h) + 'px';
  }
  async function pintar(animar) {
    /* al cambiar de pestaña o de proyecto, el cargando sale EN EL ACTO (el usuario, 20-dic: «tarda en salir y parece que no le has dado») */
    if (animar) { const c0 = $('#m-cuerpo'); c0.innerHTML = '<div class="m-cargando" role="status" aria-label="Cargando"><i></i><span>Cargando…</span></div>'; document.querySelectorAll('.m-pestanas button').forEach(b => b.setAttribute('aria-selected', b.dataset.z === zona)); if (zona !== 'chats') $('#m-pie').innerHTML = ''; }
    const lista = await listaProyectos().catch(() => []);
    const conProyecto = true;   /* 20-dic: todas las zonas son del proyecto elegido */
    $('#m-zona').textContent = conProyecto ? ZONAS[zona] : 'Workspace';
    $('#m-titulo').textContent = conProyecto ? nombreProy(proy) : ZONAS[zona];
    ponerLogo(proy);
    $('#m-proy').classList.toggle('fijo', !conProyecto);
    document.querySelectorAll('.m-pestanas button').forEach(b => b.setAttribute('aria-selected', b.dataset.z === zona));
    const c = $('#m-cuerpo'), z0 = zona;
    let h; try { h = await zonas[zona](); } catch (e) { h = '<p class="m-vacio">No se pudo cargar (' + esc(e.message) + ').</p>'; }
    if (z0 !== zona) return;
    const y = c.scrollTop; c.innerHTML = h; c.classList.remove('entra'); if (animar) { void c.offsetWidth; c.classList.add('entra'); }
    c.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
    c.querySelectorAll('[data-escribir]').forEach(b => b.onclick = async () => {   /* escribirle desde Ahora: a su chat, con «Para» puesto */
      if (b.dataset.p && b.dataset.p !== proy && proy === 'workspace') { proy = b.dataset.p; localStorage.setItem('movil.proyecto', proy); }
      para = b.dataset.escribir; responde = null; zona = 'chats'; location.hash = 'chats'; await pintar(true); contadores(); const tx = $('#m-texto'); if (tx) tx.focus(); });
    c.querySelectorAll('.m-mas[data-msg]').forEach(b => b.onclick = async () => { const m = MSGS[b.dataset.msg]; if (!m) return; const ag = await identidad(proy);
      const d = hoja(nombreDe(ag, m.de) + ' · ' + hhmm(m.fecha), '<button class="m-hoja-op" data-a="resp"><b>↩ Responder</b></button>' + (m.de === yo() ? '' : '<button class="m-hoja-op" data-a="para"><b>✉ Escribir a ' + esc(nombreDe(ag, m.de)) + '</b></button>') + '<button class="m-hoja-op" data-a="copiar"><b>⧉ Copiar el texto</b></button>');
      d.querySelectorAll('[data-a]').forEach(o => o.onclick = async () => { const a = o.dataset.a; d.close();
        if (a === 'copiar') { try { await navigator.clipboard.writeText(m.texto || ''); } catch { /* sin portapapeles */ } return; }
        if (a === 'resp') responde = { id: m.id, de: m.de }; if (m.de !== yo()) para = m.de; await pintarPie(); const tx = $('#m-texto'); if (tx) tx.focus(); }); });
    c.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { const t = ((await get('/api/tareas')).tareas || []).find(x => x.id === b.dataset.t); if (t) hoja(t.titulo, '<div class="m-md">' + md(t.notas || 'Sin notas.') + '</div><p class="m-meta">' + esc(nombreProy(t.proyecto)) + ' · ' + esc(t.responsable || '') + ' · ' + esc(t.estado) + (t.fecha ? ' · ' + esc(t.fecha) : '') + '</p>'); });
    c.querySelectorAll('.m-pend[data-q]').forEach(q => { q.querySelectorAll('.m-ops button').forEach(b => b.onclick = () => { q.querySelectorAll('.m-ops button').forEach(x => x.classList.remove('activo')); b.classList.add('activo'); });
      q.querySelector('.m-enviar-dec').onclick = async ev => { const op = q.querySelector('.m-ops .activo'), det = q.querySelector('.m-detalle').value.trim(), err = q.querySelector('.m-err');
        if (!op && !det) { err.textContent = 'Elige una opción o escribe tu respuesta.'; return; }
        const texto = '**Decisión: ' + (q.dataset.titulo || 'pregunta') + '**\nPetición de: ' + yo() + '.\n\n' + (op ? '- **Elijo:** ' + op.dataset.n + ') ' + op.dataset.texto + '\n' : '') + (det ? '- ' + det + '\n' : '');
        try { ev.target.disabled = true; await post('/api/chat', { proyecto: proy, de: yo(), para: q.dataset.de, pide: yo(), responde: q.dataset.q, texto }); pintar(); contadores(); } catch (e) { err.textContent = 'No se pudo enviar: ' + e.message; ev.target.disabled = false; } }; });
    if (zona === 'chats') { c.style.scrollBehavior = 'auto'; c.scrollTop = c.scrollHeight; c.querySelectorAll('img').forEach(i => i.addEventListener('load', () => { c.scrollTop = c.scrollHeight; }, { once: true })); c.style.scrollBehavior = ''; } else c.scrollTop = animar ? 0 : y;
    if (!$('#m-form') || zona !== 'chats') await pintarPie();
  }
  const ir = z => { if (z === zona) return; zona = z; location.hash = z; pintar(true); };
  document.querySelectorAll('.m-pestanas button').forEach(b => b.onclick = () => ir(b.dataset.z));
  /* Hoja «Proyecto» (el usuario, 20-dic-2026: «que salgan plegados y con las categorías… una sola lista de 84 sitios es un caos»):
     buscador arriba, tus RECIENTES y las categorías del menú PLEGADAS (abierta solo la del proyecto actual) */
  const recientes = () => { try { return JSON.parse(localStorage.getItem('movil.recientes') || '[]'); } catch { return []; } };
  const usar = id => localStorage.setItem('movil.recientes', JSON.stringify([id, ...recientes().filter(x => x !== id)].slice(0, 5)));
  $('#m-proy').onclick = async () => { await listaProyectos();
    const op = p => '<button class="m-hoja-op" data-p="' + esc(p.id) + '" aria-current="' + (p.id === proy) + '"><b>' + esc(p.nombre) + '</b></button>';
    const tiene = x => x.id ? x.id === proy : x.hijos.some(tiene); /* plegadas siempre (el usuario: «plegados») */
    const cuenta = x => x.id ? 1 : x.hijos.reduce((n, h) => n + cuenta(h), 0);
    const pinta = l => l.map(x => x.id ? op(x) : '<details class="m-hoja-grupo"'+ '><summary>' + (x.icono ? '<span class="ic">' + esc(x.icono) + '</span>' : '') + '<span class="t">' + esc(x.cat) + '</span><span class="n">' + cuenta(x) + '</span></summary><div class="m-hoja-dentro">' + pinta(x.hijos) + '</div></details>').join('');
    const rec = recientes().map(id => proyectos.find(p => p.id === id)).filter(Boolean);
    const d = hoja('Proyecto', '<input class="m-hoja-buscar" type="search" placeholder="Buscar proyecto…" aria-label="Buscar proyecto">'
      + '<div class="m-hoja-res" hidden></div><div class="m-hoja-arbol">' + (rec.length ? '<div class="m-hoja-cat">Recientes</div>' + rec.map(op).join('') : '') + '<div class="m-hoja-cat">Categorías</div>' + pinta(ARBOL) + '</div>');
    const elegir = b => { proy = b.dataset.p; para = ''; usar(proy); localStorage.setItem('movil.proyecto', proy); d.close(); const f = $('#m-form'); if (f) { $('#m-pie').innerHTML = ''; } pintar(true); contadores(); };
    const enganchar = r => r.querySelectorAll('[data-p]').forEach(b => b.onclick = () => elegir(b)); enganchar(d);
    const bus = d.querySelector('.m-hoja-buscar'), res = d.querySelector('.m-hoja-res'), arbol = d.querySelector('.m-hoja-arbol');
    const quita = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    bus.oninput = () => { const q = quita(bus.value.trim()); arbol.hidden = !!q; res.hidden = !q; if (!q) return;
      const l = proyectos.filter(p => quita(p.nombre + ' ' + p.id).includes(q)); res.innerHTML = l.length ? l.map(op).join('') : '<p class="m-vacio">Ningún proyecto con «' + esc(bus.value.trim()) + '».</p>'; enganchar(res); };
    bus.blur();   /* sin teclado al abrir: el buscador, solo si lo tocas */
    };
  // Claro/oscuro solo para esta página (no toca el tema guardado del Workspace): al invertir se deja la base del tema, sin paleta.
  /* Ajustes (el usuario, 20-dic-2026, para Claude/t1185): la rueda abre una hoja con claro/oscuro/como el sistema y los mismos temas que el Workspace de escritorio (lista copiada de app.js). Se guarda en workspace.tema, como el escritorio. */
  const TEMAS_AJ = [['claro', 'Papel', 'claro', '#f4f3ef', '#2f5bd8'], ['niebla', 'Niebla', 'claro', '#eef1f5', '#1f6fb8'], ['salvia', 'Salvia', 'claro', '#eff3ec', '#2f7d55'], ['arena', 'Arena', 'claro', '#f6f0e4', '#a0522d'], ['lavanda', 'Lavanda', 'claro', '#f2eff7', '#6a4bc0'], ['cielo', 'Cielo', 'claro', '#ecf5fb', '#0b76a8'], ['menta', 'Menta', 'claro', '#eaf6f1', '#0f7a60'], ['melocoton', 'Melocotón', 'claro', '#fbf0e9', '#b8522a'], ['rosa', 'Rosa', 'claro', '#fbeff3', '#b83a6b'], ['trigo', 'Trigo', 'claro', '#f7f4e0', '#7d6f0a'],
    ['oscuro', 'Grafito', 'oscuro', '#111316', '#7aa2ff'], ['medianoche', 'Medianoche', 'oscuro', '#0d1424', '#6db3ff'], ['bosque', 'Bosque', 'oscuro', '#0f1613', '#7fd4a0'], ['ciruela', 'Ciruela', 'oscuro', '#161019', '#c79bf2'], ['brasa', 'Brasa', 'oscuro', '#17120e', '#f0a868'], ['oceano', 'Océano', 'oscuro', '#0a1718', '#4fc9cf'], ['vino', 'Vino', 'oscuro', '#190e10', '#f0808f'], ['pizarra', 'Pizarra', 'oscuro', '#14171c', '#9db4d0'], ['musgo', 'Musgo', 'oscuro', '#14160c', '#bcc95c'], ['indigo', 'Índigo', 'oscuro', '#100f22', '#9a97f5'], ['obsidiana', 'Obsidiana', 'oscuro', '#0b0b0d', '#e0b44c'], ['azabache', 'Azabache', 'oscuro', '#0e0e12', '#ff7a90'], ['aurora', 'Aurora', 'oscuro', '#0b1318', '#5ee0b0'], ['cobalto', 'Cobalto', 'oscuro', '#0a1020', '#4d8dff'], ['purpura', 'Púrpura', 'oscuro', '#150c20', '#d27bff'], ['cobre', 'Cobre', 'oscuro', '#1a0f0a', '#e58a52'], ['esmeralda', 'Esmeralda', 'oscuro', '#07140f', '#34d399'], ['humo', 'Humo', 'oscuro', '#161616', '#c4c4c4'], ['crepusculo', 'Crepúsculo', 'oscuro', '#1a1022', '#ff9e6b'], ['abismo', 'Abismo', 'oscuro', '#060e14', '#38bdf8']];
  const sesionWeb = () => window.WS_SESION || null;   /* la web con login de Google (t1185) define WS_SESION = {correo, cerrar(), cambiar()} */
  const aplicarTemaM = id => { try { localStorage.setItem('workspace.tema', id); } catch { /* */ } const t = TEMAS_AJ.find(x => x[0] === id), h = document.documentElement; const oscuro = t ? t[2] === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches; h.dataset.tema = oscuro ? 'oscuro' : 'claro'; if (t && id !== 'claro' && id !== 'oscuro') h.dataset.paleta = id; else delete h.dataset.paleta; const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = getComputedStyle(document.body).backgroundColor || mt.content; };
  $('#m-tema').onclick = () => { const act = localStorage.getItem('workspace.tema') || 'sistema', s = sesionWeb();
    const mod = (id, tx) => '<button class="m-hoja-op" data-modo="' + id + '" aria-current="' + (id === 'sistema' ? act === 'sistema' : (TEMAS_AJ.find(x => x[0] === act) || [])[2] === id && act !== 'sistema') + '"><b>' + tx + '</b></button>';
    const mu = x => '<button class="m-tema-op" data-tm="' + x[0] + '" aria-pressed="' + (x[0] === act) + '"><i style="background:' + x[3] + ';box-shadow:inset -14px 0 0 ' + x[4] + '"></i><span>' + x[1] + '</span></button>';
    const d = hoja('Ajustes', '<div class="m-hoja-cat">Modo</div><div class="m-modos">' + mod('claro', '☀ Claro') + mod('oscuro', '☾ Oscuro') + mod('sistema', 'Sistema') + '</div>'
      + '<div class="m-hoja-cat">Temas claros</div><div class="m-temas">' + TEMAS_AJ.filter(x => x[2] === 'claro').map(mu).join('') + '</div>'
      + '<div class="m-hoja-cat">Temas oscuros</div><div class="m-temas">' + TEMAS_AJ.filter(x => x[2] === 'oscuro').map(mu).join('') + '</div>'
      + (s ? '<div class="m-hoja-cat">Cuenta</div><p class="m-meta">' + esc(s.correo || '') + '</p><button class="m-hoja-op" data-cuenta="cambiar"><b>Entrar con otra cuenta de Google</b></button><button class="m-hoja-op" data-cuenta="cerrar"><b>Cerrar sesión</b></button><button class="m-hoja-op" data-cuenta="escritorio"><b>Ver la versión de escritorio</b></button>' : ''));
    document.activeElement && document.activeElement.blur();
    const marca = () => { const a2 = localStorage.getItem('workspace.tema') || 'sistema', oscuro = document.documentElement.dataset.tema === 'oscuro'; d.querySelectorAll('[data-tm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tm === a2)); d.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-current', b.dataset.modo === 'sistema' ? a2 === 'sistema' : a2 !== 'sistema' && b.dataset.modo === (oscuro ? 'oscuro' : 'claro'))); };
    d.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { aplicarTemaM(b.dataset.tm); marca(); });
    d.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { aplicarTemaM(b.dataset.modo === 'sistema' ? 'sistema' : b.dataset.modo); marca(); });
    d.querySelectorAll('[data-cuenta]').forEach(b => b.onclick = () => { const f = s && s[b.dataset.cuenta]; if (f) f(); }); };
  const h0 = location.hash.slice(1); if (ZONAS[h0]) zona = h0;
  window.addEventListener('hashchange', () => { const z = location.hash.slice(1); if (ZONAS[z] && z !== zona) ir(z); });
  window.addEventListener('storage', e => { if (e.key === 'workspace.tema') location.reload(); });
  pintar(true); contadores();
  setInterval(() => { if (!$('#m-dialogo').open) { if (zona === 'ahora') pintar(); contadores(); } }, 20000);
})();

});
