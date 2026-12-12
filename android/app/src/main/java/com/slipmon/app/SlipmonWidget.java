package com.slipmon.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import java.io.File;

/** Home-screen widget: your partner monster, today's spending and a short line. Tap to open the app. */
public class SlipmonWidget extends AppWidgetProvider {
    static final String PREFS = "slipmon_widget";
    static final String IMG = "widget_mon.png";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SlipmonWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static RemoteViews build(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_slipmon);
        v.setTextViewText(R.id.w_name, p.getString("name", "Slipmon"));
        v.setTextViewText(R.id.w_spent, p.getString("spent", "เปิดแอปเพื่อเริ่มจด"));
        v.setTextViewText(R.id.w_sub, p.getString("sub", "สแกนสลิปเลี้ยงน้อง"));
        v.setTextViewText(R.id.w_mood, p.getString("mood", ""));
        File f = new File(ctx.getFilesDir(), IMG);
        Bitmap bmp = f.exists() ? BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
        if (bmp != null) v.setImageViewBitmap(R.id.w_mon, bmp);
        else v.setImageViewResource(R.id.w_mon, R.mipmap.ic_launcher_foreground);
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.w_root, pi);
        return v;
    }
}
