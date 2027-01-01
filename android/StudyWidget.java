package cn.zhian.study;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.JSONObject;
public final class StudyWidget extends AppWidgetProvider {
    public static void refresh(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        if(m==null)return;
        JSONObject state=Reminder.state(c);
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget);
        v.setTextViewText(R.id.exam,Reminder.title(state));
        v.setTextViewText(R.id.todo,Reminder.tasks(state));
        v.setOnClickPendingIntent(R.id.root,Reminder.launch(c));
        m.updateAppWidget(new ComponentName(c,StudyWidget.class),v);
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){refresh(c);}
}
