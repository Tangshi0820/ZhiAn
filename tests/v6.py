"""Load the v0.5 checkout and the v0.6 APK in the same WebView origin."""
from view import *
import subprocess, zipfile, sys

with sync_playwright() as w:
    b,p=launch(w,375,812)
    p.set_default_timeout(4500)
    errors=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    def old(route):
        name=route.request.url.split('/')[-1] or "index.html"
        data=subprocess.check_output(["git","show","129a47c:web/"+name])
        route.fulfill(body=data,content_type={"js":"text/javascript","css":"text/css","html":"text/html"}.get(name.split(".")[-1],"image/svg+xml"))
    p.route("https://example.test/**",old)
    p.goto("https://example.test/old/index.html")
    p.wait_for_selector("h1")
    get=p.evaluate
    get("""S=blank();S.name="升级";S.theme="深色";act.folder("行测/资料分析/增长率");act.note()""")
    p.fill("[name=title]","迁移笔记")
    p.fill("[name=body]","备注：正文中的标记\n问题：原文")
    p.fill("[name=due]",get("day()"))
    p.locator('#photo').set_input_files('android/res/drawable-xxxhdpi/icon.png')
    p.wait_for_selector('#pics img')
    p.click("button[type=submit]")
    p.wait_for_function("async()=>!!(await read('v2')).notes.length")
    payload=zipfile.ZipFile(sys.argv[1]).read("assets/offline.html")
    p.route("https://example.test/new",lambda r:r.fulfill(body=payload,content_type="text/html; charset=utf-8"))
    p.add_init_script("""window.Zhian={sync:s=>window.summary=JSON.parse(s),takeShare:()=>null,writeFile:n=>window.filename=n,append:(s,last)=>{chunks.push(s);return true}};window.chunks=[]""")
    p.goto("https://example.test/new")
    p.wait_for_selector("h1")
    assert get('S.name==="升级"&&S.notes[0].images.length===1&&S.theme==="深色"&&!S.cards.length&&valid(S)')
    assert get('S.notes[0].due===day()&&!summary.reviews')
    get('act.folder("行测");act.folderEdit()')
    p.fill("[name=title]","新行测")
    p.click("button[type=submit]")
    assert get('S.notes[0].path==="新行测/资料分析/增长率"')
    get('act.exportWord("新行测")')
    p.wait_for_function("window.filename?.endsWith('.docx')")
    assert get("""writeExport() && parseWord(Uint8Array.from(atob(chunks.join("")),s=>s.charCodeAt(0)),false).rows[0].body===S.notes[0].body""")
    assert not errors,errors
    print("PASS v0.5 storage, old directory tree, reminders, simulated Android Word bridge")
    b.close()
