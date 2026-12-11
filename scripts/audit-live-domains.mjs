// Read-only production smoke tests. Never deploy or change DNS from this audit.
import assert from 'node:assert/strict';
import { resolveCname } from 'node:dns/promises';
import { mkdir } from 'node:fs/promises';

const domain = 'socialfabricsoftware.com';
const pages = 'https://samobrienolinger.github.io/';
const sites = [
  { host:'www', project:'SamOBrienOlinger', name:'Social Fabric Software', routes:['', 'case-studies/stopped-both-sides.html'] },
  { host:'stopped-both-sides', project:'stopped-both-sides', name:'Stopped: Both Sides', routes:['', 'garda/', 'privacy.html'] },
  { host:'journeystoireland', project:'Journeys-to-Ireland', name:'Journeys to Ireland', routes:['', 'resources/?lang=en', 'explanations/?character=elena&stage=3&lang=en'] },
  { host:'saggart-citywest-together', project:'saggart-and-citywest-together', name:'Saggart', routes:['', 'gallery.html', 'citywest-supports.html'] },
  { host:'spoodlespace', project:'spoodle-space-pp5', name:'SpoodleSpace', routes:['', 'my-dog/', 'privacy.html'] },
  { host:'know-yellowknife', project:'know-yellowknife', name:'Know Yellowknife', routes:['', 'learn.html', 'quiz.html'] },
].map(site => ({...site, hostname:site.host+'.'+domain, base:'https://'+site.host+'.'+domain+'/'}));
const mode=process.argv[2];
const failures=[];
async function check(label, fn) {
  try { await fn(); console.log('PASS '+label); }
  catch(error) { failures.push(label); console.error('FAIL '+label+': '+(error.cause?.message || error.message)); }
}
const request = (url, redirect='manual') => fetch(url,{redirect,cache:'no-store',signal:AbortSignal.timeout(20000)});
const redirects = [301,302,307,308];

async function network() {
  for (const site of sites) {
    await check(site.hostname+' direct Pages CNAME', async()=>{
      const cnames=await resolveCname(site.hostname);
      assert.ok(cnames.some(value=>value.replace(/\.$/,'').toLowerCase()==='samobrienolinger.github.io'),JSON.stringify(cnames));
    });
    await check(site.hostname+' valid HTTPS and HTML response', async()=>{
      const response=await request(site.base);
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-type')||'',/text\/html/);
      assert.match(await response.text(),/<html[\s>]/i);
    });
    await check(site.hostname+' HTTP to HTTPS redirect', async()=>{
      const response=await request(site.base.replace('https:','http:'));
      assert.ok(redirects.includes(response.status),'HTTP '+response.status);
      const target=new URL(response.headers.get('location'),site.base);
      assert.equal(target.href,site.base);
    });
    for (const route of ['',site.routes[1]]) {
      await check(site.hostname+' legacy route '+(route||'/'), async()=>{
        const old=new URL(site.project+'/'+route,pages);
        const first=await request(old);
        assert.ok(redirects.includes(first.status),'Legacy HTTP '+first.status);
        const final=await request(old,'follow');
        assert.equal(final.status,200);
        assert.equal(final.url,new URL(route,site.base).href);
      });
    }
  }
  await check('published portfolio canonical and five permanent project links', async()=>{
    const response=await request('https://www.'+domain+'/');
    assert.equal(response.status,200);
    const html=await response.text();
    assert.ok(html.includes('<link rel="canonical" href="https://www.'+domain+'/">'),'Published canonical tag is missing');
    for(const site of sites.filter(site=>site.host!=='www')) {
      assert.ok(html.includes('href="'+site.base+'"'),site.hostname+' permanent portfolio link missing');
    }
  });
  await check('published Know Yellowknife canonical and consent module', async()=>{
    const base='https://know-yellowknife.'+domain+'/';
    const response=await request(base);
    assert.equal(response.status,200);
    assert.ok((await response.text()).includes('<link rel="canonical" href="'+base+'">'));
    const shared=await request(new URL('assets/js/main.js',base).href);
    assert.equal(shared.status,200);
    assert.match(await shared.text(),/import\s+['"]\.\/privacy\.js/);
    const consent=await request(new URL('assets/js/privacy.js',base).href);
    assert.equal(consent.status,200);
    assert.match(await consent.text(),/Reject optional/);
  });
  for(const protocol of ['http:','https:']) {
    await check(protocol+' root 301 with path and query preserved',async()=>{
      const source=protocol+'//'+domain+'/case-studies/stopped-both-sides.html?domain-audit=1';
      const response=await request(source);
      assert.equal(response.status,301);
      assert.equal(new URL(response.headers.get('location'),source).href,'https://www.'+domain+'/case-studies/stopped-both-sides.html?domain-audit=1');
    });
  }
}
async function browserAudit() {
  assert.ok(['chromium','firefox','webkit'].includes(mode),'Unsupported audit browser');
  const playwright=await import('playwright');
  const browser=await playwright[mode].launch({headless:true});
  await mkdir('live-domain-evidence',{recursive:true});
  try {
    for(const site of sites) {
      for(const width of [1440,390]) {
        const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:false});
        try {
          for (const route of site.routes) {
            await check(mode+' '+site.hostname+' '+width+'px '+(route||'/'),async()=>{
              const page=await context.newPage();
              const errors=[];
              page.on('pageerror', error=>errors.push('JavaScript: '+error.message));
              page.on('response',response=>{
                const kind=response.request().resourceType();
                if(new URL(response.url()).origin===new URL(site.base).origin&&['script','stylesheet','image','font'].includes(kind)&&response.status()>=400) errors.push('HTTP '+response.status()+' '+response.url());
              });
              page.on('requestfailed',request=>{
                if(new URL(request.url()).origin===new URL(site.base).origin&&['script','stylesheet','image','font'].includes(request.resourceType())&&!/aborted|cancelled/i.test(request.failure()?.errorText||'')) errors.push('Asset failed '+request.url());
              });
              try{
                const res=await page.goto(new URL(route,site.base).href,{waitUntil:'domcontentloaded',timeout:25000});
                assert.ok(res?.ok(),'Document HTTP '+res?.status());
                assert.equal(new URL(page.url()).origin,new URL(site.base).origin);
                await page.waitForFunction(name=>document.body && document.body.innerText.trim().length>60 && (document.title+' '+document.body.innerText).toLowerCase().includes(name.toLowerCase()),site.name,{timeout:15000});
                await page.waitForLoadState('load',{timeout:15000});
                const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.scrollingElement.scrollWidth,broken:[...document.images].filter(img=>img.complete && !img.naturalWidth && img.getBoundingClientRect().width>0 && img.getBoundingClientRect().height>0).map(img=>img.currentSrc||img.src)}));
                assert.ok(geometry.scroll<=geometry.width+2,JSON.stringify(geometry));
                assert.deepEqual(geometry.broken,[],'Broken visible images');
                assert.deepEqual(errors,[],'Same-origin asset or JavaScript errors');
              } catch(error) {
                const name=[mode,site.host,width,site.routes.indexOf(route)].join('-');
                await page.screenshot({path:'live-domain-evidence/'+name+'.png',timeout:5000}).catch(()=>{});
                throw error;
              } finally {await page.close();}
            });
          }
        } finally {await context.close();}
      }
    }
    await check(mode+' Know Yellowknife privacy rejection and quiz without optional storage',async()=>{
      const base='https://know-yellowknife.'+domain+'/';
      const context=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:false});
      try{
        const page=await context.newPage();
        const response=await page.goto(base,{waitUntil:'domcontentloaded'});
        assert.ok(response?.ok());
        const banner=page.locator('#site-privacy-banner');
        await banner.waitFor({state:'visible',timeout:15000});
        await banner.getByRole('button',{name:'Reject optional',exact:true}).click();
        await banner.waitFor({state:'hidden'});
        const choice=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('know-yellowknife:privacy:v1')));
        assert.equal((await choice()).preferences,false);
        assert.equal((await choice()).translation,false);
        await page.goto(new URL('quiz.html',base).href);
        await page.locator('#start-quiz').click();
        await page.locator('#question-panel').waitFor({state:'visible'});
        assert.ok((await page.locator('#question-text').innerText()).trim().length>0);
        assert.equal(await page.evaluate(()=>localStorage.getItem('kykQuizHighScore')),null);
        assert.equal((await choice()).preferences,false);
      }finally{await context.close();}
    });
  } finally {await browser.close();}
}
if(mode==='network') await network(); else await browserAudit();
console.log('AUDIT SUMMARY '+JSON.stringify({mode,failures}));
if(failures.length) process.exitCode=1;
