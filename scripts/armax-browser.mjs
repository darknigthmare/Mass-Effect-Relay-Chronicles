import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const entry=new URL(process.env.GAME_URL||'http://127.0.0.1:4187/');
const out=resolve(process.env.ARMAX_QA_DIR||'test-results/armax-browser');await mkdir(out,{recursive:true});
const report={at:new Date().toISOString(),entry:entry.href,scope:'Local Chromium, actual DOM controls and Three.js. No hardware/Windows/network/full-animation/fidelity certification.',checks:[],errors:[],screenshots:[],diagnostics:[],inputEvents:[],diagnosticErrors:[],passed:false};
let browser,server,page,readyIndex=0;
const check=name=>{report.checks.push(name);console.log(`PASS ${name}`);};
const screenshot=async name=>{const path=`${out}/${name}.png`;await page.screenshot({path,fullPage:false});report.screenshots.push(path);};
const button=name=>page.locator(`[data-armax="${name}"]`).first();
const storage=()=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
const diagnostic=async label=>{
  const value=await page.evaluate(()=>{
    const text=selector=>document.querySelector(selector)?.textContent?.trim()??null;
    const describe=element=>element?{tag:element.tagName,id:element.id,name:element.getAttribute?.('name'),action:element.getAttribute?.('data-armax'),attack:element.getAttribute?.('data-armax-attack'),hold:element.getAttribute?.('data-armax-hold')}:null;
    const panel=document.querySelector('.armax-match-overlay'),loading=document.querySelector('.armax-loading'),canvas=document.querySelector('.armax-arena canvas');
    const panelStyle=panel?getComputedStyle(panel):null,box=canvas?.getBoundingClientRect();
    return {
      browserTimeMs:performance.now(),readyState:document.readyState,visibility:document.visibilityState,hidden:document.hidden,hasFocus:document.hasFocus(),
      focus:describe(document.activeElement),clock:text('[data-clock]'),round:text('[data-round]'),live:text('.armax-live'),hud:text('.armax-hud'),
      players:[0,1].map(side=>({side,hp:text('[data-hp="'+side+'"]'),shield:text('[data-shield-value="'+side+'"]'),meter:text('[data-meter-value="'+side+'"]')})),
      overlay:panel?{hidden:panel.hidden,display:panelStyle.display,visibility:panelStyle.visibility,text:panel.textContent.trim()}:null,
      loading:loading?{hidden:loading.hidden,text:loading.textContent.trim()}:null,
      canvas:canvas?{width:canvas.width,height:canvas.height,bounds:{x:box.x,y:box.y,width:box.width,height:box.height}}:null,
    };
  });
  report.diagnostics.push({label,...value});console.log('DIAGNOSTIC '+label+' '+JSON.stringify(value));
};
const diagnosticFailure=(label,error)=>report.diagnosticErrors.push({label,name:error.name,message:error.message});
// The game runs at 60 steps per second, but software WebGL may render slowly.
// Three clock ticks guarantee at least two full seconds of movement.
const approach=async()=>{
  const limit=Number(await page.locator('[data-clock]').textContent())-3;
  await page.waitForFunction(value=>Number(document.querySelector('[data-clock]').textContent)<=value,limit);
};
const hit=()=>page.waitForFunction(()=>parseInt(document.querySelector('[data-shield-value="1"]').textContent)<280);
const ready=async()=>{
  await page.waitForSelector('.armax-arena canvas');await page.waitForSelector('.armax-loading[hidden]',{state:'attached'});
  // Let Chromium draw the first frames. A long WebGL startup can trigger the
  // same pause as returning from a suspended tab. Resume only at this boundary.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  if(await button('resume').isVisible())await button('resume').click();
  readyIndex++;await diagnostic('ready-'+readyIndex);await screenshot('armax-ready-'+readyIndex);
  if(await button('resume').isVisible()){
    await diagnostic('interrupted-initial-draw-'+readyIndex);
    await button('resume').click();
  }
};
try{
  if(process.env.ARMAX_SELF_HOST==='1'){
    const {createServer}=await import('vite');server=await createServer({server:{host:'127.0.0.1',port:Number(entry.port)||4187,strictPort:true}});await server.listen();
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});report.browser=browser.version();
  const context=await browser.newContext({viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',error=>report.errors.push(error.message));
  // Passive observation only: no prevention, propagation changes or match-state access.
  await page.exposeFunction('__armaxRecordInput',event=>{if(report.inputEvents.length<256)report.inputEvents.push(event);});
  await page.addInitScript(()=>{
    for(const type of ['keydown','keyup'])window.addEventListener(type,event=>{
      const target=event.target;
      const value={type:event.type,code:event.code,key:event.key,repeat:event.repeat,trusted:event.isTrusted,browserTimeMs:performance.now(),hidden:document.hidden,hasFocus:document.hasFocus(),target:{tag:target?.tagName,id:target?.id,action:target?.getAttribute?.('data-armax')},clock:document.querySelector('[data-clock]')?.textContent??null};
      window.__armaxRecordInput(value).catch(()=>{});
    },{capture:true,passive:true});
  });
  await page.goto(entry.href);await page.locator('[data-do="armax"]').waitFor();const before=await storage();
  await page.locator('[data-do="armax"]').click();await page.locator('.armax-lobby').waitFor();assert.equal(await page.locator('[name="player"] option').count(),10);assert.equal(await page.locator('[name="stage"] option').count(),20);
  await screenshot('armax-selection-desktop');check('Title opens the Nacre selector with ten fighters and twenty stages');
  await page.selectOption('[name="mode"]','training');await page.locator('.armax-launch').click();await ready();assert.equal(await page.locator('[data-armax-attack="super"]').isDisabled(),true);
  const portraits=page.locator('.armax-hud .armax-health[data-player] .armax-portrait img');
  assert.equal(await portraits.count(),2);
  await portraits.evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  assert.ok(await button('pause').isVisible());
  assert.equal(await page.locator('.armax-touch button:visible').count(),0);
  for(const action of ['selection','exit','restart','guide'])assert.equal(await button(action).isVisible(),false);
  check('Both portraits decode and desktop combat keeps navigation and touch controls off the arena');
  await button('practice-toggle').click();
  await page.locator('[data-practice-menu]:visible').waitFor();
  await page.keyboard.press('Escape');
  await button('practice-toggle').waitFor();
  assert.equal(await button('resume').isVisible(),false);
  check('Escape closes the training panel without pausing combat');
  await diagnostic('before-keyboard-move');
  await page.keyboard.down('ArrowRight');
  try{await approach();}finally{await page.keyboard.up('ArrowRight');}
  await diagnostic('after-keyboard-move-before-attack');
  await page.keyboard.press('j');await hit();
  await diagnostic('after-keyboard-attack');
  assert.ok(Number((await page.locator('[data-shield-value="1"]').textContent()).match(/\d+/)[0])<280);assert.match(await page.locator('[data-meter-value="0"]').textContent(),/^8 \/ 300$/);
  await screenshot('armax-duel-desktop');check('Actual movement and attack reduce opponent protection and grant the correct meter');
  await page.keyboard.press('Escape');await button('resume').waitFor();const hud=await page.locator('.armax-hud').textContent();await page.waitForTimeout(700);assert.equal(await page.locator('.armax-hud').textContent(),hud);await button('resume').click();
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await button('resume').waitFor();assert.match(await page.locator('.armax-match-overlay').textContent(),/Pause/);await button('resume').click();check('Pause and a simulated blur event freeze simulation until explicit resume');
  await button('pause').click();await button('selection').click();await page.selectOption('[name="mode"]','cpu');await page.locator('.armax-launch').click();await ready();
  await page.waitForFunction(()=>parseInt(document.querySelector('[data-hp="0"]').textContent)<1000||
    parseInt(document.querySelector('[data-shield-value="0"]').textContent)<220);
  const hp=Number((await page.locator('[data-hp="0"]').textContent()).match(/\d+/)[0]),shield=Number((await page.locator('[data-shield-value="0"]').textContent()).match(/\d+/)[0]);assert.ok(hp<1000||shield<220);check('CPU approaches and inflicts actual damage');
  await button('pause').click();await button('selection').click();await page.setViewportSize({width:390,height:844});await screenshot('armax-selection-mobile');assert.equal(await page.locator('.armax-screen').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await page.selectOption('[name="mode"]','training');await page.selectOption('[name="stage"]','nacre_stage_02');await page.locator('.armax-launch').click();await ready();
  await button('pause').click();
  assert.equal(await button('toggle-touch').getAttribute('aria-pressed'),'false');
  await button('toggle-touch').click();
  assert.equal(await button('toggle-touch').getAttribute('aria-pressed'),'true');
  await button('resume').click();
  await page.locator('[data-armax-hold="right"]').waitFor();
  assert.ok(await page.locator('[data-armax-attack="super"]').isDisabled());
  check('Pause can enable on-screen controls on a non-touch device');
  await diagnostic('before-pointer-move');
  await page.locator('[data-armax-hold="right"]').hover();
  await page.mouse.down();
  try{await approach();}finally{await page.mouse.up();}
  await diagnostic('after-pointer-move-before-attack');
  await page.locator('[data-armax-attack="M"]').click();await hit();
  await diagnostic('after-pointer-attack');
  assert.ok(Number((await page.locator('[data-shield-value="1"]').textContent()).match(/\d+/)[0])<280);assert.equal(await page.locator('.armax-screen').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);await screenshot('armax-duel-mobile');check('Second stage and on-screen pointer controls work at 390×844 without horizontal overflow');
  await button('pause').click();await button('exit').click();await page.locator('.title-screen').waitFor();assert.equal(await storage(),before);check('Exit restores the title and preserves every local storage value exactly');assert.equal(report.errors.length,0,report.errors.join('\n'));report.passed=true;
}catch(error){
  report.failure={name:error.name,message:error.message,stack:error.stack};
  if(page&&!page.isClosed()){
    await diagnostic('failure').catch(error=>diagnosticFailure('failure-snapshot',error));
    await screenshot('armax-failure').catch(error=>diagnosticFailure('failure-screenshot',error));
  }
  throw error;
}finally{await writeFile(`${out}/armax-browser-report.json`,`${JSON.stringify(report,null,2)}\n`);await browser?.close();await server?.close();}
