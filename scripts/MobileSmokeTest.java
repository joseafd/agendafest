package com.agendafest.app.piloto;

import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import java.io.InputStream;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import static org.junit.Assert.*;

public class MobileSmokeTest {
    private String evaluate(ActivityScenario<MainActivity> app, String js) throws Exception {
        LinkedBlockingQueue<String> results = new LinkedBlockingQueue<>();
        app.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(js, results::offer));
        return results.poll(5, TimeUnit.SECONDS);
    }

    @Test public void offlineAccountAndKeystore() throws Exception {
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class);
             InputStream input = InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("mobile-smoke.js")) {
            for (int i=0;i<180;i++) {
                if ("true".equals(evaluate(app,"!!document.querySelector('#root button')"))) break;
                Thread.sleep(500);
            }
            app.onActivity(activity -> assertNull("Android still has a network",
                activity.getSystemService(android.net.ConnectivityManager.class).getActiveNetwork()));
            assertEquals("origin","\"https://localhost\"",evaluate(app,"location.origin"));
            assertEquals("offline","false",evaluate(app,"navigator.onLine"));
            assertEquals("application","true",evaluate(app,"!!document.querySelector('#root button')"));
            evaluate(app,new String(input.readAllBytes(),java.nio.charset.StandardCharsets.UTF_8));
            for (int i=0;i<180;i++) {
                String result=evaluate(app,"window.afSmoke || null");
                if (result!=null && !result.equals("null")) {
                    String expected=InstrumentationRegistry.getArguments().getString("expected");
                    assertEquals("\""+expected+"\"",result);
                    return;
                }
                Thread.sleep(500);
            }
            fail("Account and vault smoke test timed out");
        }
    }
}
