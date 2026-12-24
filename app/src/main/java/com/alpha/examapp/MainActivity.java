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
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends AppCompatActivity implements TextToSpeech.OnInitListener {
    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private static final int RC_GOOGLE_SIGN_IN = 9001;
    private GoogleSignInClient googleSignInClient;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        try {
            tts = new TextToSpeech(this, this);
        } catch (Exception ignored) {
            ttsReady = false;
        }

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

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true;
            try {
                if (tts != null) {
                    tts.setSpeechRate(0.95f);
                }
            } catch (Exception ignored) {}
        }
    }

    @Override
    protected void onDestroy() {
        try {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
            }
        } catch (Exception ignored) {}
        super.onDestroy();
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

        @JavascriptInterface
        public void saveImageBase64(String dataUrl, String displayName) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saving result card...", Toast.LENGTH_SHORT).show());
            new Thread(() -> {
                try {
                    String safeName = (displayName == null || displayName.trim().isEmpty())
                        ? "ALPHA_Result_Card.png"
                        : displayName.replaceAll("[^a-zA-Z0-9._-]", "_");
                    if (!safeName.toLowerCase().endsWith(".png")) {
                        safeName = safeName + ".png";
                    }
                    String base64Part = dataUrl;
                    int comma = dataUrl.indexOf(",");
                    if (comma >= 0) {
                        base64Part = dataUrl.substring(comma + 1);
                    }
                    byte[] imgBytes = Base64.decode(base64Part, Base64.DEFAULT);

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        values.put(MediaStore.Downloads.MIME_TYPE, "image/png");
                        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/ALPHA");
                        ContentResolver resolver = getContentResolver();
                        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri == null) {
                            throw new Exception("Could not create image in Downloads");
                        }
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out == null) throw new Exception("Could not open output stream");
                            out.write(imgBytes);
                        }
                    } else {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "ALPHA");
                        if (!dir.exists()) dir.mkdirs();
                        File outFile = new File(dir, safeName);
                        try (OutputStream out = new FileOutputStream(outFile)) {
                            out.write(imgBytes);
                        }
                    }
                    final String finalName = safeName;
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads/ALPHA/" + finalName + " — ready for WhatsApp Status!", Toast.LENGTH_LONG).show());
                } catch (Exception e) {
                    final String msg = e.getMessage() != null ? e.getMessage() : "Error";
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Save failed: " + msg, Toast.LENGTH_LONG).show());
                }
            }).start();
        }

        @JavascriptInterface
        public void saveHtmlFile(String htmlContent, String displayName) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saving Mistake Sheet...", Toast.LENGTH_SHORT).show());
            new Thread(() -> {
                try {
                    String safeName = (displayName == null || displayName.trim().isEmpty())
                        ? "ALPHA_Mistake_Sheet.html"
                        : displayName.replaceAll("[^a-zA-Z0-9._-]", "_");
                    if (!safeName.toLowerCase().endsWith(".html")) {
                        safeName = safeName + ".html";
                    }
                    byte[] bytes = htmlContent.getBytes(StandardCharsets.UTF_8);

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        values.put(MediaStore.Downloads.MIME_TYPE, "text/html");
                        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/ALPHA");
                        ContentResolver resolver = getContentResolver();
                        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri == null) {
                            throw new Exception("Could not create file in Downloads");
                        }
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out == null) throw new Exception("Could not open output stream");
                            out.write(bytes);
                        }
                    } else {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "ALPHA");
                        if (!dir.exists()) dir.mkdirs();
                        File outFile = new File(dir, safeName);
                        try (OutputStream out = new FileOutputStream(outFile)) {
                            out.write(bytes);
                        }
                    }
                    final String finalName = safeName;
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads/ALPHA/" + finalName, Toast.LENGTH_LONG).show());
                } catch (Exception e) {
                    final String msg = e.getMessage() != null ? e.getMessage() : "Error";
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Save failed: " + msg, Toast.LENGTH_LONG).show());
                }
            }).start();
        }

        @JavascriptInterface
        public void speak(String text, String langCode) {
            runOnUiThread(() -> {
                if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) {
                    Toast.makeText(MainActivity.this, "Voice reader unavailable on this device", Toast.LENGTH_SHORT).show();
                    return;
                }
                try {
                    Locale loc;
                    if ("bn".equalsIgnoreCase(langCode) || (langCode != null && langCode.startsWith("bn"))) {
                        loc = new Locale("bn", "IN");
                    } else if ("hi".equalsIgnoreCase(langCode) || (langCode != null && langCode.startsWith("hi"))) {
                        loc = new Locale("hi", "IN");
                    } else {
                        loc = new Locale("en", "IN");
                    }
                    int res = tts.setLanguage(loc);
                    if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.ENGLISH);
                    }
                    tts.stop();
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "alpha_q_tts");
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "TTS error", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void stopSpeak() {
            runOnUiThread(() -> {
                try {
                    if (tts != null) tts.stop();
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void startGoogleSignIn() {
            startGoogleSignIn("");
        }

        @JavascriptInterface
        public void startGoogleSignIn(String webClientId) {
            runOnUiThread(() -> {
                try {
                    GoogleSignInOptions.Builder b = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                        .requestEmail()
                        .requestProfile();
                    if (webClientId != null && !webClientId.trim().isEmpty()) {
                        b.requestIdToken(webClientId.trim());
                    }
                    googleSignInClient = GoogleSignIn.getClient(MainActivity.this, b.build());
                    googleSignInClient.signOut().addOnCompleteListener(task -> {
                        Intent signInIntent = googleSignInClient.getSignInIntent();
                        startActivityForResult(signInIntent, RC_GOOGLE_SIGN_IN);
                    });
                } catch (Exception e) {
                    notifyGoogleError("Could not open Google Account Picker: " + e.getMessage());
                }
            });
        }
    }

    private void notifyGoogleError(String msg) {
        if (webView == null) return;
        String safe = JSONObject.quote(msg == null ? "Google Sign-In failed" : msg);
        webView.post(() -> webView.evaluateJavascript(
            "if(window.__alphaOnGoogleSignInError) window.__alphaOnGoogleSignInError(" + safe + ");",
            null
        ));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == RC_GOOGLE_SIGN_IN) {
            Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
            try {
                GoogleSignInAccount account = task.getResult(ApiException.class);
                if (account != null && webView != null) {
                    String idTok = JSONObject.quote(account.getIdToken() == null ? "" : account.getIdToken());
                    String em = JSONObject.quote(account.getEmail() == null ? "" : account.getEmail());
                    String nm = JSONObject.quote(account.getDisplayName() == null ? "" : account.getDisplayName());
                    webView.post(() -> webView.evaluateJavascript(
                        "if(window.__alphaOnGoogleSignIn) window.__alphaOnGoogleSignIn(" + idTok + "," + em + "," + nm + ");",
                        null
                    ));
                } else {
                    notifyGoogleError("No Google account returned.");
                }
            } catch (ApiException e) {
                int code = e.getStatusCode();
                if (code == 12501) {
                    notifyGoogleError("Google Sign-In cancelled.");
                } else if (code == 10) {
                    notifyGoogleError("Google Sign-In setup incomplete (Error 10: add SHA-1 & enable Google in console).");
                } else {
                    notifyGoogleError("Google Sign-In failed (code " + code + ").");
                }
            } catch (Exception e) {
                notifyGoogleError("Google Sign-In error: " + e.getMessage());
            }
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
