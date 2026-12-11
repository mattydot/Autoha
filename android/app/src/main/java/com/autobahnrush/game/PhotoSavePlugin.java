package com.autobahnrush.game;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Photo mode: saves a JPEG or PNG (sent as a base64 data URL) to the phone's pictures.
 * Android 10 and later: the shared Pictures/AutobahnRush folder (no permission needed).
 * Older Android: the app's own pictures folder.
 */
@CapacitorPlugin(name = "PhotoSave")
public class PhotoSavePlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("data"), name = call.getString("name", "autobahn-rush.jpg");
        if (data == null) { call.reject("no data"); return; }
        int comma = data.indexOf(',');
        byte[] img = Base64.decode(comma >= 0 ? data.substring(comma + 1) : data, Base64.DEFAULT);
        try {
            JSObject r = new JSObject();
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver res = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, name.endsWith(".png") ? "image/png" : "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AutobahnRush");
                Uri uri = res.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) { call.reject("could not create the file"); return; }
                try (OutputStream o = res.openOutputStream(uri)) { o.write(img); }
                r.put("where", "Pictures/AutobahnRush");
            } else {
                File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                if (dir == null) { call.reject("no storage"); return; }
                File f = new File(dir, name);
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(img); }
                r.put("where", f.getAbsolutePath());
            }
            call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
}
