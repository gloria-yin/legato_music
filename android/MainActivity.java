package io.github.gloriayin.legato;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    static final String HOME = "https://gloria-yin.github.io/legato_music/";
    static final int PICK = 11, SAVE = 12;
    WebView web;
    ValueCallback<Uri[]> picker;
    JsPromptResult saving;
    final ExecutorService io = Executors.newSingleThreadExecutor();
    OutputStream stream;
    boolean failed;
    AlertDialog errorDialog;

    static boolean trusted(String url) {
        return url != null && (url.equals(HOME) || url.startsWith(HOME+"#") ||
                url.startsWith(HOME+"?") || url.equals(HOME+"index.html"));
    }
    void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }
    void message(String text) { Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); }

    // Only apply a staged web update while the opening screen is idle.
    static final String INIT =
        "(()=>{if(window.__legatoNative)return;window.__legatoNative=true;" +
        "let busy=false;for(const e of ['pointerdown','keydown'])addEventListener(e,()=>busy=true,{capture:true,once:true});"+
        "const idle=()=>!busy&&!document.hidden&&!document.querySelector('.reader,dialog[open],#stage');"+
        "if(navigator.serviceWorker){const sw=navigator.serviceWorker;let applying=false;"+
        "sw.addEventListener('controllerchange',()=>{if(applying&&idle())location.reload()});"+
        "sw.getRegistration().then(r=>{if(!r||!r.active)return;"+
        "const apply=()=>{if(r.waiting&&idle()&&!applying){applying=true;r.waiting.postMessage({type:'APPLY'})}};"+
        "const watch=()=>r.installing?.addEventListener('statechange',()=>setTimeout(apply,0));"+
        "r.addEventListener('updatefound',watch);watch();if(r.waiting)apply();else r.update().catch(()=>{});}).catch(()=>{})}"+
        "let writing=false;const click=HTMLAnchorElement.prototype.click;"+
        "HTMLAnchorElement.prototype.click=function(){if(!this.download||!this.href.startsWith('blob:'+location.origin+'/'))return click.call(this);"+
        "if(writing)return;writing=true;const name=this.download;"+
        "fetch(this.href).then(r=>r.blob()).then(async b=>{if(prompt('Legato:save',name)!=='yes')return;"+
        "for(let i=0;i<b.size;i+=196608){let data=await new Promise((ok,no)=>{let f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(b.slice(i,i+196608))});"+
        "if(prompt('Legato:data',data)!=='yes')return}prompt('Legato:end','')}).catch(()=>prompt('Legato:error','')).finally(()=>writing=false)}})()";

    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        immersive();
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req) {
                return !trusted(req.getUrl().toString());
            }
            public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                failed=false;
                if(!trusted(url)) { v.stopLoading(); showRetry(); }
            }
            public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e){
                if(req.isForMainFrame()) showRetry();
            }
            public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse response){
                if(req.isForMainFrame() && response.getStatusCode()>=400) showRetry();
            }
            public void onPageFinished(WebView v,String url) {
                if(!failed && trusted(url)) v.evaluateJavascript(INIT,null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(!trusted(v.getUrl()))return false;
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i,PICK); }
                catch(ActivityNotFoundException e){picker=null;cb.onReceiveValue(null);message("找不到文件选择器");}
                return true;
            }
            public boolean onJsPrompt(WebView v,String url,String cmd,String data,JsPromptResult result){
                if(!trusted(url)||!trusted(v.getUrl())||!cmd.startsWith("Legato:"))return false;
                if(cmd.equals("Legato:save") && saving==null && stream==null){
                    saving=result;
                    String mime=data.endsWith(".zip")?"application/zip":data.endsWith(".pdf")?"application/pdf":"application/octet-stream";
                    Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(mime).putExtra(Intent.EXTRA_TITLE,new File(data).getName());
                    try{startActivityForResult(i,SAVE);}
                    catch(ActivityNotFoundException e){saving=null;result.cancel();message("找不到文件保存工具");}
                }else if(stream!=null && cmd.equals("Legato:data") && data.length()<=262144){
                    write(result,null,data,false);
                }else if(stream!=null && cmd.equals("Legato:end")){
                    write(result,null,null,true);
                }else{
                    result.cancel();
                    io.execute(()->closeStream());
                    message("导出失败，请重新导出");
                }
                return true;
            }
        });
        web.loadUrl(HOME);
    }
    void showRetry(){
        failed=true;
        if(isFinishing()||isDestroyed()||(errorDialog!=null&&errorDialog.isShowing()))return;
        errorDialog=new AlertDialog.Builder(this).setTitle("暂时无法打开 Legato")
            .setMessage("请检查网络后重试。首次启动需要联网。")
            .setPositiveButton("重试",(d,w)->web.loadUrl(HOME))
            .setNegativeButton("退出",(d,w)->finish()).setCancelable(false).show();
    }
    void closeStream(){
        if(stream!=null)try{stream.close();}catch(IOException ignored){}finally{stream=null;}
    }
    void write(JsPromptResult cb,Uri uri,String data,boolean end){
        io.execute(()->{
            try{
                if(uri!=null)stream=getContentResolver().openOutputStream(uri,"wt");
                if(stream==null)throw new IOException();
                if(data!=null)stream.write(Base64.decode(data,Base64.NO_WRAP));
                if(end){stream.close();stream=null;}
                runOnUiThread(()->{if(!isDestroyed()){cb.confirm("yes");if(end)message("已保存文件");}});
            }catch(Exception ex){
                closeStream();
                runOnUiThread(()->{if(!isDestroyed()){cb.cancel();message("文件未保存，请检查空间和保存位置");}});
            }
        });
    }
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(code==PICK&&picker!=null){
            Uri[] files=null;
            if(result==RESULT_OK&&data!=null&&data.getClipData()!=null){
                ClipData clip=data.getClipData();files=new Uri[clip.getItemCount()];
                for(int n=0;n<files.length;n++)files[n]=clip.getItemAt(n).getUri();
            }else if(uri!=null)files=new Uri[]{uri};
            if(files!=null)for(Uri u:files)if(u==null||!"content".equals(u.getScheme())){files=null;break;}
            picker.onReceiveValue(files);picker=null;
        }else if(code==SAVE&&saving!=null){
            JsPromptResult cb=saving;saving=null;
            if(uri==null||!"content".equals(uri.getScheme()))cb.cancel();else write(cb,uri,null,false);
        }
    }
    public void onBackPressed(){
        if(failed||!trusted(web.getUrl())){finish();return;}
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){const c=d.querySelector('[data-a=close]');if(c)c.click();else d.close();return true}"+
            "const b=document.querySelector('#stage [data-a=leave],.reader:not([hidden]) [data-a=back]');if(b){b.click();return true}return false})()",
            result->{if(!"true".equals(result))moveTaskToBack(true);});
    }
    protected void onPause(){web.onPause();CookieManager.getInstance().flush();super.onPause();}
    protected void onResume(){super.onResume();web.onResume();immersive();}
    protected void onDestroy(){
        if(picker!=null)picker.onReceiveValue(null);
        if(saving!=null)saving.cancel();
        io.execute(()->closeStream());io.shutdown();
        ((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
    }
}
