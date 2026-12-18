package com.marcador.padel;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

// Entrega a otras apps (WhatsApp, Instagram...) las imágenes que la app guarda en cache/compartir.
// Hace lo mismo que el FileProvider de androidx, sin agregar librerías.
public class ShareProvider extends ContentProvider {
  static final String AUTH = "com.marcador.padel.compartir";

  static File dir(android.content.Context c) { File d = new File(c.getCacheDir(), "compartir"); d.mkdirs(); return d; }
  static Uri uriFor(File f) { return Uri.parse("content://" + AUTH + "/" + f.getName()); }

  private File file(Uri u) throws FileNotFoundException {
    String n = u.getLastPathSegment();
    if (n == null || n.contains("/") || n.contains("..")) throw new FileNotFoundException();
    File f = new File(dir(getContext()), n);
    if (!f.exists()) throw new FileNotFoundException();
    return f;
  }

  @Override public boolean onCreate() { return true; }

  @Override public String getType(Uri u) {
    String n = u.getLastPathSegment();
    if (n != null && n.endsWith(".txt")) return "text/plain";
    return n != null && n.endsWith(".pdf") ? "application/pdf" : "image/png";
  }

  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
    return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
  }

  @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String sort) {
    File f;
    try { f = file(u); } catch (FileNotFoundException e) { return null; }
    if (cols == null) cols = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
    MatrixCursor c = new MatrixCursor(cols, 1);
    Object[] row = new Object[cols.length];
    for (int i = 0; i < cols.length; i++) {
      if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = f.getName();
      else if (OpenableColumns.SIZE.equals(cols[i])) row[i] = f.length();
    }
    c.addRow(row);
    return c;
  }

  @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
