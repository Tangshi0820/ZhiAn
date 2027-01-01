from playwright.sync_api import sync_playwright
from pathlib import Path
import os,shutil
base=Path(__file__).resolve().parent.parent
os.chdir(base)
Path("build/screens").mkdir(parents=True, exist_ok=True)
def launch(w,ww,hh):
 b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':ww,'height':hh})
 p.on('pageerror',lambda e:print('ERROR',e))
 p.on('console',lambda msg:print(msg.type,msg.text) if msg.type=='error' else None)
 p.route('https://example.test/**',lambda r:r.fulfill(path='web/'+(r.request.url.split('/')[-1] or 'index.html')))
 p.goto('https://example.test/')
 p.wait_for_selector('h1',timeout=4000)
 return b,p
if __name__=='__main__':
 with sync_playwright() as w:
  for ww,hh in [(390,844),(1360,930)]:
   b,p=launch(w,ww,hh)
   p.screenshot(path=f'ui{ww}.png')
   b.close()
