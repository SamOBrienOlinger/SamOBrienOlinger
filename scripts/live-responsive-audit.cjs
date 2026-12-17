// Read-only live checks. Use disposable browser contexts without credentials.
// Run with node scripts/live-responsive-audit.cjs chromium|firefox|webkit
'use strict';
const pw = require('playwright');
const engine = process.argv[2];
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Specify a Playwright engine');
const sites = {
  portfolio: ['www', '.menu-toggle', '#site-nav', ['#contact > summary', '#site-nav .theme-toggle']],
  stopped: ['stopped-both-sides', '[data-nav-toggle]', '#main-navigation', ['#language-settings-trigger']],
  journeys: ['journeystoireland', '.mobile-menu-button', '.mobile-navigation-panel', ['.mobile-language-row select']],
  saggart: ['saggart-citywest-together', '.nav-toggle', '#site-menu', ['#site-menu [data-nav=quiz]', '#site-menu [data-nav=about]']]
};
const routes = {
  portfolio: [['/', '#hero-title', true], ['/case-studies/stopped-both-sides.html','main']],
  stopped: [['/?lang=en#play', '#main h1', true], ['/garda/?lang=ar#play','#main h1',true]],
  journeys: [['/?lang=en','#home-title',true], ['/?lang=ga','#home-title',true], ['/resources/?lang=en','.resource-card'], ['/explanations/?character=elena&stage=3&lang=ar','#explanation-title'], ['/fact-or-fiction/?lang=en','main'], ['/search/?lang=en','.site-search-form']],
  saggart: [['/','#hero-title',true], ['/citywest-supports.html','main'], ['/quiz.html','main'], ['/learn.html#heritage','main']]
};
const widths = [280,320,344,351,352,353,359,360,361,375,389,390,391,393,412,414,430,479,480,481,512,540,568,575,576,577,600,639,640,641,667,699,700,701,720,759,760,761,768,800,812,820,831,832,833,844,895,896,897,899,900,901,932,999,1000,1001,1023,1024,1025,1119,1120,1121,1151,1152,1153,1180,1247,1248,1249,1280,1366,1440,1536,1680,1920,2048,2560,3440,3840];
const short = [[320,568],[352,640],[353,568],[360,640],[361,640],[375,667],[390,844],[568,320],[667,320],[844,390],[932,430],[1023,480],[1024,480],[1151,600]];
const sizes = widths.map(w=>[w,w>=3840?2160:w>=2560?1440:w>=1920?1080:w<=430?844:900]);
const result = {engine, widths:widths.length, pages:0, layouts:0, menus:0, targets:0, saved:0, problems:0};
const log = (type,details) => console.log(type, JSON.stringify(details));
function problem(type,details){result.problems++;log('CHECK '+type,details)}
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const base = key=>'https://'+sites[key][0]+'.socialfabricsoftware.com';
const settle = page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
async function size(page,w,h,scale){
  await page.setViewportSize({width:w,height:h});
  await page.evaluate(percent=>{
    document.documentElement.style.fontSize=percent+'%';
    window.scrollTo({top:0,left:0,behavior:'instant'});
  },scale);
  await settle(page);
}
async function inspect(page,where){
  const read = ()=>page.evaluate(()=>{
    const doc=document.documentElement;
    const rects = [...document.querySelectorAll('h1,h2,main p,header button,header a,main summary')].filter(el=>{
      if(!el.clientWidth||el.scrollWidth<=el.clientWidth+2||el.closest('.sr-only,[hidden],[aria-hidden=true]'))return false;
      return ['hidden','clip'].includes(getComputedStyle(el).overflowX);
    }).slice(0,4).map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth]);
    return {extra:doc.scrollWidth-doc.clientWidth,viewport:doc.clientWidth,clipped:rects};
  });
  let m=await read();
  if(m.extra>2 || m.clipped.length || m.viewport!==where.w){await pause(320);m=await read()}
  if(m.extra>2||m.viewport!==where.w)problem('viewport',{...where,...m});
  if(m.clipped.length)log('REVIEW clipping',{...where,...m});
  result.layouts++;
}
async function position(el){
  return el.evaluate(e=>{
    const b=e.getBoundingClientRect(),root=e.closest('header'),menu=e.closest('nav,ul,.mobile-navigation-panel');
    const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
    return {box:[b.left,b.top,b.width,b.height].map(Math.round),centerHit:e.contains(document.elementFromPoint(x,y)),scroll:Math.round(scrollY),headerHeight:Math.round(root?.getBoundingClientRect().height||0),menuHeight:menu?.clientHeight,menuScroll:menu?.scrollTop};
  });
}
async function trial(page,sel,where){
  const el=page.locator(sel).first();
  const before=await position(el);
  result.targets++;
  try {
    await el.click({trial:true,timeout:1400});
  }catch(e){
    const after=await position(el);
    await el.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await settle(page);
    const centered=await position(el);
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await settle(page);
    const atEnd=await position(el);
    problem('target',{...where,sel,before,after,centered,atEnd,reason:e.message.slice(0,145)});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    return false;
  }
  const after=await position(el);
  if(!before.centerHit && (after.scroll>where.h || !after.centerHit)) log('REVIEW scroll',{...where,sel,before,after});
  if(where.w===320 && where.scale===200)log('TARGET',{...where,sel,before,after});
  return true;
}
async function menus(page,key,route){
  const [,trigger,panel,targets]=sites[key];
  const button=page.locator(trigger).first();
  const nav=page.locator(panel).first();
  for(const [w,h] of short)for (const scale of [100,200]){
    if(w>900 && key==='journeys' || w>1023 && key==='portfolio' || w>1120 && key==='saggart')continue;
    const where={key,route,w,h,scale};
    try{
      await size(page,w,h,scale);
      if(!await button.isVisible()){
        log('DESKTOP NAV',where);
        if(!await nav.isVisible()) problem('no nav',where);
        continue;
      }
      if(await button.getAttribute('aria-expanded')!=='true')await button.click({timeout:2200});
      await nav.waitFor({state:'visible',timeout:2200});
      await settle(page);
      await inspect(page,{...where,open:true});
      if(key==='saggart'){
        const geom=await page.evaluate(()=>{
          const brand=document.querySelector('.site-header .brand span');
          const menu=document.querySelector('#site-menu');
          const header=document.querySelector('.site-header');
          return {header:header.offsetHeight,brandWidth:brand.offsetWidth,brandHeight:brand.offsetHeight,menu:menu.clientHeight,link:menu.querySelector('[data-nav=quiz]').offsetHeight,position:getComputedStyle(header).position};
        });
        if(geom.menu<geom.link||geom.header>h)problem('cramped header',{...where,...geom});
        else log('SAGGART',{...where,...geom});
      }
      result.menus++;
      for(const sel of targets)await trial(page,sel,where);
      if(key==='portfolio'){
        const summary=page.locator('#contact > summary');
        if(await summary.evaluate(el=>!el.parentElement.open)){
          if((await position(summary)).centerHit || (await position(summary)).box[1]<h){
            await summary.click({timeout:1800});
            await settle(page);
            await trial(page,'#contact .social a',{...where,contact:true});
          }
        }
        await page.keyboard.press('Escape');
      }
    }catch(e){problem('menu',{...where,reason:e.message.slice(0,260)})}
    finally{
      await page.keyboard.press('Escape');
      if(await button.getAttribute('aria-expanded')==='true')await button.click({timeout:1400}).catch(()=>{});
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    }
  }
}
async function saved(browser){
  const ctx=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}});
  const page=await ctx.newPage();
  page.on('pageerror',e=>log('Garda page error',e.message));
  page.on('response',r=>{if(r.status()>=400)log('Garda HTTP',[r.status(),r.url()])});
  try{
    await page.goto(base('stopped')+'/garda/?lang=en#play');
    const seed=await page.evaluate(async()=>{
      const {startEncounter}=await import('/encounters/engine.mjs?v=redesign-20261128');
      const p=await import('/encounters/progress.mjs?v=civic-redesign-20261129-1');
      return {key:p.progressStorageKey('garda'),value:p.packProgress(p.recordProgress(p.emptyProgress(),startEncounter('garda-communication','garda')))};
    });
    // Changing only the fragment does not run an init script. Navigate from
    // a separate document so storage is ready before the first English render.
    await page.goto('about:blank');
    await page.addInitScript(({key,value})=>localStorage.setItem(key,value),seed);
    for(const lang of ['en','fr','ar']){
      await pause(1200);
      await page.goto(base('stopped')+'/garda/?lang='+lang+'#about/learning');
      const seeded=await page.evaluate(key=>!!localStorage.getItem(key),seed.key);
      if(!seeded)problem('fixture',{lang});
      const label=page.locator('.flow-save .decision-number');
      try{await label.waitFor({state:'visible',timeout:10000})}
      catch(e){problem('label missing',{lang,title:await page.title(),url:page.url(),body:(await page.locator('body').innerText()).slice(0,140)});continue}
      for(const w of [320,390])for(const scale of [100,150]){
        await page.setViewportSize({width:w,height:844});
        await page.evaluate(s=>{
          const root=document.documentElement;
          root.style.setProperty('--reading-size',s+'%');
          for(const cls of ['reading-spacious','contrast-high'])root.classList.toggle(cls,s>100);
        },scale);
        await settle(page);
        const m=await label.evaluate(el=>{
          const range=document.createRange();range.selectNodeContents(el);
          const parts=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
          const parent=el.closest('.flow-save-copy'),bounds=parent.getBoundingClientRect();
          return {label:el.innerText,oneLine:parts.length>0&&Math.max(...parts.map(b=>b.top))<Math.min(...parts.map(b=>b.bottom)),fits:parent.scrollWidth<=parent.clientWidth+2&&parts.every(b=>b.left>=bounds.left-1&&b.right<=bounds.right+1),pageFits:document.documentElement.scrollWidth<=document.documentElement.clientWidth+2};
        });
        result.saved++;
        if(!m.oneLine||!m.fits||!m.pageFits)problem('label layout',{lang,w,scale,m});
        else log('SAVED',{lang,w,scale,m});
      }
    }
  }finally{await ctx.close()}
}
// Compare the actual live page with isolated CSS experiments in disposable
// browser contexts. Neither style is saved to a site or applied to the audit.
async function compare(browser,key){
  const [host,trigger,panel]=sites[key];
  const ctx=await browser.newContext({hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'reduce',viewport:{width:320,height:568}});
  const page=await ctx.newPage();
  page.setDefaultTimeout(4500);
  try{
    await page.goto(base(key)+'/',{timeout:30000});
    const reject=page.locator('#site-privacy-banner [data-reject]');
    if(await reject.isVisible())await reject.tap();
    await page.evaluate(()=>document.fonts.ready);
    for(const mode of ['published','temporary CSS']){
      if(mode==='temporary CSS')await page.addStyleTag({content:key==='portfolio'
        ? '@media (max-width:63.999rem){.site-header:has(#site-nav.is-open){max-height:100dvh;overflow-y:auto;overscroll-behavior:contain}}'
        : '@media (max-width:30rem){:root body .site-header .nav{gap:8px}:root body .site-header .brand{gap:8px}:root body .site-header .brand-logo{width:44px;height:44px}:root body .site-header .nav-toggle{width:48px;min-height:48px;padding:0}}'});
      for(const [w,h,scale] of [[320,568,100],[320,568,150],[320,568,200],[353,568,200],[360,640,200],[375,667,200],[390,844,200],[568,320,100],[568,320,200],[667,320,200],[844,390,200]]){
        const row={key,mode,w,h,scale};
        try{
          await size(page,w,h,scale);
          const btn=page.locator(trigger).first();
          if(await btn.getAttribute('aria-expanded')!=='true')await btn.tap();
          await page.locator(panel).first().waitFor({state:'visible'});
          await settle(page);
          Object.assign(row,await page.evaluate(panel=>{
            const header=document.querySelector('header'),menu=document.querySelector(panel);
            return {header:header.offsetHeight,menu:menu.clientHeight,extra:document.documentElement.scrollWidth-document.documentElement.clientWidth};
          },panel));
          for(const [name,sel] of (key==='portfolio'?[['theme','#site-nav .theme-toggle'],['contact','#contact > summary'],['email','#contact .contact-actions a[href^="mailto"]'],['social','#contact .social a']]:[['quiz','#site-menu [data-nav=quiz]'],['about','#site-menu [data-nav=about]']])){
            const target=page.locator(sel);
            if(!await target.isVisible()){row[name]='hidden'; continue}
            await target.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
            await settle(page);
            const pos=await position(target);
            row[name]=pos.centerHit;
            if(pos.centerHit){
              await target.tap({trial:name!=='contact',timeout:1500});
              await settle(page);
            }
          }
          if(mode==='temporary CSS' && (row.extra>2 || Object.values(row).some(x=>x===false||x==='hidden') || row.menu<48))log('EXPERIMENT REVIEW',row);
        }catch(e){row.error=e.message.slice(0,160)}
        finally{
          log('COMPARE',row);
          await page.keyboard.press('Escape');
          await page.keyboard.press('Escape');
          if(await page.locator(trigger).first().getAttribute('aria-expanded')==='true')await page.locator(trigger).first().tap().catch(()=>{});
        }
      }
    }
  }finally{await ctx.close()}
}
async function main(){
  const browser=await pw[engine].launch();
  try{
    const order=Object.keys(routes),offset=['chromium','firefox','webkit'].indexOf(engine);
    log('SETUP',{engine,version:browser.version(),sizes,short});
    for(const key of order.slice(offset).concat(order.slice(0,offset))){
      const ctx=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}});
      for(const [route,ready,open] of routes[key]){
        const page=await ctx.newPage();
        page.setDefaultTimeout(5000);
        page.on('pageerror',e=>log('PAGE ERROR',{key,route,error:e.message.slice(0,150)}));
        page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base(key)))log('HTTP',[r.status(),r.url()])});
        try{
          const response=await page.goto(base(key)+route,{timeout:30000});
          if(!response.ok()||new URL(page.url()).origin!==base(key))throw Error('Unexpected response '+response.status()+' '+page.url());
          await page.locator(ready).first().waitFor({state:'visible',timeout:12000});
          const reject=page.locator('#site-privacy-banner [data-reject]');
          if(await reject.isVisible())await reject.click();
          await page.evaluate(()=>document.fonts.ready);
          if(key==='saggart'&&route==='/'){
            const icons=await page.locator('.carousel-arrow img').evaluateAll(imgs=>imgs.map(img=>[img.src,img.complete,img.naturalWidth]));
            log('ARROWS',icons);
            if(icons.length!==2||icons.some(([,done,width])=>!done||!width))problem('icon',icons);
          }
          for(const [w,h] of sizes.concat(short)){
            await size(page,w,h,100);
            await inspect(page,{key,route,w,h,scale:100});
          }
          for(const [w,h] of [[320,568],[361,640],[390,844],[667,320],[768,1024],[1024,768],[1440,900]]){
            await size(page,w,h,200);
            await inspect(page,{key,route,w,h,scale:200});
          }
          if(open)await menus(page,key,route);
          result.pages++;
          log('DONE',{key,route,lang:await page.locator('html').getAttribute('lang'),...result});
        }catch(e){problem('page',{key,route,reason:e.message.slice(0,340)})}
        finally{await page.close()}
      }
      await ctx.close();
    }
    await saved(browser).catch(e=>problem('saved case',e.message.slice(0,400)));
    for(const key of ['portfolio','saggart'])await compare(browser,key).catch(e=>log('EXPERIMENT ERROR',{key,error:e.message.slice(0,200)}));
  }finally{await browser.close()}
  log('TOTAL',result);
  if(result.problems)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
