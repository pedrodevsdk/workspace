/* Copia la UI móvil del Workspace (movil.html, movil.js, movil.css, estilos.css y los logos) a este repo, adaptada a una web estática:
   rutas relativas, sin nombres de personas y con el enganche de drive.js. Se puede volver a ejecutar cuando cambie el original:
     node copiar-movil.js [carpeta-public-del-Workspace]   → después: git add -A && git commit && git push */
const fs = require('fs'), path = require('path');
const ORIGEN = process.argv[2] || path.join(__dirname, '..', 'Workspace', 'public');
const leer = f => fs.readFileSync(path.join(ORIGEN, f), 'utf8');
let avisos = 0;
/* nombres de personas reales en los comentarios del original: fuera (el repo es público) */
const NOMBRES = [['Ped', 'ro', 'el usuario'], ['Ma', 'ik', 'un compañero'], ['Qui', 'llo', 'otro compañero']];   /* troceados a propósito: el repo no lleva nombres reales */
const anonimo = t => NOMBRES.reduce((x, [a, b, c]) => x.split(a + b).join(c), t);

const cambiar = (txt, de, a, que) => { if (!txt.includes(de)) { console.warn('⚠ No se encontró (¿cambió el original?): ' + que); avisos++; return txt; } return txt.split(de).join(a); };

/* movil.html */
let h = leer('movil.html');
h = cambiar(h, 'href="/logo-cuadrado.png"', 'href="logo-cuadrado.png"', 'icono');
h = cambiar(h, 'href="/estilos.css"', 'href="estilos.css"', 'estilos.css');
h = cambiar(h, 'href="/movil.css"', 'href="movil.css"', 'movil.css');
h = cambiar(h, '<script defer src="/movil.js"></script>',
  '<link rel="manifest" href="manifest.webmanifest">\n  <link rel="apple-touch-icon" href="logo-cuadrado.png">\n  <script src="config.js"></script>\n  <script src="drive.js"></script>\n  <script defer src="movil.js"></script>', 'etiqueta de movil.js');
h = cambiar(h, '<meta name="theme-color"', '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">\n  <meta name="theme-color"', 'theme-color');
fs.writeFileSync(path.join(__dirname, 'movil.html'), anonimo(h));

/* movil.js: espera a la sesión y quita el nombre por defecto */
let j = leer('movil.js');
j = cambiar(j, "localStorage.getItem('movil.yo') || '" + 'Ped' + "ro'", "localStorage.getItem('movil.yo') || (window.WS_SESION && window.WS_SESION.nombre) || 'Yo'", 'nombre por defecto');
j = cambiar(j, '<button class="m-hoja-op" data-cuenta="cerrar"><b>Cerrar sesión</b></button>', '<button class="m-hoja-op" data-cuenta="cerrar"><b>Cerrar sesión</b></button><button class="m-hoja-op" data-cuenta="escritorio"><b>Ver la versión de escritorio</b></button>', 'botón de cuenta');
j = '(window.WS_LISTO || Promise.resolve()).then(() => {\n' + j + '\n});\n';

j = anonimo(j);

fs.writeFileSync(path.join(__dirname, 'movil.js'), j);

/* css */
fs.writeFileSync(path.join(__dirname, 'movil.css'), anonimo(leer('movil.css')));
let e = leer('estilos.css');
e = anonimo(e.replace(/url\(\/(?!\/)/g, 'url('));
fs.writeFileSync(path.join(__dirname, 'estilos.css'), e);
for (const f of ['logo-cuadrado.png', 'logo-gris.png', 'logo-blanco.png']) fs.copyFileSync(path.join(ORIGEN, f), path.join(__dirname, f));
console.log(avisos ? 'Copiado con ' + avisos + ' aviso(s).' : 'Copiado sin avisos.');
