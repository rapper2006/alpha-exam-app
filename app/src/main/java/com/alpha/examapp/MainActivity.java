package com.alpha.examapp;

import android.annotation.SuppressLint;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends AppCompatActivity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new PdfBridge(), "AlphaAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("https://wa.me/") || url.startsWith("https://t.me/") || url.startsWith("whatsapp:") || url.startsWith("tg:") || url.startsWith("https://github.com/") || url.endsWith(".apk")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                        return true;
                    } catch (Exception e) {
                        return false;
                    }
                }
                return false;
            }
        });
        webView.loadUrl("file:///android_asset/www/index.html");
        setContentView(webView);
    }

    private class PdfBridge {
        @JavascriptInterface
        public void savePdf(String assetRelPath, String displayName) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Downloading " + displayName + "...", Toast.LENGTH_SHORT).show());
            new Thread(() -> {
                try {
                    String safeName = (displayName == null || displayName.trim().isEmpty())
                        ? "study_material.pdf"
                        : displayName.replaceAll("[^a-zA-Z0-9._-]", "_");
                    if (!safeName.toLowerCase().endsWith(".pdf")) {
                        safeName = safeName + ".pdf";
                    }
                    String assetPath = "www/" + assetRelPath;
                    try (InputStream in = getAssets().open(assetPath)) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            ContentValues values = new ContentValues();
                            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                            values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
                            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/ALPHA");
                            ContentResolver resolver = getContentResolver();
                            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                            if (uri == null) {
                                throw new Exception("Could not create file in Downloads");
                            }
                            try (OutputStream out = resolver.openOutputStream(uri)) {
                                if (out == null) {
                                    throw new Exception("Could not open output stream");
                                }
                                byte[] buf = new byte[8192];
                                int len;
                                while ((len = in.read(buf)) != -1) {
                                    out.write(buf, 0, len);
                                }
                            }
                        } else {
                            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "ALPHA");
                            if (!dir.exists()) {
                                dir.mkdirs();
                            }
                            File outFile = new File(dir, safeName);
                            try (OutputStream out = new FileOutputStream(outFile)) {
                                byte[] buf = new byte[8192];
                                int len;
                                while ((len = in.read(buf)) != -1) {
                                    out.write(buf, 0, len);
                                }
                            }
                        }
                    }
                    final String finalName = safeName;
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads/ALPHA/" + finalName, Toast.LENGTH_LONG).show());
                } catch (Exception e) {
                    final String msg = e.getMessage() != null ? e.getMessage() : "Error";
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Download failed: " + msg, Toast.LENGTH_LONG).show());
                }
            }).start();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ try { return (window.__alphaHandleBack && window.__alphaHandleBack()) ? 'HANDLED' : 'EXIT'; } catch(e) { return 'EXIT'; } })()",
                value -> {
                    if (!"\"HANDLED\"".equals(value)) {
                        MainActivity.super.onBackPressed();
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }
}
