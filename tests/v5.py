"""Walk the packaged navigation and 0.4 migration with mobile viewport and touch."""
from view import *
from zipfile import ZipFile
import sys,json
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 p.set_default_timeout(4200)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 apks={k:ZipFile(n).read('assets/offline.html') for k,n in zip(['old','new'],sys.argv[1:])}
 p.route('https://example.test/**',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=apks.get(r.request.url.split('/')[-1],b'')))
 def get(s):return p.evaluate(s)
 def launch(where='new'):
  p.goto('https://example.test/'+where);p.wait_for_selector('h1')

 def press(a,v=None,scope=None):
  root=scope or ('#page' if get("el('layer').hidden") else '#sheet')
  p.locator(root+' [data-a="'+a+'"]'+('' if v is None else '[data-v="'+str(v)+'"]')+':visible').first.click()
  check()
 def back():p.keyboard.press('Escape');check()
 def tab(k):
  press('go',k,'nav')
  assert get('page')==k and p.locator('nav .current').get_attribute('data-v')==k
 def check():
  assert not errors,errors
  assert get("document.body.scrollWidth<=innerWidth && (el('layer').hidden||el('sheet').scrollWidth<=el('sheet').offsetWidth)")
  assert get("[...document.querySelectorAll('[data-a]')].every(x=>typeof act[x.dataset.a]==='function')")
 def submit():p.locator('#editor [type=submit]').click();check()
 def fill(k,v):p.fill('[name="'+k+'"]',str(v))
 def shot(n):p.screenshot(path='build/screens/q5-'+n+'.png')
 try:
  launch('old')
  get("""S.name="小舟";S.skin=baseSkin();S.skin.stops=mkStops(palettes[2].slice(1))
   S.logs=[{id:'old',date:day(),title:'旧记录',path:'行测',min:12}]
   S.tasks=[{id:'a',date:day(),title:'学习资料分析',min:25,path:'行测/资料分析',done:false}]
   S.exams=[{id:'ex',title:'省考',date:day(97),stage:'强化训练'},{id:'ex2',title:'国考',date:day(122),stage:'基础学习'}]
   S.events=[{id:'e',title:'资格审核',exam:'ex',date:day(1)}]
   S.notes=[{id:'n',title:'基期量怎么算',body:'现期量除以增长系数',due:day(),path:'行测',date:day(-1),images:[],level:0}]
   save(S.notes)""")
  p.wait_for_timeout(260);launch()
  get("document.documentElement.style.setProperty('--safeTop','28px')")
  assert get("valid(S)&&displayName(S.skin)==='暮紫'")
  assert [s.strip() for s in p.locator('nav button').all_text_contents()]==['计划','学习','首页','知识库','复盘']
  assert p.locator('.topActions button').count()==1
  assert get("Math.abs($('nav [data-v=home]').getBoundingClientRect().left+$('nav [data-v=home]').offsetWidth/2-innerWidth/2)<1")
  shot('home')
  press('go','me');assert get("page==='me'&&$('nav').hidden")
  for k in ['exam','stats','backup']:
   press('go',k);assert get("page")==k;press("back");assert get("page==='me'")
  press('resources');assert get("page==='library'&&branch==='资源收藏'");back();assert get("page==='me'")
  press('studio');back();assert get("page==='me'");back()
  press('go','exam');back();assert get("page==='home'")
  press('chooseExam');press('go','exam');press('back');assert get("page==='home'")
  tab('plan');press('week',7);tab('home');press('go','plan')
  assert get("page==='plan'&&selected===day()&&planMode==='日程'")
  back();press('go','journal')
  assert get("page==='learn'&&learnTab==='记录'&&logPeriod==='今天'&&logType(S.logs[0])==='旧版'")
  press('go','stats');press('month');get("window.lastMonth=monthShown")
  press('logDay',get("monthShown+'-01'"));press('addLog');back();assert get("!el('layer').hidden&&!el('editor')");back()
  assert get("monthShown===lastMonth");press('back');assert get("page==='learn'&&learnTab==='记录'")
  back();assert get("page==='home'")
  print('PASS avatar, 5 tabs, home shortcuts, return paths, calendar, legacy log and theme',flush=True)
  tab('learn');press('focusLength',45);press('instant');assert get('S.timer.min===45 && !!S.timer.start')
  get('S.timer.start-=125000');press('inlinePause')
  assert get('!S.timer.start && elapsed(S.timer)>=125')
  tab('library');tab('learn');assert get("!S.timer.start && $('.dial [data-clock]').innerText.startsWith('02:')")
  press('inlinePause');p.wait_for_timeout(100);p.reload();p.wait_for_selector('h1')
  tab('learn');assert get("!!S.timer.start && elapsed(S.timer)>=125")
  shot('running');press('finish');fill('min',25);submit()
  assert get("!S.timer&&S.logs[0].sourceType==='timer'&&S.logs[0].targetMin===45&&S.logs.length===2")
  press('focus','a');press('finish');fill('min',20);submit()
  assert get("S.tasks[0].done && S.logs[0].taskId==='a'")
  press('todayLogs');press('log','');fill('title','听课');fill('min',40);submit()
  assert get("S.logs[0].sourceType==='manual' && sum(S.logs,'min')===97")
  shot('logs')
  for k,count in [('计时',2),('补记',1),('旧版',1),('全部来源',4)]:
   p.select_option('#logSource',label=k);assert p.locator('#page .line[data-a=log]').count()==count
  press('logDay');press('log');back();assert get("!el('layer').hidden");back()
  press('log',get('S.logs[0].id'));fill('min',30);submit()
  assert get("S.logs[0].sourceType==='manual' && sum(S.logs,'min')===87")
  tab('home');press('go','review')
  assert get("page==='learn'&&learnTab==='复习'")
  press('begin');press('reveal');press('grade',1)
  assert get("S.notes[0].due===day(1)")
  press('go','library');assert get("!branch&&!query&&filter==='全部'");back();assert get("page==='learn'&&learnTab==='复习'")
  print('PASS task and free timers, pause/resume, reload, manual logs, filters, review and nested back',flush=True)
  tab('recap');press('moveWeek',-1);assert get('weekOffset===-1');press('moveWeek',1)
  press('gapTask');assert get("el('editor').elements.date.value===day(1)");submit()
  assert get("S.tasks[0].ref==='n'&&S.tasks[0].min===15")
  assert p.locator('[data-a=gapTask]').count()==0
  press('weekNote');assert '基期量怎么算' in p.input_value('#body');submit()
  press('weekNote');assert get("!el('editor')&&!!$('#sheet h3')")
  back();press('practiceReport');press('practiceExam','ex2');press('practiceNew')
  assert get("el('editor').elements.exam.value==='ex2'")
  fill('title','增长量');fill('total',8);fill('right',6);p.select_option('[name=ref]','n');submit()
  assert get("$('#sheet .active').dataset.v==='ex2'")
  press('practiceEdit');back();assert get("$('#sheet .active').dataset.v==='ex2'");back()
  assert get("weeklyGaps(weekNumbers(day())).length===1 && weeklyGaps(weekNumbers(day()))[0].reason.includes('2 题')")
  press('moveWeek',-1);press('practiceReport')
  assert '增长量' not in p.inner_text('#sheet')
  press('practiceNew');assert get("el('editor').elements.date.value===day(-1,monday(day()))")
  back();back();press('record');assert '还没有复习记录' in p.inner_text('#sheet');back();press('moveWeek',1)
  press('go','stats');press('allLogs');assert get("page==='learn'&&learnTab==='记录'&&logPeriod==='全部日期'")
  back();assert get("page==='stats'");back();assert get("page==='recap'")
  press('summary');press('taskDetail');back();assert '每周复盘' in p.inner_text('#sheet');back()
  get('S.theme="深色";render()');shot('recap')
  for width in [320,360,412,680]:
   p.set_viewport_size({'width':width,'height':728})
   for view in ['专注','复习','记录']:
    get("go('learn');act.learnTab('"+view+"')");check()
   get("go('recap')");check()
  assert get("valid(JSON.parse([...parts('json')].join('')))")
  print('PASS actionable recap, week note reuse, practice filters, dedup, statistics and layout',flush=True)
 except:
  print(errors,get("page"),get("el('sheet').innerText")[:300]);shot('failed');raise
 finally:b.close()
