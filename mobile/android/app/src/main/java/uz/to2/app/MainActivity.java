package uz.to2.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.PermissionRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

/**
 * To2 Android shell (Capacitor 8, targetSdk 36) around the production site.
 * - "Savol berish" (mic): the page's getUserMedia() asks the WebView for the microphone; we ask Android
 *   for RECORD_AUDIO at runtime on that first request, then grant the WebView's request.
 * - Tutor voice plays without a tap (media playback doesn't require a user gesture).
 * - Back button = in-app history back; it only leaves the app from the home screen.
 * - Blue status bar (#2563eb) with white icons; white behind the gesture/navigation bar with dark icons; portrait only
 *   (AndroidManifest; Android 16 ignores the lock on tablets/foldables).
 *   Android 15+ draws every app edge-to-edge and ignores setStatusBarColor, so Capacitor 8's SystemBars plugin pads the
 *   window by the system bars (the site has no viewport-fit=cover) and we paint those padding strips ourselves.
 */
public class MainActivity extends BridgeActivity {
    private static final int REQ_MIC = 4711;
    private static final int BLUE = Color.parseColor("#2563eb");
    private PermissionRequest pendingMic;

    /** Window background: blue in the top padding (status bar), white elsewhere (gesture bar, behind the page). */
    private static final class BarsBackground extends Drawable {
        private final View decor;
        private final Paint paint = new Paint();

        BarsBackground(View decor) {
            this.decor = decor;
        }

        @Override
        public void draw(Canvas c) {
            int top = decor.getPaddingTop();
            paint.setColor(Color.WHITE);
            c.drawRect(getBounds(), paint);
            if (top > 0) {
                paint.setColor(BLUE);
                c.drawRect(0, 0, getBounds().width(), top, paint);
            }
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter cf) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }

    /**
     * SystemBars (Capacitor core) sets the decor background + bar icon style when the bridge loads and on every
     * configuration change (e.g. dark mode). Run after it: our two-colour background, white status-bar icons
     * (blue strip), dark navigation-bar icons (white strip).
     */
    private void paintSystemBars() {
        View decor = getWindow().getDecorView();
        decor.post(() -> {
            decor.setBackground(new BarsBackground(decor));
            androidx.core.view.WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), decor);
            bars.setAppearanceLightStatusBars(false);
            bars.setAppearanceLightNavigationBars(true);
        });
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        paintSystemBars();
    }

    /** Below this Android System WebView major version the site's CSS / 3D may not work well. */
    private static final int MIN_WEBVIEW_MAJOR = 100;

    /** Installed WebView major version (e.g. 83), or -1 if unknown. */
    private int webViewMajor() {
        try {
            if (android.os.Build.VERSION.SDK_INT < 26) return -1;
            android.content.pm.PackageInfo pi = WebView.getCurrentWebViewPackage();
            if (pi == null || pi.versionName == null) return -1;
            return Integer.parseInt(pi.versionName.split("\\.")[0]);
        } catch (Exception e) {
            return -1;
        }
    }

    /** Old WebView: a native screen asking to update it (Play Store), or continue anyway. */
    private void warnOldWebView(int major) {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Iltimos, Android System WebView ni yangilang")
            .setMessage("Buddy to'g'ri ishlashi uchun yangiroq versiya kerak (hozir: " + major + "). Yangilash bepul va bir daqiqa oladi.")
            .setCancelable(false)
            .setPositiveButton("Yangilash", (d, w) -> {
                String id = "com.google.android.webview";
                try {
                    startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("market://details?id=" + id)));
                } catch (Exception e) {
                    startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://play.google.com/store/apps/details?id=" + id)));
                }
            })
            .setNegativeButton("Baribir davom etish", (d, w) -> d.dismiss())
            .show();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < 35) getWindow().setStatusBarColor(BLUE); // ignored on Android 15+ (edge-to-edge)
        paintSystemBars();
        // SystemBars changes the decor padding when insets arrive (rotation, keyboard): repaint the strips then
        getWindow().getDecorView().addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> v.invalidate());
        int wv = webViewMajor();
        if (wv > 0 && wv < MIN_WEBVIEW_MAJOR) warnOldWebView(wv);

        WebView web = getBridge().getWebView();
        // a solid app, not a web page: no Android 12+ stretch / glow when a screen is scrolled past its end
        web.setOverScrollMode(android.view.View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setMediaPlaybackRequiresUserGesture(false);

        web.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                boolean wantsMic = false;
                for (String r : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsMic = true;
                }
                if (!wantsMic) {
                    super.onPermissionRequest(request);
                    return;
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(() -> request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }));
                } else {
                    // first mic press: ask Android, answer the WebView when the user decides
                    pendingMic = request;
                    ActivityCompat.requestPermissions(MainActivity.this, new String[] { Manifest.permission.RECORD_AUDIO, Manifest.permission.MODIFY_AUDIO_SETTINGS }, REQ_MIC);
                }
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge().getWebView();
                String url = w.getUrl() != null ? w.getUrl() : "";
                String path = url.replaceFirst("^https?://[^/]+", "");
                boolean atHome = path.isEmpty() || path.equals("/") || path.startsWith("/home");
                if (!atHome && w.canGoBack()) {
                    w.goBack();
                } else if (!atHome) {
                    w.loadUrl(url.replaceFirst("^(https?://[^/]+).*$", "$1/home"));
                } else {
                    // leave the app. Android 12+ only moves a root activity to the background (it isn't finished),
                    // so turn this callback back on, or back would skip the in-app history after the user returns.
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_MIC || pendingMic == null) return;
        final PermissionRequest req = pendingMic;
        pendingMic = null;
        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        runOnUiThread(() -> {
            if (granted) req.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            else req.deny(); // the page falls back to typing the question
        });
    }
}
