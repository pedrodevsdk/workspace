/* Workspace web: adaptador de Drive (t1185). Intercepta fetch('/api/…') de la UI del Workspace y lo responde con la API de Google Drive v3
   (Google Identity Services, token client). Con ?prueba=1 no toca Google: usa un Drive simulado en memoria (prueba.js). */
(() => {
  'use strict';
  const CFG = window.WS_CONFIG || {};
  const QS = new URLSearchParams(location.search);
  if (QS.get('prueba') === '0') sessionStorage.removeItem('ws.prueba');
  else if (QS.has('prueba')) sessionStorage.setItem('ws.prueba', '1');
  const PRUEBA = sessionStorage.getItem('ws.prueba') === '1';
  const ALCANCE = 'https://www.googleapis.com/auth/drive';
  const API = 'https://www.googleapis.com/drive/v3', SUBIR = 'https://www.googleapis.com/upload/drive/v3';
  const _fetch = window.fetch.bind(window);
  const S = { token: '', exp: 0, correo: '', nombre: '', proys: null };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: k => { try { localStorage.removeItem(k); } catch { /* */ } } };
  const slug = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'proyecto';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  const vistaPref = () => ls.get('ws.vista') || '';

  /* ───────── Sesión (Google Identity Services) ───────── */
  const cargarGIS = () => new Promise((ok, mal) => {
    if (window.google && google.accounts && google.accounts.oauth2) return ok();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => ok(); s.onerror = () => mal(new Error('No se pudo cargar Google (¿sin conexión?)')); document.head.appendChild(s);
  });
  async function pedirToken(prompt) {
    if (!CFG.CLIENT_ID || /TU_CLIENT_ID/.test(CFG.CLIENT_ID)) throw new Error('Falta el CLIENT_ID de Google en config.js');
    await cargarGIS();
    return new Promise((ok, mal) => {
      const c = google.accounts.oauth2.initTokenClient({ client_id: CFG.CLIENT_ID, scope: ALCANCE, hint: ls.get('ws.correo') || undefined,
        callback: r => r.error ? mal(new Error(r.error_description || r.error)) : ok(r), error_callback: e => mal(new Error((e && e.type) || 'cancelado')) });
      c.requestAccessToken({ prompt });
    });
  }
  const tokenValido = () => !!S.token && Date.now() < S.exp - 60000;
  function guardarToken(r) { S.token = r.access_token; S.exp = Date.now() + (+r.expires_in || 3600) * 1000; ls.set('ws.tok', JSON.stringify({ t: S.token, e: S.exp })); }
  try { const g = JSON.parse(ls.get('ws.tok') || 'null'); if (g && g.t && g.e > Date.now() + 60000) { S.token = g.t; S.exp = g.e; } } catch { /* */ }
  S.correo = ls.get('ws.correo') || ''; S.nombre = ls.get('ws.nombre') || '';
  async function datosCuenta() {
    try { const r = await g(API + '/about?fields=user(displayName,emailAddress)'); const u = (await r.json()).user || {}; S.correo = u.emailAddress || S.correo; S.nombre = (u.displayName || '').split(' ')[0] || S.nombre; ls.set('ws.correo', S.correo); ls.set('ws.nombre', S.nombre); } catch { /* sin datos de cuenta */ }
  }
  async function entrar(prompt) {
    if (PRUEBA) { sessionStorage.setItem('ws.sesion', '1'); S.correo = 'prueba@ejemplo.test'; S.nombre = 'Ana'; return; }
    guardarToken(await pedirToken(prompt)); await datosCuenta();
  }
  let esperando = null;
  function sesion() {
    if (PRUEBA) { if (sessionStorage.getItem('ws.sesion') !== '0') { sessionStorage.setItem('ws.sesion', '1'); S.correo = 'prueba@ejemplo.test'; S.nombre = 'Ana'; return Promise.resolve(); } }
    else if (tokenValido()) return Promise.resolve();
    return esperando || (esperando = (async () => {
      if (!PRUEBA && ls.get('ws.correo') && ls.get('ws.entro') === '1') { try { await entrar(''); return; } catch { /* hay que pulsar el botón */ } }
      await pantallaEntrada();
    })().finally(() => { esperando = null; }));
  }
  function pantallaEntrada(mensaje) {
    return new Promise(ok => {
      document.querySelectorAll('dialog[open]').forEach(x => { try { x.close(); } catch { /* */ } });   /* un <dialog> abierto (Ajustes) quedaría por encima */
      let d = document.getElementById('ws-entrada');
      if (d) d.remove();
      d = document.createElement('div'); d.id = 'ws-entrada'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Entrar');
      d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:var(--fondo,#f4f3ef);color:var(--tinta,#1d1f23);font:15px/1.45 system-ui,sans-serif;text-align:center';
      const falta = !PRUEBA && (!CFG.CLIENT_ID || /TU_CLIENT_ID/.test(CFG.CLIENT_ID));
      d.innerHTML = '<div style="max-width:340px"><img src="logo-cuadrado.png" alt="" width="72" height="72" style="border-radius:18px"><h1 style="font-size:22px;margin:14px 0 4px">Workspace</h1>'
        + '<p style="margin:0 0 18px;opacity:.7">Entra con tu cuenta de Google para ver los proyectos compartidos de tu Drive.</p>'
        + '<button id="ws-entrar" type="button" style="width:100%;padding:13px 16px;border:0;border-radius:14px;background:var(--acento,#2f5bd8);color:var(--sobre-acento,#fff);font:600 15px system-ui;cursor:pointer">' + (PRUEBA ? 'Entrar (modo prueba)' : 'Entrar con Google') + '</button>'
        + '<p id="ws-entrada-err" role="alert" style="color:var(--peligro,#c23a2b);min-height:1.4em;margin:12px 0 0;font-size:13px">' + esc(mensaje || (falta ? 'Falta configurar el CLIENT_ID de Google (config.js).' : '')) + '</p></div>';
      (document.body || document.documentElement).appendChild(d);
      const b = d.querySelector('#ws-entrar');
      b.onclick = async () => { b.disabled = true; try { await entrar(ls.get('ws.entro') === '1' ? '' : 'select_account'); ls.set('ws.entro', '1'); d.remove(); ok(); } catch (e) { b.disabled = false; d.querySelector('#ws-entrada-err').textContent = 'No se pudo entrar: ' + e.message; } };
    });
  }
  async function cerrarSesion() {
    try { if (!PRUEBA && S.token && window.google && google.accounts) google.accounts.oauth2.revoke(S.token, () => { }); } catch { /* */ }
    S.token = ''; S.exp = 0; ['ws.tok', 'ws.entro'].forEach(ls.del); sessionStorage.removeItem('ws.sesion'); if (PRUEBA) sessionStorage.setItem('ws.sesion', '0');
    S.proys = null; CACHE.clear();
    await pantallaEntrada(); location.reload();
  }
  async function cambiarCuenta() {
    if (PRUEBA) return cerrarSesion();
    try { guardarToken(await pedirToken('select_account')); ls.set('ws.entro', '1'); await datosCuenta(); location.reload(); } catch (e) { alert('No se pudo cambiar de cuenta: ' + e.message); }
  }
  const aVista = v => { ls.set('ws.vista', v); location.href = (v === 'movil' ? 'movil.html' : 'escritorio.html') + location.search; };
  window.WS_SESION = { get correo() { return S.correo; }, get nombre() { return S.nombre; }, cerrar: cerrarSesion, cambiar: cambiarCuenta, movil: () => aVista('movil'), escritorio: () => aVista('escritorio') };

  /* ───────── Capa baja: Drive real ───────── */
  async function g(url, opt, reintento = true) {
    await sesion();
    const r = await _fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt && opt.headers, { Authorization: 'Bearer ' + S.token }) }));
    if (r.status === 401 && reintento) { S.token = ''; ls.del('ws.tok'); return g(url, opt, false); }
    if (!r.ok) throw new Error('Drive ' + r.status);
    return r;
  }
  const qq = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const COMUN = '&supportsAllDrives=true&includeItemsFromAllDrives=true';
  const REAL = {
    async raices() {
      const out = []; let pt = '';
      do { const r = await (await g(API + '/files?q=' + encodeURIComponent("name='workspace.json' and trashed=false") + '&fields=nextPageToken,files(id,parents)&pageSize=100' + COMUN + (pt ? '&pageToken=' + pt : ''))).json(); out.push(...(r.files || [])); pt = r.nextPageToken || ''; } while (pt);
      return out.filter(f => f.parents && f.parents[0]).map(f => ({ carpeta: f.parents[0], wsId: f.id }));
    },
    async nombreCarpeta(id) { return (await (await g(API + '/files/' + id + '?fields=name&supportsAllDrives=true')).json()).name || ''; },
    async hijos(id, o) {
      o = o || {}; const q = "'" + id + "' in parents and trashed=false" + (o.nombre ? " and name='" + qq(o.nombre) + "'" : '') + (o.contiene ? " and name contains '" + qq(o.contiene) + "'" : '');
      const out = []; let pt = '';
      do { const r = await (await g(API + '/files?q=' + encodeURIComponent(q) + '&fields=nextPageToken,files(id,name,mimeType,modifiedTime)&pageSize=' + Math.min(o.limite || 1000, 1000) + (o.desc ? '&orderBy=name%20desc' : '') + COMUN + (pt ? '&pageToken=' + pt : ''))).json(); out.push(...(r.files || [])); pt = r.nextPageToken || ''; } while (pt && !(o.limite && out.length >= o.limite));
      return out;
    },
    async texto(id) { return (await g(API + '/files/' + id + '?alt=media&supportsAllDrives=true')).text(); },
    async blob(id) { return (await g(API + '/files/' + id + '?alt=media&supportsAllDrives=true')).blob(); },
    async crear(padre, nombre, texto, mime) {
      const lim = 'wsweb' + Date.now().toString(36), cuerpo = '--' + lim + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: nombre, parents: [padre] }) + '\r\n--' + lim + '\r\nContent-Type: ' + mime + '; charset=UTF-8\r\n\r\n' + texto + '\r\n--' + lim + '--';
      return (await g(SUBIR + '/files?uploadType=multipart&fields=id,name&supportsAllDrives=true', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + lim }, body: cuerpo })).json();
    },
    async carpeta(padre, nombre) { return (await g(API + '/files?supportsAllDrives=true&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nombre, parents: [padre], mimeType: 'application/vnd.google-apps.folder' }) })).json(); },
  };
  let D = REAL;
  const CACHE = new Map();   /* clave → promesa (carpetas ya resueltas, textos ya leídos) */
  const memo = (k, f) => { if (!CACHE.has(k)) CACHE.set(k, f().catch(e => { CACHE.delete(k); throw e; })); return CACHE.get(k); };
  const CARPETA = 'application/vnd.google-apps.folder';
  /* sub-carpeta por nombres desde la raíz del proyecto; con «crear» la fabrica */
  async function ruta(p, nombres, crear) {
    let id = p.carpeta;
    for (const n of nombres) {
      const k = 'c|' + id + '|' + n; let h = CACHE.get(k) ? await CACHE.get(k) : null;
      if (!h) { const l = (await D.hijos(id, { nombre: n })).filter(x => x.mimeType === CARPETA); h = l[0] || null; if (!h && crear) h = await D.carpeta(id, n); if (h) CACHE.set(k, Promise.resolve(h)); }
      if (!h) return null; id = h.id;
    }
    return id;
  }

  /* ───────── Proyectos ───────── */
  async function proyectos() {
    if (S.proys) return S.proys;
    return S.proys = (async () => {
      const rs = await D.raices(), vistos = new Set(), out = [];
      await Promise.all(rs.map(async r => { if (vistos.has(r.carpeta)) return; vistos.add(r.carpeta);
        try { const [nc, ws] = await Promise.all([D.nombreCarpeta(r.carpeta), D.texto(r.wsId).then(t => JSON.parse(t.replace(/^\uFEFF/, ''))).catch(() => ({}))]); out.push({ carpeta: r.carpeta, nombreCarpeta: nc, nombre: ws.nombre || nc, ws }); } catch { /* sin acceso */ } }));
      out.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); const usados = new Set();
      out.forEach(p => { let id = slug(p.nombre), n = 2; while (usados.has(id)) id = slug(p.nombre) + '-' + n++; usados.add(id); p.id = id; });
      return out;
    })().catch(e => { S.proys = null; throw e; });
  }
  const proyDe = async id => { const l = await proyectos(); const p = l.find(x => x.id === id) || l[0]; if (!p) throw new Error('Sin proyectos'); return p; };

  /* ───────── Chat ───────── */
  const diaDe = n => /^\d{8}/.test(n) ? n.slice(0, 4) + '-' + n.slice(4, 6) + '-' + n.slice(6, 8) : 'sin-fecha';
  const campoDe = (cab, k) => ((new RegExp('^' + k + ':\\s*(.*)$', 'mi')).exec(cab) || [])[1] || '';
  async function leerMensajes(p, limite) {
    const carp = await ruta(p, ['- Chat']); if (!carp) return [];
    const arch = (await D.hijos(carp, { contiene: '.md', desc: true, limite: limite + 30 })).filter(f => /\.md$/.test(f.name) && f.mimeType !== CARPETA);
    const dias = new Map();
    const delDia = async dia => { if (!dias.has(dia)) dias.set(dia, (async () => { const d = await ruta(p, ['- Recursos', 'Del chat', dia]); return d ? (await D.hijos(d)).filter(x => x.mimeType !== CARPETA) : []; })().catch(() => [])); return dias.get(dia); };
    const leer = async f => { const k = 't|' + f.id + '|' + f.modifiedTime;
      const t = await memo(k, () => D.texto(f.id));
      const tt = t.replace(/\r/g, ''), corte = tt.indexOf('\n\n'), cab = corte < 0 ? tt : tt.slice(0, corte), sinCab = !/^(De|Para|Fecha):/mi.test(cab), cuerpo = sinCab ? tt : (corte < 0 ? '' : tt.slice(corte + 2));
      const n = f.name, cabF = campoDe(cab, 'Fecha').trim(), tCab = /^\d{4}-\d{2}-\d{2}T\d/.test(cabF) ? Date.parse(cabF) : NaN;
      const e = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-(\d{3}))?/.exec(n), tNom = e ? new Date(+e[1], e[2] - 1, +e[3], +e[4], +e[5], +e[6], +(e[7] || 0)).getTime() : NaN;
      let ms = !isNaN(tCab) && (isNaN(tNom) || Math.abs(tCab - tNom) <= 20 * 60000) ? tCab : tNom; if (isNaN(ms)) ms = Date.parse(f.modifiedTime) || 0;
      const aut = (/^\d{8}-\d{4,6}(?:-\d{3})?-([^-.]+)/.exec(n) || [])[1] || '', de = campoDe(cab, 'De') || aut;
      const base = n.slice(0, -3) + '--', adj = (await delDia(diaDe(n))).filter(a => a.name.startsWith(base)).map(a => { const sub = '- Recursos/Del chat/' + diaDe(n) + '/' + a.name; ARCH.set(p.id + '|' + sub, a.id); return { nombre: a.name.slice(base.length), sub }; });
      const pide = campoDe(cab, 'Petici[oó]n de').split(/\s*(?:,|;)\s*/).map(x => x.trim()).filter(Boolean);
      return { id: n, de, para: campoDe(cab, 'Para').trim(), pide, responde: (/^[\w.-]+\.md$/.exec(campoDe(cab, 'Responde a').trim()) || [])[0] || null, fecha: new Date(ms).toISOString(), ms, editado: null, adjuntos: adj, texto: cuerpo.trim() };
    };
    const out = []; let i = 0;
    await Promise.all(Array.from({ length: 8 }, async () => { while (i < arch.length) { const f = arch[i++]; try { out.push(await leer(f)); } catch { /* ilegible */ } } }));
    return out.sort((a, b) => a.ms - b.ms || a.id.localeCompare(b.id)).slice(-limite);
  }
  const ARCH = new Map();   /* «proyecto|ruta» → id de Drive */
  async function escribirMensaje(p, b) {
    const de = String(b.de || '').replace(/[\r\n]/g, ' ').trim().slice(0, 30), texto = String(b.texto || '').replace(/\r/g, '').trim().slice(0, 8000), para = String(b.para || '').replace(/[\r\n]/g, ' ').trim().slice(0, 30);
    if (!de) throw new Error('Falta quién lo escribe'); if (!texto) throw new Error('El mensaje está vacío');
    if (Array.isArray(b.adjuntos) && b.adjuntos.length) throw new Error('Las fotos y archivos llegan en la siguiente fase');
    const f = new Date(), z = n => String(n).padStart(2, '0'), nombre = f.getFullYear() + z(f.getMonth() + 1) + z(f.getDate()) + '-' + z(f.getHours()) + z(f.getMinutes()) + z(f.getSeconds()) + '-' + String(f.getMilliseconds()).padStart(3, '0') + '-' + de.replace(/[^A-Za-z0-9_-]/g, '_') + '.md';
    const carp = await ruta(p, ['- Chat'], true), responde = /^[\w.-]+\.md$/.test(String(b.responde || '')) ? String(b.responde) : '';
    await D.crear(carp, nombre, 'De: ' + de + '\nPara: ' + (para || 'Todos') + '\nFecha: ' + f.toISOString() + (responde ? '\nResponde a: ' + responde : '') + '\n\n' + texto + '\n', 'text/markdown');
    return { ok: true, id: nombre };
  }

  /* ───────── Ahora, identidad, portada ───────── */
  const JSONSEG = t => JSON.parse(String(t).replace(/^\uFEFF/, ''));
  async function archivoRaiz(p, nombre) { const l = await D.hijos(p.carpeta, { nombre }); return l.find(x => x.mimeType !== CARPETA) || null; }
  async function actividad() {
    const out = [];
    await Promise.all((await proyectos()).map(async p => { try {
      const f = await archivoRaiz(p, '.estado-equipo.json'); if (!f) return;
      const j = JSONSEG(await memo('t|' + f.id + '|' + f.modifiedTime, () => D.texto(f.id))), claves = [slug(p.nombre), slug(p.nombreCarpeta), p.id], libres = new Set();
      for (const a of j.agentes || []) { if (a.que) { if (a.proyecto && !claves.includes(slug(a.proyecto))) continue; out.push(Object.assign({}, a, { proyecto: p.id })); } else if (!a.instancia && !libres.has(a.de)) { libres.add(a.de); out.push(Object.assign({}, a, { proyecto: p.id, que: '' })); } }
    } catch { /* ese proyecto, sin estado */ } }));
    return { agentes: out, paradoTodo: false };
  }
  async function identidad(p) {
    const ags = {}, nombres = [...(p.ws.agentes || [])];
    for (const n of nombres) ags[n] = { nombre: n, avatar: '', especialidad: '', funciones: '' };
    try { const d = await ruta(p, ['- Portada']); if (d) { const f = (await D.hijos(d, { nombre: 'identidad.json' }))[0]; if (f) { const j = JSONSEG(await memo('t|' + f.id + '|' + f.modifiedTime, () => D.texto(f.id))); for (const [k, v] of Object.entries(j.agentes || {})) ags[k] = Object.assign(ags[k] || { nombre: k }, v, { avatar: '' }); } } } catch { /* sin identidad propia */ }
    return { agentes: ags };
  }
  async function portada(p) {
    let imagen = ''; try { const d = await ruta(p, ['- Portada']); if (d) { const l = await D.hijos(d, { nombre: 'logo.png' }); if (l[0]) { imagen = '- Portada/logo.png'; ARCH.set(p.id + '|' + imagen, l[0].id); } } } catch { /* sin logo */ }
    return { existe: true, portada: { texto: '', imagen } };
  }
  async function archivo(p, sub) {
    const k = p.id + '|' + sub; let id = ARCH.get(k);
    if (!id) { const partes = String(sub).split('/').filter(Boolean); if (partes.some(x => x === '..')) throw new Error('Ruta no válida'); const nom = partes.pop(), dir = await ruta(p, partes); if (!dir) throw new Error('No existe'); const f = (await D.hijos(dir, { nombre: nom }))[0]; if (!f) throw new Error('No existe'); id = f.id; ARCH.set(k, id); }
    return D.blob(id);
  }

  /* ───────── Rutas /api/… ───────── */
  async function api(url, init) {
    const u = new URL(url, location.href), ruta_ = u.pathname.replace(/^.*?(\/api\/)/, '/api/'), q = u.searchParams, metodo = ((init && init.method) || 'GET').toUpperCase();
    let cuerpo = {}; if (metodo === 'POST') { try { cuerpo = JSON.parse(init.body || '{}'); } catch { /* sin cuerpo */ } }
    await sesion(); if (PRUEBA && D === REAL) await cargarPrueba();
    try {
      if (ruta_ === '/api/workspace') { const l = await proyectos(); return json({ version: 1, menu: l.map(p => ({ id: p.id, nombre: p.nombre, agentes: p.ws.agentes, agentesConocidos: p.ws.agentesConocidos })) }); }
      if (ruta_ === '/api/chat' && metodo === 'GET') { const p = await proyDe(q.get('proyecto')); return json({ mensajes: await leerMensajes(p, +q.get('limite') || 50), persona: '' }); }
      if (ruta_ === '/api/chat' && metodo === 'POST') { CHAT_TS = 0; return json(await escribirMensaje(await proyDe(cuerpo.proyecto), cuerpo)); }
      if (ruta_ === '/api/chat/pendientes') return json({ pendientes: [], respondidas: [] });
      if (ruta_ === '/api/chat/voz') return json({ error: 'Los mensajes de voz llegan en la siguiente fase' }, 501);
      if (ruta_ === '/api/actividad') return json(metodo === 'GET' ? await actividad() : { ok: true });
      if (ruta_ === '/api/tareas') return json({ hoy: new Date().toISOString().slice(0, 10), tareas: [] });
      if (ruta_ === '/api/identidad') return json(await identidad(await proyDe(q.get('proyecto'))));
      if (ruta_ === '/api/ws') return json(await portada(await proyDe(q.get('proyecto'))));
      if (ruta_ === '/api/archivo') { const b = await archivo(await proyDe(q.get('proyecto')), q.get('sub') || ''); return new Response(b, { status: 200, headers: { 'Content-Type': b.type || 'application/octet-stream' } }); }
      return json({ error: 'No disponible en la web' }, 404);
    } catch (e) { return json({ error: e.message }, 500); }
  }
  let CHAT_TS = 0;
  window.fetch = (u, o) => { const s = typeof u === 'string' ? u : (u && u.url) || ''; return /^\/api\//.test(s) ? api(s, o) : _fetch(u, o); };

  /* ───────── Archivos del Drive dentro de <img>, <audio> y <a> (la UI pinta «/api/archivo?…» como si fuera un servidor) ───────── */
  const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const BLOBS = new Map();
  const urlBlob = u => { if (!BLOBS.has(u)) BLOBS.set(u, api(u).then(async r => { if (!r.ok) throw new Error(r.status); return URL.createObjectURL(await r.blob()); }).catch(e => { BLOBS.delete(u); throw e; })); return BLOBS.get(u); };
  const esArchivo = v => /^\/api\/archivo\?/.test(String(v || ''));
  function resolver(raiz) {
    (raiz.querySelectorAll ? raiz.querySelectorAll('[data-ws-src]') : []).forEach(e => { const u = e.getAttribute('data-ws-src'); e.removeAttribute('data-ws-src'); urlBlob(u).then(b => { e.src = b; }).catch(() => { e.dispatchEvent(new Event('error')); }); });
  }
  const antes = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, enumerable: antes.enumerable, get: antes.get, set(v) {
    if (typeof v === 'string' && v.indexOf('/api/archivo?') >= 0) v = v.replace(/\ssrc="(\/api\/archivo\?[^"]*)"/g, (m, u) => ' src="' + PIXEL + '" data-ws-src="' + u + '"').replace(/\shref="(\/api\/archivo\?[^"]*)"/g, (m, u) => ' href="#" data-ws-href="' + u + '"');
    antes.set.call(this, v); if (typeof v === 'string' && v.indexOf('data-ws-src') >= 0) resolver(this);
  } });
  const dImg = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: dImg.enumerable, get: dImg.get, set(v) { if (esArchivo(v)) { dImg.set.call(this, PIXEL); urlBlob(v).then(b => dImg.set.call(this, b)).catch(() => this.dispatchEvent(new Event('error'))); } else dImg.set.call(this, v); } });
  document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-ws-href]'); if (!a || ev.target.closest('img')) return; ev.preventDefault(); urlBlob(a.getAttribute('data-ws-href')).then(b => window.open(b, '_blank', 'noopener')); });

  /* ───────── Arranque ───────── */
  async function cargarPrueba() { await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'prueba.js'; s.onload = ok; s.onerror = () => mal(new Error('Falta prueba.js')); document.head.appendChild(s); }); D = window.WS_DRIVE_PRUEBA(); }
  window.WS_LISTO = (async () => {
    await new Promise(ok => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok) : ok());
    if (PRUEBA) await cargarPrueba();
    await sesion();
    /* proyecto elegido que ya no existe (o el «workspace» general del escritorio): el primero de la lista */
    try { const l = await proyectos(), act = ls.get('movil.proyecto'); if (!l.some(p => p.id === act)) ls.set('movil.proyecto', l[0] ? l[0].id : ''); } catch { /* se verá el error en la página */ }
    document.documentElement.dataset.ws = '1';
  })();
  window.WS_PRUEBA = PRUEBA;
  /* PWA: el manifiesto lo declara cada página */
})();
