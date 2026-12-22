# Marcador de pádel

Marcador para anotar partidos de pádel desde el teléfono, sin publicidad.

- **Web:** https://franciscolarocca.github.io/marcador-padel/ (se puede instalar como app desde Chrome: menú ⋮ → *Agregar a pantalla principal*).
- **iPhone / iPad:** abrir la web en Safari → botón *Compartir* → *Agregar a inicio*. Queda con ícono, a pantalla completa, sin internet y se actualiza sola. Sin control Bluetooth; la imagen del resultado y los PDF salen por el menú de compartir de iOS (*Guardar imagen* la deja en Fotos). Ojo: lo guardado en Safari y en la app de inicio son independientes (historial aparte).
- **APK de Android:** carga esa misma página, así que cada cambio que se sube acá llega solo al teléfono la próxima vez que se abre la app. Si no hay internet, usa la última versión guardada.

## Estadísticas e historial

- Cada punto queda registrado (quién ganó, quién sacaba, si era break point, set point, match point o punto de oro / star point). Con eso se calculan las estadísticas del partido, también por set.
- Opcional, para cuando hay un anotador (Ajustes → Estadísticas → *Hay un anotador*, viene apagado): después de cada punto aparecen 4 botones sobre la barra de abajo para anotar winner o error no forzado por jugador. Si no se toca ninguno, desaparecen a los 6 segundos.
- Los partidos terminados (y los que se dejan a medias al tocar *Nuevo partido*) se guardan en el teléfono (`localStorage`, clave `marcador-historial`).
- PDF: se arma en el propio teléfono, sin librerías ni internet. En el navegador se descarga o se comparte; en la app de Android (0.2.5 en adelante) se guarda en Descargas con `Android.savePdf`. También está *Copiar resumen*.

## Perfiles, amigos y Mis estadísticas (sin servidores)

- Cada uno pone su nombre y queda un perfil con un id al azar (`marcador-perfil`) y un **carnet** en QR. No hay cuentas: todo queda en el dispositivo.
- Quien anota elige los 4 jugadores desde sus amigos (`marcador-amigos`), escaneando el carnet o escribiendo el nombre. Al terminar, **Pasar a los jugadores** muestra el partido en uno o más QR (pasan solos) o lo manda como archivo `.txt`.
- El QR y el archivo llevan un link `…/marcador-padel/#p=parte.total.clave.datos` (partido comprimido con `CompressionStream`). Lo que va después del `#` no se manda a ningún servidor: si se escanea con la cámara del teléfono, se abre el marcador en el navegador y lo guarda ahí.
- El mismo perfil en varios dispositivos: Mi perfil → *Mostrar mi perfil en QR* (`#y=`) o *Pasar mi historial* (archivo con `#r=`: perfil, amigos y partidos; se suma sin repetir). No se sincroniza solo.
- `jugadores.js` tiene todo esto; `qr.js` (cargado solo cuando hace falta) junta qrcode-generator (MIT) y jsQR (Apache 2.0), ver `QR-LICENSES.txt`. jsQR no lee códigos de versión 23: se usa la 24.
- La app de Android 0.2.6 suma cámara (permiso al primer uso), elegir archivos, `Android.shareFile`, `Android.pendingImport` y abrir archivos de texto o links del marcador. Con la 0.2.5 se puede mostrar el QR, pero no escanear ni mandar archivos.
- La app de Android 0.2.7: si al abrir no hay internet reintenta y recién después usa la copia que trae adentro; mientras está en esa copia se fija cada 20 s (y al volver a la app) si hay señal y vuelve sola a la página publicada, pasándole el partido y el historial jugados sin conexión. Antes quedaba en la copia vieja (por ejemplo 0.2.6.0) hasta cerrar la app. El `sw.js` además usa la copia guardada si GitHub contesta con error.

## Importar planilla

- Historial → *Importar planilla* carga partidos de antes desde un Excel (`.xlsx`), un CSV o celdas pegadas. Todo se lee en el dispositivo (`planilla.js`, sin librerías). Reconoce las columnas por el título y se pueden corregir en pantalla.
- Alcanza con el ganador si son siempre las mismas dos parejas; si no, ganadores y perdedores, o las parejas y quién ganó. Fecha y sets son opcionales.
- Esos partidos llevan `man` (1 con hora, 2 solo el día, 3 sin fecha) y el registro de puntos vacío: cuentan en ganados y perdidos, no en las estadísticas de puntos. Tienen su propio tope (3000) y cargar dos veces la misma planilla no los repite.
- Prueba: `node test/planilla/planilla.test.js`.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | El marcador (HTML + CSS + JS) |
| `jugadores.js`, `qr.js` | Perfiles, amigos, pasar partidos por QR o archivo, Mis estadísticas |
| `planilla.js` | Importar partidos de antes desde una planilla |
| `sw.js`, `manifest.webmanifest` | Funciona sin conexión e instalable |
| `fonts/`, `fonts.css` | Fuente Barlow incluida (sin depender de Google) |
| `android/` | Código del APK (WebView + voz nativa + pantalla siempre encendida) |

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
