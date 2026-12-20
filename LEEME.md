# Workspace web

Web estática (sin servidor) que entra con **Google** y lee/escribe en el **Google Drive** de esa cuenta los proyectos compartidos del Workspace
(los que tienen un `workspace.json` en su raíz). Móvil y escritorio, instalable como PWA. Fase 1: chats (texto e imágenes), «Ahora» y cerrar sesión.

- `index.html` elige móvil (`movil.html`) o escritorio (`escritorio.html`) por ancho y puntero; «Versión móvil/escritorio» lo cambia a mano.
- `drive.js` responde a los `fetch('/api/…')` de la UI con la API de Drive v3 y Google Identity Services. `config.js` lleva el `CLIENT_ID` (público).
- `?prueba=1` usa un Drive simulado en memoria (`prueba.js`, datos inventados): sirve para probar sin Google.
- La UI móvil es una **copia** de la del Workspace de escritorio, no se edita aquí.

## Actualizar
1. `node copiar-movil.js` (copia y adapta `movil.*`, `estilos.css` y los logos desde `../Workspace/public`; avisa si algo del original cambió).
2. `git add -A && git commit -m "Actualiza la UI móvil" && git push` → GitHub Pages publica `main`.

## Configurar Google (una vez)
Google Cloud → credenciales → ID de cliente OAuth «Aplicación web»; orígenes autorizados `https://pedrodevsdk.github.io` (y `http://localhost:8080` para probar). Pegar el ID en `config.js`.
La API de Drive debe estar activada en el proyecto de Google Cloud.
