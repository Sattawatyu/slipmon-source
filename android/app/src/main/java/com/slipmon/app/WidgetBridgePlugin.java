package com.slipmon.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/** Receives what the home-screen widget should show from the web app and refreshes the widget. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor e = ctx.getSharedPreferences(SlipmonWidget.PREFS, Context.MODE_PRIVATE).edit();
        e.putString("name", call.getString("name", "Slipmon"));
        e.putString("spent", call.getString("spent", ""));
        e.putString("sub", call.getString("sub", ""));
        e.putString("mood", call.getString("mood", ""));
        e.apply();
        String img = call.getString("image");
        if (img != null && img.startsWith("data:image")) {
            try {
                byte[] bytes = Base64.decode(img.substring(img.indexOf(',') + 1), Base64.DEFAULT);
                try (FileOutputStream out = new FileOutputStream(new File(ctx.getFilesDir(), SlipmonWidget.IMG))) { out.write(bytes); }
            } catch (Exception ignored) { }
        }
        SlipmonWidget.refreshAll(ctx);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }
}
