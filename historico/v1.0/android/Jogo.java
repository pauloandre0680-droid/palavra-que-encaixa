package br.clube.encaixe;
import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.View;
import android.webkit.WebView;
import android.webkit.WebSettings;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
public final class Jogo extends Activity {
  private WebView jogo;
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    int papel=Color.rgb(251,248,235);
    getWindow().setStatusBarColor(papel); getWindow().setNavigationBarColor(papel);
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    jogo=new WebView(this); jogo.setBackgroundColor(papel);
    WebSettings s=jogo.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
    setContentView(jogo);
    try(InputStream in=getAssets().open("jogo.html");ByteArrayOutputStream buf=new ByteArrayOutputStream()){
      byte[] bytes=new byte[8192];int n;while((n=in.read(bytes))!=-1)buf.write(bytes,0,n);
      // A stable origin allows private WebView localStorage; the entire game is inline.
      jogo.loadDataWithBaseURL("https://appassets.androidplatform.net/",new String(buf.toByteArray(),StandardCharsets.UTF_8),"text/html","UTF-8",null);
    }catch(IOException ex){throw new IllegalStateException("Jogo ausente no pacote.",ex);}
  }
  @Override public void onBackPressed(){jogo.evaluateJavascript("Boolean(window.backInGame && window.backInGame())",value->{if(!"true".equals(value))finish();});}
  @Override protected void onDestroy(){if(jogo!=null)jogo.destroy();super.onDestroy();}
}
