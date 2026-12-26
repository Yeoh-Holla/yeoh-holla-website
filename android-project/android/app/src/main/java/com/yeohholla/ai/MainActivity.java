package com.yeohholla.ai;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.speech.*;
import android.speech.tts.*;
import android.util.Base64;
import android.widget.Toast;
import java.net.*;
import android.webkit.*;
import com.google.mediapipe.tasks.genai.llminference.LlmInference;
import org.json.JSONObject;
import java.io.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private WebView web;
    private TextToSpeech tts;
    private SpeechRecognizer ears;
    private ValueCallback<Uri[]> picking;
    private LlmInference brain;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS || tts.getVoices() == null) return;
            for (Voice v : tts.getVoices())
                if (v.getName().matches("en-.*-x-(iom|iob|iol|tpd|rjs|gbd)-.*local")) { tts.setVoice(v); break; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = callback;
                try { startActivityForResult(params.createIntent(), 1); } catch (ActivityNotFoundException e) { picking = null; return false; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == 0) request.grant(request.getResources());
                else { request.deny(); requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 2); }
            }
        });
        final Uri site = Uri.parse(getString(R.string.site_url));
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"GET".equals(request.getMethod()) || !site.getHost().equals(url.getHost()) || !url.getPath().startsWith(site.getPath())) return null;
                return page(url, url.getPath().substring(site.getPath().length()));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (site.getHost().equals(request.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); } catch (ActivityNotFoundException ignored) { }
                return true;
            }
        });
        web.addJavascriptInterface(this, "YHNative");
        web.loadUrl(site.toString());
    }

    /* newest file from the website; if offline, the last saved copy, then the copy inside the APK */
    private WebResourceResponse page(Uri url, String name) {
        if (name.isEmpty() || name.endsWith("/")) name += "index.html";
        if (name.contains("..")) return null;
        File saved = new File(getFilesDir(), "web/" + name);
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url.toString()).openConnection();
            c.setConnectTimeout(4000);
            c.setReadTimeout(8000);
            c.setUseCaches(false);
            if (c.getResponseCode() == 200) {
                saved.getParentFile().mkdirs();
                File part = File.createTempFile("web", null, getCacheDir());
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) { copy(in, out); }
                part.renameTo(saved);
            }
        } catch (IOException offline) { /* use a saved copy */ }
        try {
            String ext = name.substring(name.lastIndexOf('.') + 1);
            String type = ext.equals("js") ? "text/javascript" : ext.equals("webmanifest") ? "application/json"
                    : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            return new WebResourceResponse(type, "UTF-8", saved.exists() ? new FileInputStream(saved) : getAssets().open(name));
        } catch (IOException missing) { return null; }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[1 << 16];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request == 1 && picking != null) {
            picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            picking = null;
        }
    }

    private void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }
    private void tell(String text) { runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show()); }

    @JavascriptInterface public void speak(String text, float pitch) { tts.setPitch(pitch); tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "yh"); }
    @JavascriptInterface public void hush() { tts.stop(); }

    @JavascriptInterface public void listen(String lang) {
        runOnUiThread(() -> {
            if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != 0) {
                requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 2);
                js("yhHeard('', 'not-allowed')");
                return;
            }
            if (!SpeechRecognizer.isRecognitionAvailable(this)) { js("yhHeard('', 'unavailable')"); return; }
            if (ears != null) ears.destroy();
            ears = SpeechRecognizer.createSpeechRecognizer(this);
            ears.setRecognitionListener(new RecognitionListener() {
                public void onResults(Bundle b) {
                    java.util.ArrayList<String> words = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    js("yhHeard(" + JSONObject.quote(words == null || words.isEmpty() ? "" : words.get(0)) + ", '')");
                }
                public void onError(int code) { js("yhHeard('', 'no-speech')"); }
                public void onReadyForSpeech(Bundle b) { }
                public void onBeginningOfSpeech() { }
                public void onRmsChanged(float v) { }
                public void onBufferReceived(byte[] b) { }
                public void onEndOfSpeech() { }
                public void onPartialResults(Bundle b) { }
                public void onEvent(int type, Bundle b) { }
            });
            ears.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang));
        });
    }

    /* save into the phone's Downloads folder, then offer to open it */
    private void store(String name, String type, InputStream in) throws IOException {
        if (Build.VERSION.SDK_INT < 29) {
            File file = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
            try (OutputStream out = new FileOutputStream(file)) { copy(in, out); }
            tell("Saved: " + file.getAbsolutePath());
            return;
        }
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, type);
        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        try (OutputStream out = getContentResolver().openOutputStream(uri)) { copy(in, out); }
        tell("Saved in Downloads: " + name);
        try {
            startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (ActivityNotFoundException e) { tell("No app on this phone can open it."); }
    }

    @JavascriptInterface public void save(String name, String type, String base64) {
        try { store(name, type, new ByteArrayInputStream(Base64.decode(base64, Base64.DEFAULT))); }
        catch (Exception e) { tell("Could not save: " + e.getMessage()); }
    }

    @JavascriptInterface public void bible() {
        try (InputStream in = getAssets().open("data/chichewa-bible.pdf")) { store("chichewa-bible.pdf", "application/pdf", in); }
        catch (Exception e) { tell("Could not open the Bible: " + e.getMessage()); }
    }

    /* the model ships inside the APK; MediaPipe needs a real file, so copy it out once */
    private File model() throws IOException {
        File file = new File(getFilesDir(), "model.task");
        if (file.exists()) return file;
        File part = new File(getFilesDir(), "model.part");
        try (InputStream in = getAssets().open("model.task"); OutputStream out = new FileOutputStream(part)) {
            byte[] buffer = new byte[1 << 20];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        }
        if (!part.renameTo(file)) throw new IOException("Could not save the offline brain");
        return file;
    }

    @JavascriptInterface public void ask(final String prompt) {
        worker.execute(() -> {
            String answer = "", error = "";
            try {
                if (brain == null) {
                    brain = LlmInference.createFromOptions(this, LlmInference.LlmInferenceOptions.builder()
                            .setModelPath(model().getAbsolutePath()).setMaxTokens(1280).build());
                }
                answer = brain.generateResponse(prompt);
            } catch (Throwable e) {
                error = "Offline brain failed: " + e.getMessage();
            }
            final String js = "window.yhDone(" + JSONObject.quote(answer) + "," + JSONObject.quote(error) + ")";
            runOnUiThread(() -> web.evaluateJavascript(js, null));
        });
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
