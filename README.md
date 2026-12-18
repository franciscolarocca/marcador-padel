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
| `vivo.html` | Página del espectador del marcador en vivo (se abre con el enlace `vivo.html#código`) |
| `vivo.js` | Conexión en vivo: publica y recibe el partido por MQTT sobre WebSocket |
| `qrcode.min.js` | Genera el código QR del enlace en vivo ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT) |

## Actualizar

Cambios en `index.html` → commit a `main` → GitHub Pages publica en ~1 minuto. No hace falta reinstalar el APK.

En cada cambio subir el número de versión en tres lugares: `VER` en `index.html`, `version.json` y `CACHE` en `sw.js`. Al abrir la app (o volver a ella) la página compara su `VER` con `version.json` y, si es distinta (mayor o menor), recarga sola.

`version.json` también tiene `apk`: la última versión de la app de Android. Al compilar una app nueva, copiar el APK a `Marcador-padel.apk` (raíz) y actualizar `apk`; Ajustes avisa a quien tenga una más vieja.

### Numeración de versiones: `0.2.5.2`
- `0`: beta (pasa a 1 cuando esté todo listo).
- `2`: beta 2.
- `5`: versión del APK. Sube cada vez que hay que reinstalar la app (`versionName` y `versionCode` en `android/AndroidManifest.xml`, y `apk` en `version.json`). **Cuando sube, el último número vuelve a 0.**
- `2`: versión de la página (`VER`). Sube de a 1 con cada cambio que llega sin reinstalar. Se cuenta desde 0 en cada APK: la 0.2.5.0 es la del APK, la .1 y la .2 los cambios que vinieron después.

Hay que cambiar el número en tres lugares: `VER` en `index.html`, `v` en `version.json` y `CACHE` en `sw.js` (`marcador-0.2.5.2`).

Los PR que esperan para sumarse no reservan número: no tocan esos tres lugares, y el número se pone recién al mergearlos (el que sigue al de `main` en ese momento).

Ajustes muestra los tres primeros números de la app más `VER`.

Solo hace falta un APK nuevo si se cambia algo de `android/` (ver `android/build.sh`).

Desde la app 0.2.5, la app de Android le ofrece a la página `Android.shareImage(base64)` (compartir la imagen del resultado con el menú de Android, a través de `ShareProvider`) y `Android.savePdf(base64, nombre)` (guardar el PDF de estadísticas en Descargas y abrirlo). Para compilar en Ubuntu: `apt install android-sdk-build-tools dalvik-exchange` y un `android.jar` de API 34. La clave de firma **no** está en el repositorio; sin la misma clave, Android no deja instalar la actualización encima. Desde la app 0.2.5 se usa una clave nueva (alias `marcador`, SHA-256 `3C:DE:06:5A:…:16:78:FD`), guardada en los archivos del proyecto: quien tenga la 0.2.4 o anterior tiene que desinstalarla antes de instalar la 0.2.5.

## Marcador en vivo
En Ajustes → *En vivo* se activa la transmisión: el marcador arma un enlace (y un QR) para que cualquiera siga el partido desde el navegador, con estadísticas, ritmo del partido y juego a juego.
- No usa servidor propio ni cuenta: publica en dos servidores MQTT públicos y gratuitos a la vez (`broker.emqx.io` y `broker.hivemq.com`), así si uno falla sigue el otro. El último estado queda guardado en el servidor ("retenido"), y quien abre el enlace lo ve al instante.
- El marcador nunca espera a la red: sin señal sigue andando y, al volver la conexión, manda el último estado.
- Cualquiera que tenga el código del enlace puede ver el partido (los nombres incluidos). *Cambiar enlace* deja el anterior sin actualizar.
- La transmisión se guarda aparte del partido (`marcadorVivo` en el almacenamiento local), así Deshacer o Nuevo partido no la cortan.
