# Marcador de pádel

Marcador para anotar partidos de pádel desde el teléfono, sin publicidad.

- **Web:** https://franciscolarocca.github.io/marcador-padel/ (se puede instalar como app desde Chrome: menú ⋮ → *Agregar a pantalla principal*).
- **APK de Android:** carga esa misma página, así que cada cambio que se sube acá llega solo al teléfono la próxima vez que se abre la app. Si no hay internet, usa la última versión guardada.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | Todo el marcador (HTML + CSS + JS en un archivo) |
| `sw.js`, `manifest.webmanifest` | Funciona sin conexión e instalable |
| `fonts/`, `fonts.css` | Fuente Barlow incluida (sin depender de Google) |
| `android/` | Código del APK (WebView + voz nativa + pantalla siempre encendida) |

## Actualizar

Cambios en `index.html` → commit a `main` → GitHub Pages publica en ~1 minuto. No hace falta reinstalar el APK.

En cada cambio subir el número de versión en tres lugares: `VER` en `index.html`, `version.json` y `CACHE` en `sw.js`. Al abrir la app (o volver a ella) la página compara su `VER` con `version.json` y, si hay una nueva, recarga sola.

Solo hace falta un APK nuevo si se cambia algo de `android/` (ver `android/build.sh`). La clave de firma **no** está en el repositorio; sin la misma clave, Android no deja instalar la actualización encima.
