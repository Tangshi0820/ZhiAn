package cn.zhian.study;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Local-only app. The virtual HTTPS origin gives IndexedDB a stable origin. */
public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/";
    private static final int SAVE = 31, OPEN = 32;
    private WebView web;
    private final java.util.Queue<String> shares=new java.util.concurrent.ConcurrentLinkedQueue<>();
    private ValueCallback<Uri[]> selection;
    private boolean pending;
    private volatile Uri saveTo;
    private OutputStream writer;
    private volatile boolean binary;
    private synchronized boolean writeChunk(String text,boolean end){
        try{
            if(saveTo==null)return false;
            if(writer==null){
                OutputStream out=getContentResolver().openOutputStream(saveTo,"wt");
                if(out==null)throw new IOException();
                writer=new BufferedOutputStream(out);
            }
            writer.write(binary?android.util.Base64.decode(text,android.util.Base64.NO_WRAP):text.getBytes(StandardCharsets.UTF_8));
            if(end){
                writer.close();writer=null;saveTo=null;
                say("文件已保存");
            }
            return true;
        }catch(Exception e){
            stopWrite();say("文件未完整写入，请重新导出");return false;
        }
    }
    private synchronized void stopWrite(){
        saveTo=null;
        if(writer!=null){try{writer.close();}catch(Exception ignored){}writer=null;}
    }
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    private int safeTopPx=-1;
    private boolean nightMode(Configuration config){
        return (config.uiMode & Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
    }
    @Override public void onConfigurationChanged(Configuration config){
        super.onConfigurationChanged(config);
        if(web!=null){
            web.requestApplyInsets();
            web.evaluateJavascript("if(typeof setNightMode==='function')setNightMode("+nightMode(config)+")",null);
        }
    }
    private void publishSafeArea(){
        if(safeTopPx<0||isDestroyed())return;
        web.evaluateJavascript("document.documentElement.style.setProperty('--safeTop',("+safeTopPx+"/window.devicePixelRatio)+'px')",null);
    }
    @SuppressWarnings("deprecation")
    private void updateBars(boolean dark){
        Window window=getWindow();
        window.setStatusBarColor(Color.TRANSPARENT);
        if(Build.VERSION.SDK_INT<35)window.setNavigationBarColor(dark?0xff15212b:Color.WHITE);
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController ctl=window.getInsetsController();
            int flags=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(ctl!=null)ctl.setSystemBarsAppearance(dark?0:flags,flags);
        }else{
            int layout=View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
            int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            window.getDecorView().setSystemUiVisibility(layout|(dark?0:light));
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        FrameLayout outer = new FrameLayout(this);
        outer.setBackgroundColor(0xfff6f7f2);
        web = new WebView(this);
        web.setBackgroundColor(0xfff6f7f2);
        outer.addView(web);
        Window window=getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        if(Build.VERSION.SDK_INT>=30)window.setDecorFitsSystemWindows(false);
        if(Build.VERSION.SDK_INT>=29)window.setStatusBarContrastEnforced(false);
        if(Build.VERSION.SDK_INT>=28){
            WindowManager.LayoutParams params=window.getAttributes();
            params.layoutInDisplayCutoutMode=Build.VERSION.SDK_INT>=30?
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS:
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }
        outer.setOnApplyWindowInsetsListener((v,w)->{
            int t,l,r,b;
            if(Build.VERSION.SDK_INT>=30){
                Insets safe=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                l=safe.left;r=safe.right;b=safe.bottom;t=safe.top;
            }else{
                l=w.getSystemWindowInsetLeft();r=w.getSystemWindowInsetRight();
                b=w.getSystemWindowInsetBottom();t=w.getSystemWindowInsetTop();
                if(Build.VERSION.SDK_INT>=28&&w.getDisplayCutout()!=null)
                    t=Math.max(t,w.getDisplayCutout().getSafeInsetTop());
            }
            // The view paints beneath the status bar. Only content receives its top inset.
            v.setPadding(l,0,r,b);
            if(safeTopPx!=t){safeTopPx=t;publishSafeArea();}
            return Build.VERSION.SDK_INT>=30?WindowInsets.CONSUMED:w.consumeSystemWindowInsets();
        });
        setContentView(outer);
        updateBars(nightMode(getResources().getConfiguration()));
        outer.requestApplyInsets();
        WebSettings cfg=web.getSettings();
        cfg.setJavaScriptEnabled(true);
        cfg.setDomStorageEnabled(true);
        cfg.setAllowFileAccess(false);
        cfg.setAllowContentAccess(false);
        cfg.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        cfg.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView view,String url){publishSafeArea();}
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb, FileChooserParams params){
                if(selection!=null)selection.onReceiveValue(null);
                selection=cb;
                boolean image=false;
                for(String type:params.getAcceptTypes())if(type.startsWith("image/"))image=true;
                Intent in=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType(image?"image/*":"*/*");
                in.addCategory(Intent.CATEGORY_OPENABLE);
                in.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,image&&params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(in,OPEN);}catch(ActivityNotFoundException ex){
                    selection=null;cb.onReceiveValue(null);say("无法打开文件选择器");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface public void sync(String summary){runOnUiThread(()->Reminder.set(MainActivity.this,summary));}
            @JavascriptInterface public String takeShare(){return shares.poll();}
            @JavascriptInterface public void permission(){
                runOnUiThread(()->{
                    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},75);
                    }else if(!getSystemService(NotificationManager.class).areNotificationsEnabled())say("请在手机设置中允许通知");
                });
            }
            @JavascriptInterface public boolean isNight(){return nightMode(getResources().getConfiguration());}
            @JavascriptInterface public void keepAwake(boolean enabled){
                runOnUiThread(()->web.setKeepScreenOn(enabled));
            }
            @JavascriptInterface public void theme(boolean dark){
                runOnUiThread(()->{
                    int bg=dark?0xff101b1a:0xfff6f7f2;
                    outer.setBackgroundColor(bg);web.setBackgroundColor(bg);
                    updateBars(dark);
                });
            }
            @JavascriptInterface public void openLink(String address){
                Uri u=Uri.parse(address);
                if(!"https".equals(u.getScheme())&&!"http".equals(u.getScheme()))return;
                runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(Exception e){say("请使用系统浏览器打开链接");}});
            }
            @JavascriptInterface public boolean append(String part,boolean last){
                return writeChunk(part,last);
            }
            @JavascriptInterface public void writeFile(String filename){
                runOnUiThread(()->{
                    if(pending||saveTo!=null)return;
                    pending=true;
                    binary=filename.endsWith(".docx");
                    Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(binary?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":filename.endsWith(".md")?"text/markdown":"application/json");
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.putExtra(Intent.EXTRA_TITLE,filename);
                    try{startActivityForResult(i,SAVE);}catch(ActivityNotFoundException ex){
                        pending=false;say("无法打开文件保存窗口");
                    }
                });
            }
        },"Zhian");
        try(InputStream input=getAssets().open("offline.html");
            ByteArrayOutputStream output=new ByteArrayOutputStream()){
            byte[] block=new byte[8192];
            for(int n;(n=input.read(block))!=-1;) output.write(block,0,n);
            web.loadDataWithBaseURL(HOME,output.toString("UTF-8"),"text/html","UTF-8",null);
        }catch(IOException e){say("无法读取内置页面");}
        if(state==null)handleShare(getIntent());
    }
    @Override protected void onNewIntent(Intent in){
        super.onNewIntent(in);
        handleShare(in);
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==75&&(results.length==0||results[0]!=0))say("未获得通知权限，请在手机设置中开启");
    }
    @SuppressWarnings("deprecation")
    private void handleShare(Intent in){
        if(in==null)return;
        boolean multiple=Intent.ACTION_SEND_MULTIPLE.equals(in.getAction());
        if(!multiple&&!Intent.ACTION_SEND.equals(in.getAction()))return;
        io.execute(()->{
            try{
                CharSequence text=in.getCharSequenceExtra(Intent.EXTRA_TEXT);
                org.json.JSONObject data=new org.json.JSONObject();
                if(text!=null&&text.length()>0)data.put("text",text.subSequence(0,Math.min(100000,text.length())).toString());
                if(in.getType()!=null&&in.getType().startsWith("image/")){
                    java.util.ArrayList<Uri> uris=multiple?in.getParcelableArrayListExtra(Intent.EXTRA_STREAM):new java.util.ArrayList<>();
                    if(!multiple)uris.add((Uri)in.getParcelableExtra(Intent.EXTRA_STREAM));
                    if(uris==null||uris.isEmpty())throw new IOException();
                    if(uris.size()>12){say("一次最多分享 12 张图片，请分批发送");return;}
                    org.json.JSONArray pics=new org.json.JSONArray();
                    for(Uri uri:uris){
                        try{pics.put(readImage(uri));}catch(Exception ex){/* Continue with accessible pictures. */}
                    }
                    if(pics.length()==0)throw new IOException();
                    if(pics.length()!=uris.size())say("有 "+(uris.size()-pics.length())+" 张图片无法读取");
                    data.put("images",pics);
                }
                if(data.length()==0)throw new IOException();
                shares.add(data.toString());
                runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("typeof receive==='function' && receive()",null);});
            }catch(Exception e){say("无法接收此内容，请分享文字或图片");}
        });
    }
    private String readImage(Uri uri) throws IOException {
        if(uri==null||!"content".equals(uri.getScheme()))throw new IOException();
        BitmapFactory.Options cfg=new BitmapFactory.Options();cfg.inJustDecodeBounds=true;
        try(InputStream stream=getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(stream,null,cfg);}
        if(cfg.outWidth<1||cfg.outHeight<1)throw new IOException();
        cfg.inSampleSize=1;
        while(Math.max(cfg.outWidth,cfg.outHeight)/cfg.inSampleSize>2400)cfg.inSampleSize*=2;
        cfg.inJustDecodeBounds=false;
        try(InputStream stream=getContentResolver().openInputStream(uri);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
            Bitmap b=BitmapFactory.decodeStream(stream,null,cfg);
            if(b==null)throw new IOException();
            b.compress(Bitmap.CompressFormat.JPEG,88,bytes);b.recycle();
            return "data:image/jpeg;base64,"+android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
        }
    }
    private void say(String s){runOnUiThread(()->Toast.makeText(this,s,Toast.LENGTH_LONG).show());}
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(req==OPEN&&selection!=null){
            ClipData clip=result==RESULT_OK&&data!=null?data.getClipData():null;
            if(clip!=null){
                java.util.ArrayList<Uri> list=new java.util.ArrayList<>();
                for(int i=0;i<clip.getItemCount()&&i<12;i++){
                    Uri u=clip.getItemAt(i).getUri();
                    if(u!=null&&"content".equals(u.getScheme()))list.add(u);
                }
                selection.onReceiveValue(list.toArray(new Uri[0]));
            }else selection.onReceiveValue(uri==null?null:new Uri[]{uri});
            selection=null;
        }else if(req==SAVE){
            if(!pending){if(uri!=null)say("请重新导出");return;}
            pending=false;
            if(uri!=null){
                saveTo=uri;
                web.evaluateJavascript("typeof writeExport==='function' && writeExport()",r->{
                    if(!"true".equals(r)){stopWrite();say("导出未完成，请重试");}
                });
            }
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("typeof goBack==='function' && goBack()",result->{
            if(!"true".equals(result))moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        if(selection!=null)selection.onReceiveValue(null);
        stopWrite();web.destroy();io.shutdown();super.onDestroy();
    }
}
