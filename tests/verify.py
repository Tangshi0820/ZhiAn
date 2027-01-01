from view import *
import json,sys,zipfile
from tempfile import TemporaryDirectory
with sync_playwright() as w, TemporaryDirectory() as tmp:
 b,p=launch(w,390,844)
 if len(sys.argv)>1:
  payload=zipfile.ZipFile(sys.argv[1]).read('assets/offline.html')
  p.route('https://example.test/bundled',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=payload))
  p.goto('https://example.test/bundled')
 p.wait_for_selector('h1')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.set_default_timeout(3000)
 def get(q):return p.evaluate(q)
 def find(a,v,scope=''):return p.locator(scope+' [data-a="'+a+'"]'+('' if v==None else '[data-v="'+v+'"]')+':visible').first
 def click(a,v=None):find(a,v,'#page' if get("el('layer').hidden") and a!='go' else '#sheet' if not get("el('layer').hidden") else '').click()
 def go(k):
  while get('$("nav").hidden'):click("back")
  if k=="me":
   go("home");click("go","me");return
  p.locator('nav [data-v="'+k+'"]').click()
 def holdFolder(path):
  item=find('folder',path,'#page')
  item.hover();p.mouse.down();p.wait_for_timeout(700);p.mouse.up()
  p.wait_for_selector('#editor')
 def fill(k,v):p.locator('[name="'+k+'"]').fill(v)
 def submit():p.locator('button[type=submit]').click()
 def shot(n):p.screenshot(path='build/screens/'+n+'.png')
 def check():
  assert not errors,errors
  assert get('valid(S)')
  assert get('document.body.scrollWidth<=innerWidth')
 def reload():p.wait_for_timeout(120);p.reload();p.wait_for_selector('h1')
 try:
  check();shot('fresh')
  click('examEdit');fill('title','省考笔试');fill('date',get('day(135)'));submit()
  click('starter');submit();assert get('S.tasks.length===7')
  shot('plans')
  click('task');fill('title','资料分析 · 计算基期量')
  p.click('[name=repeat]+button');p.click('[data-v=每天]');submit()
  assert get('S.tasks.length===14')
  click('toggle');click('focus');click('pause');click('finish');fill('min','28');submit()
  go('home');assert get("S.logs[0].min===28")
  click('taskDetail');click('fromTask')
  if not get("el('editor').elements.path.value"):p.click("#editor .pathButton");p.click("#choices [data-v=收集箱]")
  fill('title','课堂笔记');fill('body','增长率与增长量')
  p.locator('#body').select_text();click('format','2')
  p.locator('#photo').set_input_files(['android/res/drawable-xxxhdpi/icon.png']*2)
  p.locator('#pics img').nth(1).wait_for()
  click('deletePic','0');click('preview');assert p.locator('#preview img').count()==1
  click('preview');fill('remark','备注测试');shot('editv2');submit()
  reload();assert get('S.notes[0].images.length===1 && !S.notes[0].task')
  shot('myday');check();print('PASS exam onboarding repeat task timer image persistence',flush=True)
  go('library');shot('lib');p.fill('#search','备注测试');click('card');click('star');click('pin');click('editNote');fill('title','增长量和增长率');submit()
  go('library');holdFolder('行测');fill('title','行测新版');submit()
  click('folder','行测新版');click('folderNew');fill('title','资料速算');submit()
  click('note');fill('title','估算');fill('body','练习');submit()
  click('folder','行测新版');holdFolder('行测新版/资料速算');fill('title','速算');submit();assert get('S.notes[0].path.endsWith("/速算")')
  holdFolder('行测新版/速算');click('folderDelete');p.click('#decision [data-a=accept]');assert get('S.notes[0].path==="收集箱"')
  go('library');p.fill('#search','备注测试');assert p.locator('#results [data-a=card]').count()==1
  click('filter');assert p.locator('#results [data-a=card]').count()==1
  go('learn');assert p.locator('#journal').count()==1 and '复习' not in p.locator('#page').inner_text()
  go('plan');assert p.locator('.planGrid button').count()>=28
  click('calendarMode');assert p.locator('.week button').count()==7
  go('memory');click('newCard');fill('title','提问');fill('body','隐藏回答');submit()
  assert '隐藏回答' not in p.locator('#page').inner_text()
  click('answer');assert '隐藏回答' in p.locator('#page').inner_text()
  card=p.locator('.flash article').first
  card.hover();p.mouse.down();p.wait_for_timeout(650);p.mouse.up()
  assert get("el('decision').open && !S.cards[0].missed")
  p.click('#decision [data-a=accept]')
  click('missedOnly','missed');assert get('S.cards[0].missed')
  check();print('PASS note tree, search, journal, calendar, recall',flush=True)
  go('me');click('go','exam');click('event');fill('title','报名');submit()
  click('eventDone');click('job');fill('title','岗位 test');submit()
  assert get('S.notes[0].kind==="岗位"')
  go('me');click('go','stats');click('span','近 30 天');go('me');click('profile')
  p.click('[name=theme]+button');p.click('#choices [data-v=深色]');submit();go('home');shot('night')
  go('me');click('go','backup')
  with p.expect_download() as out:click('export')
  target=tmp+'/backup.json';out.value.save_as(target);s=json.load(open(target))
  assert len(s['notes'])==3
  get('S.notes=[];save();render()')
  p.locator('#backup').set_input_files(target)
  p.locator('#sheet [data-a="restore"]').click()
  p.wait_for_function("page==='home' && S.notes.length===3")
  reload()
  assert get('S.notes.length===3 && S.notes[2].images.length===1 && S.cards[0].missed')
  go('me');click('go','backup')
  with p.expect_download() as out:click('markdown')
  assert '增长量和增长率' in out.value.path().read_text()
  print('PASS exam events positions stats dark mode restore markdown',flush=True)
  check()
  for width in (320,360,390,430,600,720):
   p.set_viewport_size({'width':width,'height':820})
   for key in ['home','plan','library','learn','memory','me','exam','backup','stats']:
    get('go("'+key+'")');check()
  print('PASS responsive layout',flush=True)
 except:
  print(errors,get('page'),get('el("toast").innerText'),get('el("sheet").innerText')[:350]);shot('failv2');raise
 finally:b.close()
