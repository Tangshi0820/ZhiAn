"""Generate the self-contained offline document used by Android."""
from pathlib import Path
from base64 import b64encode
import sys

def bundle(dest):
    web=Path(__file__).parent/'web'
    code=(web/'index.html').read_text(encoding='utf-8')
    code=code.replace('<link rel="stylesheet" href="style.css" />','<style>'+ (web/'style.css').read_text(encoding='utf-8')+'</style>')
    for name in ('icons','content','app','appearance','learning','fflate','controls','recall','memory','word','study'):
        data=(web/(name+'.js')).read_text(encoding='utf-8')
        code=code.replace('<script src="'+name+'.js"></script>','<script>'+data+'</script>')
    for name in ('lake.svg','brand.svg'):
        code=code.replace(name,'data:image/svg+xml;base64,'+b64encode((web/name).read_bytes()).decode())
    code+='\n<!--\n'+(web/'LUCIDE-LICENSE.txt').read_text(encoding='utf-8')+'\n-->\n'
    code+='<!--'+(web/'FFLATE-LICENSE.txt').read_text(encoding='utf-8')+'-->'
    assert "<style>" in code and code.count("<script>")==11 and "src=" not in code.split("<script>")[0]
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(code.encode('utf-8'))
if __name__=='__main__':bundle(Path(sys.argv[1]))
