"""Exercise real OOXML, including a save by an independent editor."""
from view import *
from docx import Document
from docx.shared import RGBColor
from docx.enum.text import WD_COLOR_INDEX
import sys, zipfile, json

with sync_playwright() as w:
    b,p=launch(w,390,844)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    if len(sys.argv)>1:
        payload=zipfile.ZipFile(sys.argv[1]).read('assets/offline.html')
        p.route('https://example.test/bundled',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=payload))
        p.goto('https://example.test/bundled')
        p.wait_for_selector('h1')
    p.set_default_timeout(4000)
    get=p.evaluate
    def download(action,name):
        with p.expect_download() as out:
            get(action)
        path=Path("build")/(name+".docx")
        out.value.save_as(path)
        return path
    def upload(path,kind):
        get("el('wordFile').dataset.kind="+json.dumps(kind))
        p.locator('#wordFile').set_input_files(path)
        p.locator('[data-a=confirmWord]').click()
        p.wait_for_function("el('layer').hidden")
    pic='android/res/drawable-xxxhdpi/icon.png'
    get("""go('library');act.folder('行测/资料分析');act.note()""")
    p.fill('[name=title]','增长率')
    p.fill('[name=body]','**重点**与==高亮==')
    p.fill('[name=remark]','备注文字')
    p.locator('#photo').set_input_files(pic)
    p.wait_for_selector('#pics img')
    p.click('button[type=submit]')
    get("S.notes.push({...S.notes[0],images:[],id:uid(),title:'其他',path:'申论'});save()")
    for path in ['行测','行测/资料分析','']:
        exported=download('act.exportWord('+json.dumps(path)+')','notes')
        doc=Document(exported)
        assert len(doc.inline_shapes)==1
        assert sum(x.style.name=='Heading 3' for x in doc.paragraphs)==(1 if path else 2)
    exported=download("act.singleWord(S.notes[0].id)",'single')
    doc=Document(exported)
    heading=doc.paragraphs[2]
    heading.runs[0].text="笔记：修改标题"
    r=doc.paragraphs[3].add_run("新颜色")
    r.font.color.rgb=RGBColor(208,35,40)
    r.bold=True
    r.font.highlight_color=WD_COLOR_INDEX.BRIGHT_GREEN
    doc.save(exported)
    upload(exported,"")
    assert get('S.notes.length===2 && S.notes[0].title==="修改标题" && S.notes[0].remark==="备注文字"')
    get("card(S.notes[0].id)")
    assert p.locator('#sheet article img').count()==1
    assert p.locator('#sheet article mark span b').inner_text()=="新颜色"
    get("dismiss();go('memory')")
    template=download('act.qaTemplate()','template')
    doc=Document(template)
    doc.paragraphs[-1].add_run().add_picture(pic)
    doc.add_paragraph('问题：第二题')
    doc.add_paragraph('回答：第二答')
    qa=Path('build/questions.docx')
    doc.save(qa)
    upload(qa,'qa')
    assert get('S.cards.length===2 && valid(S)')
    assert not p.locator('.flash img').count()
    p.click('#order+button');p.click('#choices [data-v=最早导入]')
    p.locator('[data-a=answer]').first.click()
    assert p.locator('.answer img').count()==1
    p.screenshot(path='build/screens/memory.png')
    p.click('#order+button');p.click('#choices [data-v=随机打乱]')
    p.click('.pathButton');p.click('#choices .wholePath[data-v=申论]')
    assert p.locator('.flash').count()==0
    p.click('.pathButton');p.click('#choices .choice[data-v=行测]')
    p.click('#choices [data-v="行测/资料分析"]')
    assert p.locator('.flash').count()==2
    get("void act.markCard(S.cards[0].id)");p.click("#decision [data-a=accept]")
    exported=download("act.exportCards()","cards")
    upload(exported,"qa")
    p.reload();p.wait_for_selector('h1')
    assert get('S.cards.length===2 && S.cards[0].images.length===1 && S.cards[0].missed && valid(JSON.parse([...parts("json")].join("")))')
    assert get('''(()=>{let old=blank();delete old.cards;return valid(old)&&!old.cards.length})()''')
    assert not errors,errors
    print('PASS Word scopes, independent edits, rich text, images, QA order/filter, persistence')
    b.close()
