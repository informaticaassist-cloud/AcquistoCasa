package it.acquistocasa.app;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="BackupSaver")
public class BackupSaver extends Plugin {
 @PluginMethod
 public void save(PluginCall call) {
  String name=call.getString("name");
  String data=call.getString("data");
  if(name==null || data==null){call.reject("Backup non valido");return;}
  Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
  intent.addCategory(Intent.CATEGORY_OPENABLE);
  intent.setType(Boolean.TRUE.equals(call.getBoolean("binary"))?"application/zip":"application/json");
  intent.putExtra(Intent.EXTRA_TITLE,name);
  try {startActivityForResult(call,intent,"saveResult");}
  catch(Exception e){call.reject("Impossibile aprire il selettore",e);}
 }
 @ActivityCallback
 private void saveResult(PluginCall call, ActivityResult result) {
  if(call==null)return;
  if(result.getResultCode()!=Activity.RESULT_OK){JSObject response=new JSObject();response.put("cancelled",true);call.resolve(response);return;}
  Intent intent=result.getData();
  Uri uri=intent==null?null:intent.getData();
  if(uri==null){call.reject("Destinazione non disponibile");return;}
  try(OutputStream out=getContext().getContentResolver().openOutputStream(uri,"wt")){
   if(out==null)throw new java.io.IOException("File non accessibile");
   out.write(Boolean.TRUE.equals(call.getBoolean("binary"))?android.util.Base64.decode(call.getString("data"),android.util.Base64.DEFAULT):call.getString("data").getBytes(StandardCharsets.UTF_8));
   out.flush();
  }catch(Exception e){call.reject("Salvataggio non riuscito",e);return;}
  JSObject response=new JSObject();response.put("cancelled",false);response.put("uri",uri.toString());call.resolve(response);
 }
}