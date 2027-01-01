package cn.zhian.study;
import android.app.*;
import android.content.*;
import org.json.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.Iterator;

public final class Reminder extends BroadcastReceiver {
    static final String ALERT="cn.zhian.study.DAILY", CHANNEL="daily";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("local_agenda",0);}
    static JSONObject state(Context c){
        try{return new JSONObject(prefs(c).getString("summary","{}"));}catch(Exception e){return new JSONObject();}
    }
    static String title(JSONObject o){
        String name=o.optString("title");
        if(name.isEmpty())return "知岸 · 我的备考";
        try{
            long days=ChronoUnit.DAYS.between(LocalDate.now(),LocalDate.parse(o.optString("date")));
            return (days>0?"剩 "+days+" 天":days==0?"考试日":"已结束")+"  ·  "+name;
        }catch(Exception e){return name;}
    }
    static int count(JSONObject o,String key,int through){
        JSONObject d=o.optJSONObject(key);int n=0;
        if(d!=null){
            String cutoff=LocalDate.now().plusDays(through).toString();
            Iterator<String> keys=d.keys();
            while(keys.hasNext()){String k=keys.next();if(k.compareTo(cutoff)<=0)n+=d.optInt(k);}
        }
        return n;
    }
    static String tasks(JSONObject o){
        int e=count(o,"events",1);
        return "待办 "+count(o,"tasks",0)+"  ·  复习 "+count(o,"reviews",0)+(e>0?"  ·  报考节点 "+e:"");
    }
    static PendingIntent launch(Context c){
        return PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void set(Context c,String raw){
        if(raw.equals(prefs(c).getString("summary","")))return;
        prefs(c).edit().putString("summary",raw).apply();
        schedule(c);StudyWidget.refresh(c);
    }
    static void schedule(Context c){
        AlarmManager a=c.getSystemService(AlarmManager.class);
        PendingIntent pi=PendingIntent.getBroadcast(c,27,new Intent(c,Reminder.class).setAction(ALERT),PendingIntent.FLAG_IMMUTABLE);
        String time=state(c).optString("time");
        if(time.isEmpty()){a.cancel(pi);return;}
        try{
            ZonedDateTime now=ZonedDateTime.now(),at=now.with(LocalTime.parse(time));
            if(!at.isAfter(now))at=at.plusDays(1);
            a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at.toInstant().toEpochMilli(),pi);
        }catch(RuntimeException ignored){}
    }
    @Override public void onReceive(Context c,Intent intent){
        schedule(c);StudyWidget.refresh(c);
        if(!ALERT.equals(intent.getAction()))return;
        JSONObject data=state(c);
        if(data.optString("time").isEmpty())return;
        NotificationManager m=c.getSystemService(NotificationManager.class);
        if(!m.areNotificationsEnabled())return;
        m.createNotificationChannel(new NotificationChannel(CHANNEL,"每日学习提醒",NotificationManager.IMPORTANCE_DEFAULT));
        m.notify(27,new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.ship)
          .setContentTitle(title(data)).setContentText(tasks(data)).setContentIntent(launch(c))
          .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build());
    }
}
