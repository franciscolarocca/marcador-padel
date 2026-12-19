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
      // Sin internet y sin copia guardada: usa la versión que viene dentro de la app.
      @Override public void onReceivedError(WebView v, int code, String desc, String url) {
        if (url != null && url.startsWith(REMOTE)) v.loadUrl(LOCAL);
      }
      @Override public void onReceivedError(WebView v, android.webkit.WebResourceRequest req, android.webkit.WebResourceError err) {
        if (req.isForMainFrame() && req.getUrl().toString().startsWith(REMOTE)) v.loadUrl(LOCAL);
      }
      @Override public void onReceivedHttpError(WebView v, android.webkit.WebResourceRequest req, android.webkit.WebResourceResponse res) {
        if (req.isForMainFrame() && res.getStatusCode() >= 400) v.loadUrl(LOCAL);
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
    if (android.content.Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null && SCHEME.equals(i.getData().getScheme())) {
      final android.net.Uri u = i.getData(); i.setAction(null); i.setData(null);
      volviDeGoogle(u); return;
    }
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
    // Volvió de la pantalla de Google sin terminar (la cerró o tocó atrás): se avisa a la página.
    if (prefs().getString("g_state", null) != null) h.postDelayed(new Runnable() { public void run() {
      if (!canjeando && prefs().getString("g_state", null) != null) { prefs().edit().remove("g_state").remove("g_ver").apply(); avisar(null, 0, "cancelado"); }
    }}, 2500);
    if (pausedAt > 0 && System.currentTimeMillis() - pausedAt > 10 * 60 * 1000) web.loadUrl(REMOTE);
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

  // ---- Iniciar sesión con Google para sincronizar con Drive ----
  // Google no deja iniciar sesión dentro de la vista web: se abre el navegador y Google vuelve a la app con
  // com.marcador.padel:/oauth2redirect (OAuth con PKCE, cliente "Android" sin secreto). La app guarda solo el
  // permiso para renovar (refresh token) en su almacenamiento privado y le pasa a la página permisos de una hora.
  static final String SCHEME = "com.marcador.padel", REDIR = SCHEME + ":/oauth2redirect";
  static final String TOKEN_URL = "https://oauth2.googleapis.com/token";
  private volatile boolean canjeando = false;
  private android.content.SharedPreferences prefs() { return getSharedPreferences("google", MODE_PRIVATE); }

  private void avisar(String tok, long exp, String err) {
    try {
      org.json.JSONObject o = new org.json.JSONObject();
      if (tok != null) { o.put("tok", tok); o.put("exp", exp); String m = prefs().getString("g_email", ""); if (!m.isEmpty()) o.put("email", m); }
      else o.put("err", err == null ? "error" : err);
      final String js = "window.nubeNativo&&nubeNativo(" + org.json.JSONObject.quote(o.toString()) + ")";
      runOnUiThread(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(js, null); }});
    } catch (Exception e) {}
  }

  private static org.json.JSONObject post(String url, String body) throws Exception {
    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
    c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(15000); c.setReadTimeout(20000);
    c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
    java.io.OutputStream o = c.getOutputStream(); o.write(body.getBytes("UTF-8")); o.close();
    int code = c.getResponseCode();
    java.io.InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
    java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
    if (in != null) { byte[] x = new byte[4096]; int n; while ((n = in.read(x)) > 0) b.write(x, 0, n); in.close(); }
    String t = new String(b.toByteArray(), "UTF-8");
    org.json.JSONObject j = t.isEmpty() ? new org.json.JSONObject() : new org.json.JSONObject(t);
    j.put("_code", code);
    return j;
  }
  private static String enc(String v) { try { return java.net.URLEncoder.encode(v, "UTF-8"); } catch (Exception e) { return ""; } }
  private static String b64u(byte[] b) { return android.util.Base64.encodeToString(b, android.util.Base64.URL_SAFE | android.util.Base64.NO_PADDING | android.util.Base64.NO_WRAP); }

  // El mail de la cuenta viene dentro del id_token (no hace falta verificarlo: solo se muestra).
  private void guardarMail(org.json.JSONObject j) {
    try {
      String id = j.optString("id_token", "");
      if (id.isEmpty()) return;
      String p = new String(android.util.Base64.decode(id.split("\\.")[1], android.util.Base64.URL_SAFE | android.util.Base64.NO_PADDING), "UTF-8");
      String m = new org.json.JSONObject(p).optString("email", "");
      if (!m.isEmpty()) prefs().edit().putString("g_email", m).apply();
    } catch (Exception e) {}
  }

  private void login(final String cid, final String scope, final boolean interactivo) {
    new Thread(new Runnable() { public void run() {
      android.content.SharedPreferences sp = prefs();
      String rt = sp.getString("g_rt", null);
      if (rt != null) {
        try {
          org.json.JSONObject j = post(TOKEN_URL, "grant_type=refresh_token&client_id=" + enc(cid) + "&refresh_token=" + enc(rt));
          if (j.has("access_token")) { avisar(j.getString("access_token"), j.optLong("expires_in", 3600), null); return; }
          if ("invalid_grant".equals(j.optString("error"))) sp.edit().remove("g_rt").apply(); // revocado o vencido
          else { avisar(null, 0, "red"); return; }
        } catch (Exception e) { avisar(null, 0, "red"); return; }
      }
      if (!interactivo) { avisar(null, 0, "nologin"); return; }
      java.security.SecureRandom sr = new java.security.SecureRandom();
      byte[] r = new byte[32], q = new byte[12]; sr.nextBytes(r); sr.nextBytes(q);
      String ver = b64u(r), state = b64u(q), ch;
      try { ch = b64u(java.security.MessageDigest.getInstance("SHA-256").digest(ver.getBytes("US-ASCII"))); }
      catch (Exception e) { avisar(null, 0, "error"); return; }
      sp.edit().putString("g_ver", ver).putString("g_state", state).putString("g_cid", cid).apply();
      final android.net.Uri u = android.net.Uri.parse("https://accounts.google.com/o/oauth2/v2/auth?response_type=code&access_type=offline&prompt=" + enc("select_account consent")
          + "&client_id=" + enc(cid) + "&redirect_uri=" + enc(REDIR) + "&scope=" + enc(scope)
          + "&code_challenge=" + ch + "&code_challenge_method=S256&state=" + state);
      runOnUiThread(new Runnable() { public void run() {
        try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, u)); }
        catch (Exception e) { prefs().edit().remove("g_state").apply(); avisar(null, 0, "sin-navegador"); }
      }});
    }}).start();
  }

  private void volviDeGoogle(final android.net.Uri u) {
    final android.content.SharedPreferences sp = prefs();
    final String state = sp.getString("g_state", null), ver = sp.getString("g_ver", null), cid = sp.getString("g_cid", "");
    sp.edit().remove("g_state").remove("g_ver").apply();
    final String code = u.getQueryParameter("code");
    if (state == null || ver == null || !state.equals(u.getQueryParameter("state")) || code == null) {
      avisar(null, 0, u.getQueryParameter("error") != null ? "cancelado" : "error"); return;
    }
    canjeando = true;
    new Thread(new Runnable() { public void run() {
      try {
        org.json.JSONObject j = post(TOKEN_URL, "grant_type=authorization_code&client_id=" + enc(cid) + "&code=" + enc(code)
            + "&code_verifier=" + enc(ver) + "&redirect_uri=" + enc(REDIR));
        if (!j.has("access_token")) { avisar(null, 0, "error"); return; }
        if (j.has("refresh_token")) sp.edit().putString("g_rt", j.getString("refresh_token")).apply();
        guardarMail(j);
        avisar(j.getString("access_token"), j.optLong("expires_in", 3600), null);
      } catch (Exception e) { avisar(null, 0, "red"); }
      finally { canjeando = false; }
    }}).start();
  }

  class Bridge {
    // Sincronizar con Google Drive: pide un permiso de acceso; la respuesta llega a window.nubeNativo.
    @JavascriptInterface public void googleLogin(String cid, String scope, boolean interactivo) { login(cid, scope, interactivo); }
    @JavascriptInterface public void googleLogout() {
      final String rt = prefs().getString("g_rt", null);
      prefs().edit().clear().apply();
      if (rt != null) new Thread(new Runnable() { public void run() { try { post("https://oauth2.googleapis.com/revoke", "token=" + enc(rt)); } catch (Exception e) {} }}).start();
    }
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
    // Comparte un texto (el link para invitar amigos) con el menú de Android: WhatsApp, etc.
    @JavascriptInterface public void shareText(String text) {
      android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_SEND);
      i.setType("text/plain");
      i.putExtra(android.content.Intent.EXTRA_TEXT, text);
      final android.content.Intent ch = android.content.Intent.createChooser(i, "Invitar amigos");
      runOnUiThread(new Runnable() { public void run() { try { startActivity(ch); } catch (Exception e) {} }});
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
