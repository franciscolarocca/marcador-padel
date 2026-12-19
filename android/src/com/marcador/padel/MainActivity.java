package com.marcador.padel;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Locale;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
  private WebView web;
  private TextToSpeech tts;
  private boolean ttsOk = false;
  static final String REMOTE = "https://franciscolarocca.github.io/marcador-padel/";
  static final String LOCAL = "file:///android_asset/index.html";
  private long pausedAt = 0;

  // ---- Copia de adentro de la app (sin internet) ----
  // Antes, cualquier error al cargar dejaba la app en la copia que trae el APK (vieja) hasta cerrarla.
  // Ahora: reintenta antes de usarla y, mientras está en la copia, se fija cada 20 s si volvió internet;
  // al volver carga la página publicada y le pasa el partido y el historial jugados sin conexión.
  private boolean local = false;
  private int fallos = 0;
  private boolean errado = false;
  private String traer = null;
  private final Runnable reintentar = new Runnable() { public void run() { if (!local && web != null) web.loadUrl(REMOTE); } };
  private final Runnable vigilar = new Runnable() { public void run() {
    if (!local) return;
    new Thread(new Runnable() { public void run() {
      boolean ok = false;
      try {
        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(REMOTE + "version.json?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(5000); c.setReadTimeout(5000); c.setUseCaches(false);
        ok = c.getResponseCode() == 200; c.disconnect();
      } catch (Exception e) {}
      final boolean hay = ok;
      h.post(new Runnable() { public void run() { if (hay) volver(); else if (local) h.postDelayed(vigilar, 20000); } });
    }}).start();
  }};

  private void irLocal(WebView v) {
    errado = true;
    if (local) return;
    if (fallos++ < 2) { v.loadUrl("about:blank"); h.removeCallbacks(reintentar); h.postDelayed(reintentar, 1500); return; }
    local = true; v.loadUrl(LOCAL);
    h.removeCallbacks(vigilar); h.postDelayed(vigilar, 20000);
  }

  private void volver() {
    if (!local || web == null) return;
    h.removeCallbacks(vigilar);
    web.evaluateJavascript("JSON.stringify({m:localStorage.getItem('marcador'),h:localStorage.getItem('marcador-historial')})",
      new android.webkit.ValueCallback<String>() { public void onReceiveValue(String v) {
        traer = (v != null && v.startsWith("\"")) ? v : null;
        local = false; fallos = 0; web.loadUrl(REMOTE);
      }});
  }

  // Suma a la página publicada lo jugado en la copia: partidos del historial que no tenga y el partido en curso si es más nuevo.
  static final String JUNTAR = "(function(d){try{d=JSON.parse(d);var c=false,K='marcador-historial';"
    + "if(d.h){var a=JSON.parse(d.h)||[],b=JSON.parse(localStorage.getItem(K)||'[]')||[],ids={};b.forEach(function(r){ids[r.id]=1});"
    + "a.forEach(function(r){if(r&&!ids[r.id]){b.push(r);c=true}});"
    + "if(c){b.sort(function(x,y){return (y.t0||0)-(x.t0||0)});localStorage.setItem(K,JSON.stringify(b.slice(0,300)))}}"
    + "if(d.m){var u=function(x){if(!x||!x.S)return 0;var L=x.L||[],t=L.length&&L[L.length-1].t||0;return Math.max(t,x.S.t0||0)};"
    + "var lm=JSON.parse(d.m),rm=JSON.parse(localStorage.getItem('marcador')||'null');"
    + "if(lm&&lm.L&&lm.L.length&&u(lm)>u(rm)){localStorage.setItem('marcador',d.m);c=true}}"
    + "if(c)location.reload()}catch(e){}})(";

  // ---- Control Bluetooth de fotos (manda volumen + / volumen -) ----
  // Modo "off": el volumen funciona normal. "dos": + suma arriba/izquierda, - suma abajo/derecha.
  // "uno": 1 toque = arriba/izquierda, 2 toques = abajo/derecha. En ambos, mantener apretado = deshacer.
  private volatile String remoteMode = "off";
  private final Handler h = new Handler(Looper.getMainLooper());
  static final long LONG_MS = 650, DOUBLE_MS = 380;
  private int taps = 0;
  private boolean longFired = false;
  private final Runnable longPress = new Runnable() { public void run() {
    longFired = true; taps = 0; h.removeCallbacks(singleTap); send("u");
  }};
  private final Runnable singleTap = new Runnable() { public void run() { taps = 0; send("a"); } };

  private void send(String k) {
    if (web != null) web.evaluateJavascript("window.remoteKey&&remoteKey('" + k + "')", null);
  }

  // Botón grande de los controles "Remote Shutter" (iOS) = volumen +; botón chico (Android) = Enter.
  private static boolean isEnter(int c) {
    return c == KeyEvent.KEYCODE_ENTER || c == KeyEvent.KEYCODE_NUMPAD_ENTER || c == KeyEvent.KEYCODE_DPAD_CENTER;
  }
  private static boolean isRemoteKey(KeyEvent e) {
    int c = e.getKeyCode();
    if (isEnter(c)) {
      // El Enter del teclado de la pantalla (al escribir nombres) no cuenta: solo el de un aparato físico.
      android.view.InputDevice d = e.getDevice();
      return d != null && !d.isVirtual();
    }
    return c == KeyEvent.KEYCODE_VOLUME_UP || c == KeyEvent.KEYCODE_VOLUME_DOWN || c == KeyEvent.KEYCODE_CAMERA;
  }

  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    int c = e.getKeyCode();
    if (!isRemoteKey(e) || "off".equals(remoteMode)) return super.dispatchKeyEvent(e);
    if (e.getAction() == KeyEvent.ACTION_DOWN) {
      if (e.getRepeatCount() == 0) {
        longFired = false;
        h.removeCallbacks(singleTap); // un segundo toque en camino: esperar a ver si es doble
        h.removeCallbacks(longPress);
        h.postDelayed(longPress, LONG_MS);
      }
      return true;
    }
    if (e.getAction() == KeyEvent.ACTION_UP) {
      h.removeCallbacks(longPress);
      if (longFired) return true;
      if ("dos".equals(remoteMode)) {
        send(c == KeyEvent.KEYCODE_VOLUME_DOWN || isEnter(c) ? "b" : "a");
      } else {
        taps++;
        h.removeCallbacks(singleTap);
        if (taps >= 2) { taps = 0; send("b"); }
        else h.postDelayed(singleTap, DOUBLE_MS);
      }
    }
    return true;
  }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams lp = getWindow().getAttributes();
      try { WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(lp, 1); } catch (Exception e) {}
      getWindow().setAttributes(lp);
    }
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        return !(url.startsWith("file:") || url.startsWith(REMOTE));
      }
      // Sin internet y sin copia guardada: reintenta y, si sigue sin poder, usa la versión que viene dentro de la app.
      @Override public void onReceivedError(WebView v, int code, String desc, String url) {
        if (Build.VERSION.SDK_INT < 23 && url != null && url.startsWith(REMOTE)) irLocal(v);
      }
      @Override public void onReceivedError(WebView v, android.webkit.WebResourceRequest req, android.webkit.WebResourceError err) {
        if (req.isForMainFrame() && req.getUrl().toString().startsWith(REMOTE)) irLocal(v);
      }
      @Override public void onReceivedHttpError(WebView v, android.webkit.WebResourceRequest req, android.webkit.WebResourceResponse res) {
        if (req.isForMainFrame() && res.getStatusCode() >= 400 && req.getUrl().toString().startsWith(REMOTE)) irLocal(v);
      }
      @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
        if (url != null && url.startsWith(REMOTE)) errado = false;
      }
      @Override public void onPageFinished(WebView v, String url) {
        if (url == null || !url.startsWith(REMOTE) || local || errado) return;
        fallos = 0;
        if (traer != null) { String t = traer; traer = null; v.evaluateJavascript(JUNTAR + t + ")", null); }
      }
    });
    web.setWebChromeClient(new android.webkit.WebChromeClient() {
      // Cámara para leer códigos QR (carnets y partidos). Se pide el permiso la primera vez.
      @Override public void onPermissionRequest(final android.webkit.PermissionRequest r) {
        runOnUiThread(new Runnable() { public void run() {
          boolean cam = false;
          for (String x : r.getResources()) if (android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x)) cam = true;
          if (!cam) { r.deny(); return; }
          if (Build.VERSION.SDK_INT < 23 || checkSelfPermission(android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            r.grant(new String[] { android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE });
          } else {
            camReq = r;
            requestPermissions(new String[] { android.Manifest.permission.CAMERA }, 7);
          }
        }});
      }
      // Elegir un archivo (para recibir un partido o un historial).
      @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<android.net.Uri[]> cb, FileChooserParams p) {
        if (fileCb != null) fileCb.onReceiveValue(null);
        fileCb = cb;
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_GET_CONTENT);
        i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        try { startActivityForResult(android.content.Intent.createChooser(i, "Elegir archivo"), 8); }
        catch (Exception e) { fileCb = null; return false; }
        return true;
      }
    });
    web.addJavascriptInterface(new Bridge(), "Android");
    setContentView(web);
    tts = new TextToSpeech(this, this);
    web.loadUrl(REMOTE);
    immersive();
    recibido(getIntent());
  }

  // ---- Cámara, archivos y lo que llega de otras apps ----
  private android.webkit.PermissionRequest camReq;
  private android.webkit.ValueCallback<android.net.Uri[]> fileCb;
  private volatile String pending = "";

  @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
    if (code != 7 || camReq == null) return;
    if (res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED)
      camReq.grant(new String[] { android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE });
    else camReq.deny();
    camReq = null;
  }

  @Override protected void onActivityResult(int code, int result, android.content.Intent data) {
    if (code != 8 || fileCb == null) { super.onActivityResult(code, result, data); return; }
    android.net.Uri u = (result == RESULT_OK && data != null) ? data.getData() : null;
    fileCb.onReceiveValue(u != null ? new android.net.Uri[] { u } : null);
    fileCb = null;
  }

  @Override protected void onNewIntent(android.content.Intent i) { super.onNewIntent(i); setIntent(i); recibido(i); }

  // Un archivo abierto con la app, algo compartido a la app o un link del marcador: se guarda y la página lo levanta.
  private void recibido(android.content.Intent i) {
    if (i == null) return;
    String t = null;
    try {
      String a = i.getAction();
      if (android.content.Intent.ACTION_VIEW.equals(a) && i.getData() != null) {
        android.net.Uri u = i.getData();
        t = "https".equals(u.getScheme()) ? u.toString() : leer(u);
      } else if (android.content.Intent.ACTION_SEND.equals(a)) {
        android.net.Uri u = i.getParcelableExtra(android.content.Intent.EXTRA_STREAM);
        t = u != null ? leer(u) : i.getStringExtra(android.content.Intent.EXTRA_TEXT);
      }
    } catch (Exception e) {}
    if (t == null || t.isEmpty()) return;
    pending = t;
    i.setAction(null); i.setData(null);
    if (web != null) web.evaluateJavascript("window.revisarRecibido&&revisarRecibido()", null);
  }

  private String leer(android.net.Uri u) throws java.io.IOException {
    java.io.InputStream in = getContentResolver().openInputStream(u);
    if (in == null) return null;
    java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
    byte[] b = new byte[16384]; int n;
    while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 4000000) break; }
    in.close();
    return new String(o.toByteArray(), "UTF-8");
  }

  @Override public void onInit(int status) {
    if (status != TextToSpeech.SUCCESS) return;
    Locale[] ls = { new Locale("es", "AR"), new Locale("es", "US"), new Locale("es", "MX"), new Locale("es", "ES"), new Locale("es") };
    for (Locale l : ls) {
      int r = tts.isLanguageAvailable(l);
      if (r >= TextToSpeech.LANG_AVAILABLE) { tts.setLanguage(l); ttsOk = true; return; }
    }
  }

  // Pantalla completa: esconde la barra de arriba (hora, batería) y la de abajo (navegación y apps de Samsung).
  // Se vuelven a ver deslizando desde el borde y se esconden solas.
  private void immersive() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      android.view.WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) {
        c.hide(android.view.WindowInsets.Type.systemBars());
        c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        return;
      }
    }
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
  }

  @Override protected void onPause() { super.onPause(); pausedAt = System.currentTimeMillis(); }

  // Si la app estuvo en segundo plano más de 10 minutos, recarga para traer la última versión.
  // El partido no se pierde: queda guardado en el teléfono.
  @Override protected void onResume() {
    super.onResume();
    immersive();
    if (local) { h.removeCallbacks(vigilar); h.post(vigilar); }
    else if (pausedAt > 0 && System.currentTimeMillis() - pausedAt > 10 * 60 * 1000) web.loadUrl(REMOTE);
  }

  @Override public void onConfigurationChanged(android.content.res.Configuration c) {
    super.onConfigurationChanged(c);
    immersive();
    if (web != null) web.evaluateJavascript("window.temaSistema&&temaSistema()", null); // cambió el modo oscuro
    h.postDelayed(new Runnable() { public void run() { immersive(); } }, 300);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

  @Override public void onBackPressed() {
    // Cierra la hoja de ajustes si está abierta; si no, sale.
    web.evaluateJavascript("(function(){var o=document.querySelector('.sheet:not([hidden])');if(o){o.hidden=true;return 1}return 0})()",
      new android.webkit.ValueCallback<String>() {
        public void onReceiveValue(String v) { if (!"1".equals(v)) MainActivity.super.onBackPressed(); }
      });
  }

  @Override protected void onDestroy() { if (tts != null) tts.shutdown(); super.onDestroy(); }

  class Bridge {
    @JavascriptInterface public void speak(String t) {
      if (tts != null && ttsOk) tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "m");
    }
    // Versión de la app (desde la 2.5), para mostrarla en Ajustes.
    @JavascriptInterface public String version() {
      try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
    }
    // true si el teléfono está en modo oscuro (para el estilo "Automático").
    @JavascriptInterface public boolean isDark() {
      int m = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
      return m == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }
    // Comparte la imagen del resultado (PNG en base64) con el menú de Android: WhatsApp, historias de Instagram, etc.
    @JavascriptInterface public void shareImage(String b64) {
      try {
        byte[] data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
        java.io.File f = new java.io.File(ShareProvider.dir(MainActivity.this), "resultado-padel.png");
        java.io.FileOutputStream o = new java.io.FileOutputStream(f);
        o.write(data); o.close();
        android.net.Uri uri = ShareProvider.uriFor(f);
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_SEND);
        i.setType("image/png");
        i.putExtra(android.content.Intent.EXTRA_STREAM, uri);
        i.setClipData(android.content.ClipData.newRawUri("", uri));
        i.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final android.content.Intent ch = android.content.Intent.createChooser(i, "Compartir resultado");
        ch.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(new Runnable() { public void run() {
          try { startActivity(ch); } catch (Exception e) {}
        }});
      } catch (Exception e) {}
    }
    // Guarda el PDF de estadísticas en Descargas y lo abre (desde ahí se puede compartir).
    // Devuelve "ok" o "error".
    @JavascriptInterface public String savePdf(String b64, String name) {
      try {
        byte[] data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
        String file = name.replaceAll("[^A-Za-z0-9._-]", "_");
        android.net.Uri uri;
        if (Build.VERSION.SDK_INT >= 29) {
          android.content.ContentValues v = new android.content.ContentValues();
          v.put("_display_name", file);
          v.put("mime_type", "application/pdf");
          v.put("relative_path", android.os.Environment.DIRECTORY_DOWNLOADS);
          uri = getContentResolver().insert(android.net.Uri.parse("content://media/external/downloads"), v);
          if (uri == null) return "error";
          java.io.OutputStream o = getContentResolver().openOutputStream(uri);
          o.write(data); o.close();
        } else {
          java.io.File dir = getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS);
          if (dir == null) dir = getFilesDir();
          dir.mkdirs();
          java.io.File f = new java.io.File(dir, file);
          java.io.FileOutputStream o = new java.io.FileOutputStream(f);
          o.write(data); o.close();
          // Antes de Android 10 no hay MediaStore de descargas: se abre el archivo directo.
          android.os.StrictMode.setVmPolicy(new android.os.StrictMode.VmPolicy.Builder().build());
          uri = android.net.Uri.fromFile(f);
        }
        final android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/pdf");
        i.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION | android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
        runOnUiThread(new Runnable() { public void run() {
          try { startActivity(i); } catch (Exception e) {} // sin visor de PDF: queda guardado igual
        }});
        return "ok";
      } catch (Exception e) {
        return "error";
      }
    }
    // Lo que llegó de afuera (archivo o link), una sola vez.
    @JavascriptInterface public String pendingImport() { String t = pending; pending = ""; return t; }
    // Comparte un archivo de texto (partido o historial) con el menú de Android: WhatsApp, Drive, etc.
    @JavascriptInterface public void shareFile(String text, String name) {
      try {
        String file = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (!file.endsWith(".txt")) file += ".txt";
        java.io.File f = new java.io.File(ShareProvider.dir(MainActivity.this), file);
        java.io.FileOutputStream o = new java.io.FileOutputStream(f);
        o.write(text.getBytes("UTF-8")); o.close();
        android.net.Uri uri = ShareProvider.uriFor(f);
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(android.content.Intent.EXTRA_STREAM, uri);
        i.setClipData(android.content.ClipData.newRawUri("", uri));
        i.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final android.content.Intent ch = android.content.Intent.createChooser(i, "Mandar archivo");
        ch.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(new Runnable() { public void run() { try { startActivity(ch); } catch (Exception e) {} }});
      } catch (Exception e) {}
    }
    @JavascriptInterface public void remote(String mode) {
      remoteMode = ("dos".equals(mode) || "uno".equals(mode)) ? mode : "off";
    }
    @JavascriptInterface public void keep(final boolean on) {
      runOnUiThread(new Runnable() { public void run() {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      }});
    }
  }
}
