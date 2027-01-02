"""Fourth-level ordering, Word round trips, recall scheduling and monthly grid."""
from view import *
import sys,zipfile

with sync_playwright() as w:
    b,p=launch(w,360,800)
    errors=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    def unexpected(d):
        errors.append(d.message)
        d.dismiss()
    p.on("dialog",unexpected)
    p.set_default_timeout(4000)
    if len(sys.argv)>1:
        html=zipfile.ZipFile(sys.argv[1]).read("assets/offline.html")
        p.route("https://example.test/app",lambda r:r.fulfill(content_type="text/html; charset=utf-8",body=html))
        p.goto("https://example.test/app")
        p.wait_for_selector("h1")
    get=p.evaluate
    def click(action):
        p.locator('[data-a="'+action+'"]:visible').first.click()
    base='行测/资料分析/增长率'
    get("""S=blank();S.folders.push('行测/资料分析/增长率','行测/资料分析/增长率/同比');
    go('library');act.folder('行测/资料分析/增长率')""")
    click("folderNew")
    assert '子要点' in p.inner_text('#sheet')
    p.fill('[name=title]','环比')
    p.click('#editor [type=submit]')
    assert not p.locator('[data-a=folderNew]').count()
    get("act.folder('行测/资料分析/增长率');folderForm('行测/资料分析/增长率/环比')")
    p.get_by_text('上移',exact=True).click()
    assert get('children("行测/资料分析/增长率")[0]')==base+'/同比'
    p.click('#editor [type=submit]')
    assert get('children("行测/资料分析/增长率")[0]')==base+'/环比'
    get("""S.cards=[{id:'c1',title:'问题',body:'答案正文',path:'行测/资料分析/增长率/环比',
    images:[],split:0,date:day(),missed:true}];
    S.notes=[{...S.cards[0],id:'n1',level:0}];save([...S.cards,...S.notes]);go('memory');act.missedOnly('missed')""")
    for qa in [True,False]:
        assert get("""async qa=>{const bytes=await makeWord(qa?S.cards:S.notes,qa,sortedFolders());
        return parseWord(bytes,qa).rows[0].path}""",qa)==base+'/环比'
    click('startRound')
    assert '答案正文' not in p.inner_text('#sheet')
    click('showRecall')
    assert '答案正文' in p.inner_text('#sheet')
    click('gradeRecall')
    click('undoAttempt')
    assert get("historyOf(S.cards[0]).length")==0
    click('gradeRecall')
    click('dismiss')
    click('startRound')
    click('showRecall')
    click('gradeRecall')
    p.click('#sheet [data-a=recallStats]')
    p.click('[data-a=statTab][data-v=weak]')
    click('statHistory')
    assert "没想起 2 次" in p.inner_text('#sheet')
    assert get("""valid(JSON.parse([...parts("json")].join("")))""")
    p.reload()
    p.wait_for_selector('h1')
    assert get("S.cards[0].attempts.length===2 && children('行测/资料分析/增长率')[0].endsWith('环比')")
    assert get("""()=>{const c={missed:true};
    for(const offset of [0,0,1,2]) assess(c,true,day(offset));
    if(c.streak!==2||c.revisit!==day(4))return false;
    assess(c,false,day(3));
    if(c.streak!==0||c.revisit!==day(4))return false;
    for(const offset of [4,5,8])assess(c,true,day(offset));
    return c.mastered&&!c.missed&&c.attempts.length===8}""")
    get("""selected='2024-02-01';S.tasks=[{id:'a',title:'模拟',date:selected,min:5,path:'行测'}];go('plan')""")
    assert p.locator('.planGrid button').count()==29
    assert get("""()=>{const [a,b]=document.querySelectorAll('.planGrid strong');
    return a.getBoundingClientRect().top===b.getBoundingClientRect().top&&document.body.scrollWidth<=innerWidth}""")
    assert not errors,errors
    b.close()
    print("v9 OK")
