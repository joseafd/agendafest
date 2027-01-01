package com.agendafest.app.piloto;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "AgendaFestVault")
public class AgendaFestVault extends Plugin {
    private static final String NAME = "af.pilot.session";
    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(NAME, 0);
    }

    private SecretKey key(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!create || store.containsAlias(NAME)) return (SecretKey) store.getKey(NAME, null);
        KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(NAME,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    @PluginMethod
    public synchronized void write(PluginCall call) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            byte[] data = cipher.doFinal(call.getString("value").getBytes(StandardCharsets.UTF_8));
            if (prefs().edit().putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                    .putString("data", Base64.encodeToString(data, Base64.NO_WRAP)).commit()) call.resolve();
            else call.reject("Session write failed");
        } catch (Exception e) { call.reject("Session write failed"); }
    }

    @PluginMethod
    public synchronized void read(PluginCall call) {
        try {
            JSObject result = new JSObject();
            String data = prefs().getString("data", null);
            if (data != null) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                byte[] iv = Base64.decode(prefs().getString("iv", ""), Base64.NO_WRAP);
                cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, iv));
                result.put("value", new String(cipher.doFinal(Base64.decode(data, Base64.NO_WRAP)), StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception e) { call.reject("Session read failed"); }
    }

    @PluginMethod
    public synchronized void clear(PluginCall call) {
        if (prefs().edit().clear().commit()) call.resolve();
        else call.reject("Session clear failed");
    }
}
