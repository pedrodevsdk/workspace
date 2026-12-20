/* Modo prueba (?prueba=1): un Drive simulado en memoria, con archivos de ejemplo INVENTADOS. Misma interfaz que la capa baja de drive.js. */
window.WS_DRIVE_PRUEBA = () => {
  const CARP = 'application/vnd.google-apps.folder', ahora = Date.now();
  const arbol = new Map(); let n = 0;   /* id → {id, name, parent, mimeType, texto, blob, modifiedTime} */
  const nuevo = (parent, name, extra) => { const id = 'f' + (++n); const o = Object.assign({ id, name, parent, mimeType: 'text/plain', modifiedTime: new Date(ahora).toISOString() }, extra); arbol.set(id, o); return o; };
  const carpeta = (parent, name) => nuevo(parent, name, { mimeType: CARP });
  const z = x => String(x).padStart(2, '0');
  const nombreMsg = (t, de) => { const f = new Date(t); return f.getFullYear() + z(f.getMonth() + 1) + z(f.getDate()) + '-' + z(f.getHours()) + z(f.getMinutes()) + z(f.getSeconds()) + '-' + String(f.getMilliseconds()).padStart(3, '0') + '-' + de + '.md'; };
  const dia = nm => nm.slice(0, 4) + '-' + nm.slice(4, 6) + '-' + nm.slice(6, 8);
  function imagen(color, texto) {
    const c = document.createElement('canvas'); c.width = 480; c.height = 300; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 480, 300); g.addColorStop(0, color); g.addColorStop(1, '#16202e'); x.fillStyle = g; x.fillRect(0, 0, 480, 300);
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillText(texto, 240, 160);
    return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  async function proyecto(nombre, agentes, mensajes) {
    const raiz = carpeta(null, nombre.replace(/\s+/g, ''));
    nuevo(raiz.id, 'workspace.json', { texto: JSON.stringify({ nombre, tipo: 'app', secciones: ['Visión general'], agentes }) });
    const chat = carpeta(raiz.id, '- Chat'), por = carpeta(raiz.id, '- Portada'), rec = carpeta(raiz.id, '- Recursos'), dc = carpeta(rec.id, 'Del chat'); carpeta(raiz.id, 'Tareas');
    nuevo(por.id, 'logo.png', { mimeType: 'image/png', blob: await imagen('#3b6fd8', nombre) });
    nuevo(por.id, 'identidad.json', { texto: JSON.stringify({ agentes: { Kamaji: { nombre: 'Kamaji', especialidad: 'Código acotado y coordinación' }, Bender: { nombre: 'QA', especialidad: 'Pruebas y calidad' } } }) });
    const dias = {};
    for (const m of mensajes) {
      const t = ahora - m.hace * 60000, nm = nombreMsg(t, m.de);
      nuevo(chat.id, nm, { mimeType: 'text/markdown', texto: 'De: ' + m.de + '\nPara: ' + (m.para || 'Todos') + '\nFecha: ' + new Date(t).toISOString() + (m.img ? '\nAdjuntos: captura.png' : '') + '\n\n' + m.texto + '\n' });
      if (m.img) { const d = dias[dia(nm)] || (dias[dia(nm)] = carpeta(dc.id, dia(nm))); nuevo(d.id, nm.slice(0, -3) + '--captura.png', { mimeType: 'image/png', blob: await imagen(m.img, 'captura de ejemplo') }); }
    }
    nuevo(raiz.id, '.estado-equipo.json', { texto: JSON.stringify({ agentes: [
      { de: 'Claude', libre: true, actualizado: new Date(ahora - 3600000).toISOString() },
      { de: 'Kamaji', instancia: 'x', que: 'Revisando la lista de pedidos', proyecto: slug(nombre), actualizado: new Date(ahora - 240000).toISOString() },
      { de: 'Bender', libre: true, actualizado: new Date(ahora - 7200000).toISOString() } ] }) });
    return raiz;
  }
  const slug = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const listo = (async () => {
    await proyecto('Huerto Demo', ['Claude', 'Kamaji', 'Bender'], [
      { de: 'Ana', para: 'Kamaji', hace: 300, texto: '**Riego** 🌱\nHola, ¿puedes preparar el calendario de riego de esta semana?' },
      { de: 'Kamaji', para: 'Ana', hace: 280, texto: '**Calendario listo**\nHe dejado el plan:\n- Lunes: tomates\n- Miércoles: lechugas\n- Viernes: todo el huerto\n\nMás info en https://ejemplo.test/riego' },
      { de: 'Bender', para: 'Ana', hace: 90, img: '#2f8a5a', texto: 'Foto de la prueba de ayer. Todo **correcto**, sin fallos.' },
      { de: 'Ana', para: 'Bender', hace: 20, texto: 'Perfecto, gracias.' } ]);
    await proyecto('Taller de Ejemplo', ['Claude', 'Kamaji'], [
      { de: 'Luis', para: 'Todos', hace: 600, texto: 'Mañana abrimos el taller a las 9.' } ]);
  })();
  const hijos = (id, o) => { o = o || {}; let l = [...arbol.values()].filter(x => x.parent === id && (!o.nombre || x.name === o.nombre) && (!o.contiene || x.name.includes(o.contiene))); if (o.desc) l.sort((a, b) => b.name.localeCompare(a.name)); if (o.limite) l = l.slice(0, o.limite); return l.map(x => ({ id: x.id, name: x.name, mimeType: x.mimeType, modifiedTime: x.modifiedTime })); };
  return {
    async raices() { await listo; return [...arbol.values()].filter(x => x.name === 'workspace.json').map(x => ({ carpeta: x.parent, wsId: x.id })); },
    async nombreCarpeta(id) { return arbol.get(id).name; },
    async hijos(id, o) { await listo; return hijos(id, o); },
    async texto(id) { return arbol.get(id).texto || ''; },
    async blob(id) { return arbol.get(id).blob || new Blob([arbol.get(id).texto || '']); },
    async crear(padre, nombre, texto, mime) { return nuevo(padre, nombre, { texto, mimeType: mime, modifiedTime: new Date().toISOString() }); },
    async carpeta(padre, nombre) { return carpeta(padre, nombre); },
  };
};
