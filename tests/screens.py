"""Capture the packaged UI at mobile viewport size, using temporary example data."""
from view import *
from zipfile import ZipFile
import sys
with ZipFile(sys.argv[1]) as apk:
 payload=apk.read('assets/offline.html')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1278,'height':988},device_scale_factor=1.6)
 html="""<!doctype html><html lang="zh"><meta charset="utf-8"><style>
 body{font-family:system-ui,sans-serif;color:#173d34;background:#e9f0e9;margin:0;padding:34px}
 header{display:flex;align-items:center;justify-content:space-between;margin:0 2px 24px}h1{font-size:24px;margin:0;letter-spacing:1px}small{font-size:14px;color:#48695f}
 main{display:flex;gap:20px}iframe{width:390px;height:846px;border:0;border-radius:26px;box-shadow:0 10px 27px #28423713}
 </style><header><h1>知岸　/　月历、子要点与巩固练习</h1><small>安卓 0.9.0　·　界面示例，日期与记录均为演示数据</small></header><main>"""+'<iframe src="ui"></iframe>'*3+'</main></html>'
 p.route('https://example.test/**',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=payload if r.request.url.endswith('ui') else html))
 p.goto('https://example.test/')
 for i,f in enumerate(p.frames[1:]):
  f.wait_for_selector('h1')
  f.evaluate("""() => {
   S=blank()
   S.exams=[{title:'省考笔试',date:day(86),stage:'基础学习',id:'ex'}]
   S.tasks=['资料分析 · 增长率专项','申论归纳概括练习','整理判断推理错题'].map((title,i)=>({title,done:i===2,min:[25,25,15][i],date:day(),path:['行测/资料分析','申论/归纳概括','错题总结'][i],id:'task'+i}))
   S.notes=['增长率与增长量的区别','申论概括题的三个步骤','判断推理 · 如何削弱论点','窗口服务的改进措施','公共基础知识 · 易错概念','面试复盘','本周学习小结','如何找准基期量','错题 · 同比和环比'].map((title,i)=>({title,body:'## 先确定比较对象\\n增长量是两期数值的差，增长率是相对变化的幅度。\\n\\n==增长率 = 增长量 ÷ 基期量==\\n\\n## 换一个例子\\n今年办件 1,200 件，同比增长 20%。去年的办件量是多少？\\n\\n先设去年为 x。因为 1.2x = 1,200，去年为 **1,000 件**，增长量为 **200 件**。\\n\\n## 常见错误\\n直接用今年的办件量乘 80%，把今年当成了基期。',kind:'知识卡',path:['行测/资料分析','申论','行测','时政积累','事业单位','面试','个人心得','行测','错题总结'][i],tags:'公式 易错点',star:i===0,images:[],date:day(-i),due:day(i-2),level:0,id:'n'+i}))
   S.exams.push({title:'事业单位',id:'b',date:day(56),stage:'基础学习'})
   S.notes[0].date=day(-2);S.notes[0].prompt='已知现期量和增长率，怎么求基期量？'
   S.notes[0].body='## 正确方法\\n==基期量 = 现期量 ÷（1 + 增长率）==\\n\\n今年办件 1,200 件，同比增长 20%。先设去年为 x，由 1.2x = 1,200 得到去年为 **1,000 件**。'
   S.practices=[{id:'a',ref:'n0',exam:'ex',title:'资料分析 · 基期量',date:day(),mode:'同类新题',total:10,right:9,guess:1,slow:2,min:12,action:'先把下降百分比写成负数'},{id:'b',ref:'n0',exam:'b',title:'资料分析 · 基期量',date:day(-2),mode:'原题重做',total:5,right:5,guess:0,slow:1,min:6}]
   S.logs=[{id:'t0',min:25,title:'申论 · 应用文写作',date:day(),sourceType:'timer',path:'申论/应用文写作'},{id:'t1',min:20,title:'判断推理 · 错题回顾',date:day(),sourceType:'manual',path:'行测/判断推理'}]
   for(let j=1;j<=6;j++)S.logs.push({id:'lt'+j,title:'专项练习',min:[0,60,32,76,55,44,85][j],date:day(-j),path:'行测',sourceType:'timer'})
   S.cards=['同比和环比分别比较哪个时期？','如何计算增长率？','已知现期量和增长率，怎么求基期量？'].map((title,i)=>({title,id:'c'+i,images:[],split:0,body:S.notes[0].body,path:'行测/资料分析',missed:i===1,mastered:i===0}))
   render()
   }""")
  if i==0:f.evaluate("for(let i of [-4,3,5,7,8])S.tasks.push({...S.tasks[0],id:uid(),date:day(i),done:i<0});go('plan')")
  if i==1:f.evaluate("""S.folders.push('行测/资料分析/增长率',...['基期量','同比增长','环比增长'].map(t=>'行测/资料分析/增长率/'+t));act.folder('行测/资料分析/增长率');folderForm('行测/资料分析/增长率/同比增长')""")
  if i==2:f.evaluate("""S.cards.forEach((c,i)=>{c.mastered=false;c.missed=true;assess(c,false,day(-4));assess(c,i!==1,day(-3));if(i===0)assess(c,true,day(-1))});go('memory');act.missedOnly('missed')""")
 p.wait_for_timeout(450)
 p.screenshot(path=sys.argv[2])
 b.close()
