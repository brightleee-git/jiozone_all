package zone.jio.merchant;

import android.app.AlertDialog;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String VERSION_CHECK_URL = "https://jio.zone/api/app-version?app=merchant&platform=android";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        createNotificationChannel();

        WebView webView = getBridge().getWebView();
        // Avoid white flash while the page loads over the network
        webView.setBackgroundColor(Color.parseColor("#0f172a"));
        setupWebViewClient(webView);
        checkForUpdate();
    }

    private void setupWebViewClient(WebView webView) {
        webView.setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    view.loadUrl("file:///android_asset/fallback/error.html?type=offline");
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                super.onReceivedHttpError(view, request, errorResponse);
                if (request.isForMainFrame() && errorResponse.getStatusCode() >= 500) {
                    view.loadUrl("file:///android_asset/fallback/error.html?type=server");
                }
            }
        });
    }

    private void checkForUpdate() {
        new Thread(() -> {
            try {
                URL url = new URL(VERSION_CHECK_URL);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);

                BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) sb.append(line);
                reader.close();

                JSONObject json = new JSONObject(sb.toString());
                int minVersionCode = json.getInt("minVersionCode");
                String storeUrl = json.isNull("storeUrl") ? null : json.getString("storeUrl");

                PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                long currentVersionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                        ? pInfo.getLongVersionCode()
                        : pInfo.versionCode;

                if (minVersionCode > 0 && currentVersionCode < minVersionCode) {
                    String finalStoreUrl = storeUrl != null ? storeUrl
                            : "https://play.google.com/store/apps/details?id=" + getPackageName();
                    new Handler(Looper.getMainLooper()).post(() -> showUpdateDialog(finalStoreUrl));
                }
            } catch (Exception ignored) {
                // No internet or server unreachable - the WebView error page handles that case.
            }
        }).start();
    }

    private void showUpdateDialog(String storeUrl) {
        new AlertDialog.Builder(this)
                .setTitle("Update Required")
                .setMessage("A new version of this app is available. Please update to continue.")
                .setCancelable(false)
                .setPositiveButton("Update", (dialog, which) -> {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(storeUrl)));
                })
                .show();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .build();
        NotificationChannel ch = new NotificationChannel(
                "merchant_notifications", "Notifications", NotificationManager.IMPORTANCE_HIGH);
        ch.setSound(Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.merchant), attrs);
        nm.createNotificationChannel(ch);
    }

    @Override
    public void onStop() {
        super.onStop();
        // Android WebView does not flush cookies to disk automatically.
        // Without this, session cookies are lost when the OS kills the app.
        // CookieManager.flush() forces a disk write whenever the app goes to background.
        CookieManager.getInstance().flush();
    }
}
