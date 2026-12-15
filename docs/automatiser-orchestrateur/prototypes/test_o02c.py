"""Standalone O02c browser checks; no dependency for the HTML itself.
Run: python -m pip install playwright; python -m playwright install chromium
      python test_o02c.py [path/to/AGIR-Automatiser-O02c.html]
Optional CHROMIUM_PATH=/path/to/chromium. Tests cover prototype only.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, sys, json, tempfile
HTML = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('AGIR-Automatiser-O02c.html')
html = HTML.read_text(encoding='utf-8')
launch = {'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}

def check_graph_cycle():
 with sync_playwright() as p:
  b=p.chromium.launch(**launch,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':768});errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.set_content(html)
  def click(s): page.locator(s).first.click(timeout=3000)
  def ev(s): return page.evaluate(s)
  def port(node,dir,key='out'): return '[data-port="'+dir+'"][data-node="'+node+'"][data-key="'+key+'"]'
  def out(id,n): assert ev('values['+json.dumps(id)+']')==n,(id,n,ev('values'))
  assert ev('model.nodes.length')==8 and ev('model.links.length')==5
  page.screenshot(path=str(Path(tempfile.gettempdir())/'o02c.png'))
  click('#benchToggle');click('[data-sim="presence"]');out('door',False)
  page.locator('[data-simnum="value"]').fill('4');page.locator('[data-simnum="value"]').press('Tab');out('door',True);out('lamp',True)
  print('initial circuit OK',ev('values'))
  # group by shift click (actual pointer events)
  click('[data-head="cmp"]');page.locator('[data-head="gate"]').click(modifiers=['Shift']);assert ev('selected.size')==2
  before=ev('JSON.stringify(model.links)');click('#group');assert ev('model.groups.length')==1 and ev('JSON.stringify(model.links)')==before
  print('boundary',ev('boundary(model.groups[0])'));assert ev('boundary(model.groups[0]).ins.length')==2 and ev('boundary(model.groups[0]).outs[0].links.length')==2
  assert page.locator('.wirepath').count()==4
  out('door',True);out('lamp',True);page.screenshot(path=str(Path(tempfile.gettempdir())/'o02c-group.png'))
  click('[data-preview="g1"]');assert 'Connexions internes' in page.locator('#modal').inner_text();click('[data-open-group="g1"]');assert ev('tab')=='group:g1';assert page.locator('.wirepath').count()==1
  click('#zoomIn');z=ev('v().z');click('[data-tab="circuit"]');click('[data-tab="group:g1"]');assert ev('v().z')==z
  click('[data-close="group:g1"]');click('[data-preview="g1"]');click('[data-open-group="g1"]');assert ev('v().z')==z
  click('[data-tab="circuit"]');click('[data-head="g1"]');click('[data-ungroup="g1"]');assert ev('JSON.stringify(model.links)')==before and ev('model.groups.length')==0;out('door',True)
  click('#undo');assert ev('model.groups.length')==1;click('#redo');assert ev('model.groups.length')==0
  print('group, identity, fanout, tab zoom, undo/redo OK')
  click('#fit')
  # typed rejection, occupied port, confirm/undo
  click(port('value','out'));click(port('gate','in','a'));assert 'incompatibles' in page.locator('#status').inner_text();assert ev('JSON.stringify(model.links)')==before
  click(port('button','out'));click(port('gate','in','a'));assert page.locator('#modal').is_visible();assert ev('JSON.stringify(model.links)')==before;click('#closeModal');assert ev('JSON.stringify(model.links)')==before
  click(port('button','out'));click(port('gate','in','a'));click('[data-replace="button"]');assert ev('model.links.find(x=>x.to==="gate"&&x.input==="a").from')=='button';click('#undo');assert ev('JSON.stringify(model.links)')==before
  # free drag from button output to belt.in (both visible after fit)
  click('#fit');a=page.locator(port('button','out')).bounding_box();d=page.locator(port('belt','in','in')).bounding_box();page.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2);page.mouse.down();page.mouse.move(d['x']+d['width']/2,d['y']+d['height']/2,steps=12);page.mouse.up();assert ev('model.links.some(l=>l.from==="button"&&l.to==="belt"&&l.input==="in")'),ev('model.links')
  # palette filtered numeric output and compatible auto connect
  click(port('value','out'));assert page.locator('[data-add="compare"]').count()==1 and page.locator('[data-add="not"]').count()==0;click('[data-add="compare"]');assert ev('model.links.some(l=>l.from==="value"&&l.to.startsWith("n"))')
  print('typed refusal, replacement cancel/commit, drag, palette OK')
  # move selected node by actual drag
  click('#fit');old=ev('N("presence").x');a=page.locator('[data-head="presence"]').bounding_box();page.mouse.move(a['x']+30,a['y']+10);page.mouse.down();page.mouse.move(a['x']+60,a['y']+40,steps=4);page.mouse.up();assert ev('N("presence").x')!=old
  click('#undo');assert ev('N("presence").x')==old
  # signals
  click('[data-tab="signals"]');assert page.locator('.signalrow').count()==7;click('.signalrow [data-locate="gate"]');assert ev('pick')=='gate'
  # Cycle nominal, timeout, stop
  click('[data-tab="cycle"]');assert page.locator('.stepcard').count()==5;click('#cycleStart');assert ev('seqState.at')==0
  for i,sensor in enumerate(['presence','extended','gripped','retracted','released']):
   click('[data-sensor="'+sensor+'"]');click('#cycleStep');assert ev('seqState.at')==i+1
  assert ev('seqState.mode')=='done' and ev('seqState.outputs.extend')==False and ev('seqState.outputs.grip')==False
  click('#cycleStart');click('[data-sensor="presence"]');click('#cycleStep');assert ev('seqState.outputs.extend')==True
  for _ in range(5):click('#cycleStep')
  assert ev('seqState.mode')=='fault' and ev('seqState.outputs.extend')==True and 'Vérin sorti' in ev('seqState.reason')
  click('#cycleReset');assert ev('seqState.mode')=='idle' and ev('seqState.outputs.extend')==False
  click('#cycleStart');click('[data-sensor="presence"]');click('#cycleStep');click('#cycleStop');assert ev('seqState.mode')=='stopped' and ev('seqState.outputs.extend')==True
  click('#cycleReset');click('[data-seq-pick="1"]');page.locator('[data-step-time="1"]').fill('3');page.locator('[data-step-time="1"]').press('Tab');assert ev('model.seq[1].timeout')==3
  click('#undo');assert ev('model.seq[1].timeout')==5
  page.screenshot(path=str(Path(tempfile.gettempdir())/'o02c-cycle.png'));print('cycle nominal, timeout, stop/reset, parameter undo OK')
  # layout
  click('[data-tab="circuit"]');click('#benchToggle');sizes=[]
  for w,h in [(1366,768),(1440,900),(1920,1080),(800,600),(390,844)]:
   page.set_viewport_size({'width':w,'height':h});sizes.append((w,h,page.locator('#stage').evaluate('(e)=>[e.clientWidth,e.clientHeight]'),ev('document.documentElement.scrollWidth-innerWidth')))
  page.set_viewport_size({'width':1366,'height':768});click('#focus');print('focus',page.locator('#stage').evaluate('(e)=>[e.clientWidth,e.clientHeight]'));click('#focus')
  print('sizes',sizes,'errors',errors);assert not errors
  b.close()

def check_copy_and_memory():
 with sync_playwright() as p:
  b=p.chromium.launch(**launch,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':768});errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.set_content(html)
  def click(s): page.locator(s).first.click(timeout=3000)
  def ev(s): return page.evaluate(s)
  def port(node,dir,key='out'): return '[data-port="'+dir+'"][data-node="'+node+'"][data-key="'+key+'"]'
  def join(src,to,key): click(port(src,'out'));click(port(to,'in',key))
  # group creation and copy modal; explicit expose and remap
  click('[data-head="cmp"]');page.locator('[data-head="gate"]').click(modifiers=['Shift']);click('#group');click('[data-preview="g1"]');page.locator('[data-expose="cmp"]').check();assert ev('boundary(G("g1")).outs.length')==2
  click('#modal [data-copy-group="g1"]');assert page.locator('[data-copy-in]').count()==2 and page.locator('[data-copy-out]').count()==2
  # default sources, select same destination twice => refusal; unchanged model
  page.select_option('[data-copy-out="0"]','belt/in');page.select_option('[data-copy-out="1"]','belt/in');click('[data-copy-apply="g1"]');assert 'occupée' in page.locator('#copyError').inner_text();assert ev('model.nodes.length')==8
  page.select_option('[data-copy-out="1"]','');click('[data-copy-apply="g1"]');assert ev('model.nodes.length')==10 and ev('model.groups.length')==2 and ev('model.links.length')==9
  assert ev('model.links.find(x=>x.to==="door").from')=='gate';assert ev('model.links.find(x=>x.to==="belt"&&x.input==="in").from')!='gate';click('#undo');assert ev('model.nodes.length')==8;print('expose, copy conflict/refusal, remap, original links and undo OK')
  # Test memory group using new latch and NOT, wired via UI. Use helper for positioning only (nodes otherwise overlap).
  click('#restore');click('#restoreConfirm');click('[data-add="latch"]');a=ev('model.nodes.at(-1).id');ev(f'N({json.dumps(a)}).x=230;N({json.dumps(a)}).y=430;render()');click('[data-add="not"]');z=ev('model.nodes.at(-1).id');ev(f'N({json.dumps(z)}).x=440;N({json.dumps(z)}).y=430;render()');click('#fit');join('presence',a,'set');join(a,z,'in');click('[data-head="'+a+'"]');page.locator('[data-head="'+z+'"]').click(modifiers=['Shift']);click('#group');g=ev('model.groups[0].id');click('[data-preview="'+g+'"]');click('#modal [data-copy-group="'+g+'"]');page.select_option('[data-copy-in="0"]','button');click('[data-copy-apply="'+g+'"]');g2=ev('model.groups[1].id');a2=ev('G('+json.dumps(g2)+').members.find(k=>N(k).type==="latch")');assert ev('latched['+json.dumps(a)+']')==False and ev('latched['+json.dumps(a2)+']')==False
  click('#benchToggle');click('[data-sim="presence"]');assert ev('latched['+json.dumps(a)+']')==True and ev('latched['+json.dumps(a2)+']')==False;click('[data-sim="presence"]');assert ev('latched['+json.dumps(a)+']')==True;click('[data-sim="button"]');assert ev('latched['+json.dumps(a2)+']')==True;print('private latch memory OK')
  # check visibility of 5 steps at 1366x768 with bench
  click('[data-tab="cycle"]');bounds=page.locator('#stage').bounding_box();visible=sum(1 for c in page.locator('.stepcard').all() if (lambda q:q['y']>=bounds['y'] and q['y']+q['height']<=bounds['y']+bounds['height'])(c.bounding_box()));print('steps visible',visible,'errors',errors);assert visible==5 and not errors
  b.close()

def check_marquee_and_timeline():
 with sync_playwright() as p:
  b=p.chromium.launch(**launch,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':768});err=[];page.on('pageerror',lambda e:err.append(str(e)));page.set_content(html)
  click=lambda s:page.locator(s).first.click(timeout=3000);ev=page.evaluate
  r=page.locator('#stage').bounding_box();page.keyboard.down('Shift');page.mouse.move(r['x']+200,r['y']+95);page.mouse.down();page.mouse.move(r['x']+570,r['y']+350,steps=8);page.mouse.up();page.keyboard.up('Shift');assert set(ev('[...selected]'))=={'cmp','gate'};click('#group');assert ev('model.groups.length')==1
  click('[data-port="out"][data-node="door"]');click('[data-port="in"][data-node="gate"][data-key="a"]');assert 'Boucle refusée' in page.locator('#status').inner_text();assert ev('model.links.length')==5
  path=page.locator('[data-edge="lamp/in"]');pt=path.evaluate('(p)=>{const a=p.getPointAtLength(p.getTotalLength()/2); const q=new DOMPoint(a.x,a.y).matrixTransform(p.getScreenCTM());return {x:q.x,y:q.y}}');page.mouse.click(pt['x'],pt['y']);assert ev('edgePick')=='lamp/in';click('[data-unlink="lamp/in"]');assert ev('model.links.length')==4 and ev('boundary(model.groups[0]).outs[0].links.length')==1;click('#undo');assert ev('model.links.length')==5
  click('[data-tab="cycle"]');click('#benchToggle');click('#cycleStart');click('[data-sensor="presence"]');click('#cycleStep');click('[data-sensor="extended"]');click('#cycleStep');assert ev('seqState.samples.length')==3;click('#timeline');assert page.locator('#modal svg path').count()>7;assert '3 échantillons' in page.locator('#modal').inner_text();click('#closeModal');assert ev('seqState.mode')=='running';assert not err;print('marquee, loop refusal, specific fanout disconnect, chronogram OK');b.close()

if __name__=='__main__':
 check_graph_cycle();check_copy_and_memory();check_marquee_and_timeline()
