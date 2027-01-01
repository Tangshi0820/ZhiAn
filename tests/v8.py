"""Library preview, custom decisions, picker search and memory marks."""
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
    get("""S=blank();
    S.folders.push('行测/资料分析/增长率');
    S.notes=Array.from({length:9},(_,i)=>({id:'n'+i,title:'笔记'+i,body:'正文',date:day(),createdAt:i+1,level:0,images:[],path:i===8?'申论/归纳概括':'行测/资料分析/增长率'}));
    S.cards=[{id:'c1',path:S.notes[0].path,title:'问题',body:'答案正文',split:0,images:[],date:day()}];
    save([...S.notes,...S.cards]);go('library')""")
    for path,count in [('',9),('行测',8),('行测/资料分析',8),('行测/资料分析/增长率',8)]:
        if path:
            p.click('.folder[data-v="'+path+'"]')
            assert p.locator('.ancestry').count()==1
        rows=p.locator('#noteSection [data-a=card]')
        assert rows.count()==5 and rows.first.get_attribute("data-v")=='n'+str(count-1)
        click('expandNotes')
        assert rows.count()==count
        click('expandNotes')
    get("card('n0');act.editNote('n0')")
    p.fill('[name=title]','编辑旧笔记')
    click("dismiss")
    assert get("decision.open")
    p.keyboard.press("Escape")
    assert p.input_value('[name=title]')=='编辑旧笔记'
    p.click('#editor [type=submit]')
    assert get("S.notes[0].createdAt===1")
    assert p.locator('#noteSection [data-a=card]').first.get_attribute("data-v")=='n7'
    get("go('memory')")
    click('choosePath')
    p.fill('#pathSearch','增长率')
    assert p.locator('.pathRow').count()==1
    p.click('.pathRow .choice')
    assert get("memPath==='行测/资料分析/增长率'")
    def hold():
        p.locator(".flash article").first.hover()
        p.mouse.down();p.wait_for_timeout(650);p.mouse.up()
        assert get("decision.open")
    hold();click("decline")
    assert not get("S.cards[0].missed")
    hold();click("accept")
    assert p.locator('.markPending').count()==1
    click("markCard");click("accept")
    assert p.locator('.markDone').count()==1
    get("go('learn');act.instant()")
    assert not p.locator('[data-a=discard]').count()
    click('finish')
    p.fill('[name=min]','38')
    click('discard');get('goBack()')
    assert p.input_value('[name=min]')=='38'
    p.click('#editor [type=submit]')
    assert get('!S.timer && S.logs[0].min===38 && valid(S)')
    assert not errors,errors
    print("PASS all directory previews, creation order, picker search, decisions and marks")
    b.close()
