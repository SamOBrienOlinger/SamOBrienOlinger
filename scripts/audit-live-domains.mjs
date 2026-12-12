// Read-only production smoke tests. Never deploy or change DNS from this audit.
import assert from 'node:assert/strict';
import { resolveCname } from 'node:dns/promises';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const domain = 'socialfabricsoftware.com';
const pages = 'https://samobrienolinger.github.io/';
const sites = [
  { host:'www', project:'SamOBrienOlinger', name:'Social Fabric Software', routes:['', 'case-studies/stopped-both-sides.html'] },
  { host:'stopped-both-sides', project:'stopped-both-sides', name:'Stopped: Both Sides', routes:['', 'garda/', 'privacy.html'] },
  { host:'journeystoireland', project:'Journeys-to-Ireland', name:'Journeys to Ireland', routes:['', 'resources/?lang=en', 'explanations/?character=elena&stage=3&lang=en'] },
  { host:'saggart-citywest-together', project:'saggart-and-citywest-together', name:'Saggart', routes:['', 'gallery.html', 'citywest-supports.html'] },
  { host:'spoodlespace', project:'spoodle-space-pp5', name:'SpoodleSpace', cname:'floral-catfish-2t0yczsc1akc29yonuekt631.herokudns.com', preview:true, routes:['', 'my-dog/', 'privacy.html'] },
  { host:'know-yellowknife', project:'know-yellowknife', name:'Know Yellowknife', routes:['', 'learn.html', 'quiz.html'] },
].map(site => ({...site, hostname:site.host+'.'+domain, base:'https://'+site.host+'.'+domain+'/'}));
// SpoodleSpace's documented cutover deliberately preserves the static Pages preview.
 // Source: spoodle-space-pp5/docs/production-cutover.md at a1596df4922b83966bb304c14abce320ca9aa168.
const previewBase = new URL('spoodle-space-pp5/',pages).href;
const portfolioBase = 'https://www.'+domain+'/';
const wordmarkPages = [
  '', 'creative-preview.html', 'case-studies/journeys-to-ireland.html',
  'case-studies/saggart-citywest.html', 'case-studies/spoodlespace.html',
  'case-studies/stopped-both-sides.html'
];
const wordmarkAssets = Object.fromEntries(['light','dark'].map(theme=>[
  theme,'assets/profile/ui/social-fabric-wordmark-'+theme+'.svg'
]));
const wordmarkColors = {
  light: ['#152b46','#294e71','#355c7d'],
  dark: ['#edf4ff','#b7d5ed','#7fa8c9']
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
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
    const expectedCname=site.cname||'samobrienolinger.github.io';
    await check(site.hostname+' intended '+(site.preview?'Heroku':'Pages')+' CNAME', async()=>{
      const cnames=await resolveCname(site.hostname);
      assert.ok(cnames.some(value=>value.replace(/\.$/,'').toLowerCase()===expectedCname),JSON.stringify(cnames));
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
      await check(site.hostname+' '+(site.preview?'separate preview route ':'legacy route ')+(route||'/'), async()=>{
        const old=new URL(site.project+'/'+route,pages);
        const first=await request(old);
        if(site.preview){
          assert.equal(first.status,200,'Expected the separate static preview, not a production redirect');
          assert.match(first.headers.get('content-type')||'',/text\/html/);
          assert.match(await first.text(),/<html[\s>]/i);
        }else{
          assert.ok(redirects.includes(first.status),'Legacy HTTP '+first.status);
          const final=await request(old,'follow');
          assert.equal(final.status,200);
          assert.equal(final.url,new URL(route,site.base).href);
        }
      });
    }
  }
  await check('SpoodleSpace separate preview deployment manifest',async()=>{
    const response=await request(new URL('preview-version.json',previewBase).href);
    assert.equal(response.status,200);
    assert.match((await response.json()).commit,/^[0-9a-f]{40}$/i);
  });
  await check('published portfolio canonical and five permanent project links', async()=>{
    const response=await request('https://www.'+domain+'/');
    assert.equal(response.status,200);
    const html=await response.text();
    assert.ok(html.includes('<link rel="canonical" href="https://www.'+domain+'/">'),'Published canonical tag is missing');
    for(const site of sites.filter(site=>site.host!=='www')) {
      assert.ok(html.includes('href="'+site.base+'"'),site.hostname+' permanent portfolio link missing');
    }
  });
  // Validate the actual published bytes, not just HTTP success or the local source.
  for (const [theme, asset] of Object.entries(wordmarkAssets)) {
    await check('published portfolio approved '+theme+' SVG matches tested revision', async()=>{
      const expected=await readFile(new URL('../'+asset,import.meta.url));
      const response=await request(new URL(asset,portfolioBase).href);
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-type')||'',/image\/svg\+xml/i);
      const actual=Buffer.from(await response.arrayBuffer());
      assert.equal(sha256(actual),sha256(expected),'Published SVG differs from approved source');
    });
  }
  for(const route of wordmarkPages) {
    await check('published navbar wordmark and footer markup '+(route||'/'), async()=>{
      const response=await request(new URL(route,portfolioBase).href);
      assert.equal(response.status,200);
      const html=await response.text();
      const headers=html.match(/<header\b[\s\S]*?<\/header>/gi)||[];
      const header=headers.find(value=>value.includes('class="brand brand--wordmark"'));
      assert.ok(header,'Navbar wordmark is not published');
      const footers=html.match(/<footer\b[\s\S]*?<\/footer>/gi)||[];
      const footer=footers.find(value=>value.includes('class="footer-credit"'));
      assert.ok(footer,'Portfolio copyright footer is missing');
      for(const [theme,asset] of Object.entries(wordmarkAssets)) {
        const relative=(route.startsWith('case-studies/')?'../':'')+asset;
        assert.ok(header.includes('src="'+relative+'"'),'Missing navbar asset '+relative);
        assert.ok(header.includes('class="brand-wordmark-'+theme+'"'),'Missing '+theme+' navbar variant');
        assert.ok(footers.every(value=>!value.includes(asset)),'Wordmark still present in footer');
      }
      assert.ok(!/Sam Tim Solutions/i.test(header+footer),'Legacy branding in header or footer');
      assert.match(footer,/Sam O’Brien-Olinger/);
    });
  }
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
    // The production and design-preview surfaces intentionally have different behavior.
    // These checks remain read-only: do not log in, send credentials or submit forms.
    for(const width of [1440,390]) {
      await check(mode+' SpoodleSpace preview isolation '+width+'px',async()=>{
        const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:false});
        try {
          const page=await context.newPage();
          const apiRequests=[];
          page.on('request',req=>{
            const url=new URL(req.url());
            if(/(^|\/)api(\/|$)/.test(url.pathname)||/spoodlespace\.herokuapp\.com$/.test(url.hostname))apiRequests.push(req.method()+' '+url.origin+url.pathname);
          });
          for(const route of ['', 'my-dog/', 'signin/']) {
            const target=new URL(route,previewBase).href;
            const response=await page.goto(target,{waitUntil:'load',timeout:25000});
            assert.ok(response?.ok(),'Preview HTTP '+response?.status());
            assert.equal(page.url(),target);
            await page.getByText('Design preview.',{exact:true}).waitFor({state:'visible',timeout:15000});
            if(route==='my-dog/')await page.getByText('3 sample records',{exact:true}).waitFor({state:'visible',timeout:10000});
            if(route==='signin/'){
              await page.getByRole('heading',{name:'Accounts are unavailable in this preview',exact:true}).waitFor({state:'visible',timeout:10000});
              assert.equal(await page.locator('input[type="password"]').count(),0,'Preview must not collect passwords');
            }
          }
          assert.deepEqual(apiRequests,[],'Static preview transmitted API requests');
        }finally{await context.close();}
      });
      await check(mode+' SpoodleSpace production is not a static preview '+width+'px',async()=>{
        const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:false});
        try{
          const page=await context.newPage();
          const response=await page.goto('https://spoodlespace.'+domain+'/',{waitUntil:'load',timeout:25000});
          assert.ok(response?.ok());
          await page.waitForFunction(()=>document.body.innerText.trim().length>60,{},{timeout:15000});
          assert.equal(await page.getByText('Design preview.',{exact:true}).count(),0,'Production is serving the static preview');
        }finally{await context.close();}
      });
    }
    // Verify the published navbar at wide desktop, narrow desktop and mobile widths in both themes.
    // Use fresh contexts to avoid saved preferences masking theme selection.
    for(const width of [1440,1024,390]) {
      for(const theme of ['light','dark']) {
        const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,ignoreHTTPSErrors:false});
        try {
          for(const [index,route] of wordmarkPages.entries()) {
            await check(mode+' portfolio navbar '+(route||'/')+' '+width+'px '+theme,async()=>{
              const page=await context.newPage();
              const screenshot='live-domain-evidence/'+mode+'-navbar-'+index+'-'+width+'-'+theme+'.png';
              try {
                const response=await page.goto(new URL(route,portfolioBase).href,{waitUntil:'domcontentloaded'});
                assert.ok(response?.ok(),'Document HTTP '+response?.status());
                assert.equal(new URL(page.url()).origin,new URL(portfolioBase).origin);
                await page.waitForFunction(value=>document.documentElement.dataset.theme===value,theme,{timeout:10000});
                const header=page.locator('.site-header');
                assert.equal(await header.count(),1,'Expected one site header');
                const brand=header.locator('.brand--wordmark');
                assert.equal(await brand.count(),1,'Expected one navbar brand link');
                assert.equal(await header.getByRole('link',{name:/Social Fabric Software/}).count(),1,'Expected accessible brand link');
                assert.equal(await brand.getAttribute('href'),route.startsWith('case-studies/')?'../index.html#top':'#top');
                const footer=page.locator('footer').filter({has:page.locator('.footer-credit')});
                assert.equal(await footer.count(),1,'Expected one copyright footer');
                assert.equal(await page.locator('footer img[src*="social-fabric-wordmark"]').count(),0,'Wordmark still present in footer');
                const credit=await footer.locator('.footer-credit').innerText();
                assert.match(credit,/Sam O’Brien-Olinger/);
                assert.ok(!/Sam Tim Solutions/i.test(await header.innerText()+' '+await footer.innerText()),'Legacy branding in header or footer');
                const visibleMode=theme;
                const visible=brand.locator('.brand-wordmark-'+visibleMode);
                const hidden=brand.locator('.brand-wordmark-'+(visibleMode==='dark'?'light':'dark'));
                // Evaluate the settled rendered page, not an intermediate stylesheet/theme state.
                await page.waitForLoadState('load',{timeout:15000});
                await page.evaluate(async()=>{await (window.portfolioFontReady||document.fonts.ready);});
                assert.equal(await hidden.count(),1);
                await header.scrollIntoViewIfNeeded();
                await visible.waitFor({state:'visible',timeout:10000});
                await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
                const variants=await brand.locator('img').evaluateAll(images=>images.map(img=>{
                  const bounds=img.getBoundingClientRect();
                  const style=getComputedStyle(img);
                  return {name:img.className,display:style.display,visibility:style.visibility,width:bounds.width,height:bounds.height};
                }));
                assert.equal(variants.length,2,'Expected both source variants');
                assert.deepEqual(variants.filter(v=>v.display!=='none'&&v.visibility!=='hidden'&&v.width>0&&v.height>0).map(v=>v.name),['brand-wordmark-'+visibleMode],'Incorrect visible wordmark variants: '+JSON.stringify(variants));
                assert.ok(!(await hidden.isVisible()),'Both wordmarks visible');
                assert.equal(await visible.getAttribute('alt'),'Social Fabric Software');
                await visible.scrollIntoViewIfNeeded();
                await visible.evaluate(img=>img.decode());
                const evidence=await visible.evaluate(img=>{
                  const bounds=img.getBoundingClientRect();
                  const header=img.closest('.site-header');
                  const link=img.closest('.brand').getBoundingClientRect();
                  const headerBounds=header.getBoundingClientRect();
                  const background=getComputedStyle(header).backgroundColor;
                  const nav=header.querySelector('.site-nav').getBoundingClientRect();
                  return {source:img.currentSrc,width:bounds.width,height:bounds.height,left:bounds.left,
                    right:bounds.right,viewport:document.documentElement.clientWidth,
                    scrollWidth:document.documentElement.scrollWidth,naturalWidth:img.naturalWidth,
                    naturalHeight:img.naturalHeight,background,
                    contained:bounds.left>=link.left-1&&bounds.right<=link.right+1&&bounds.top>=link.top-1&&bounds.bottom<=link.bottom+1
                      &&link.left>=headerBounds.left-1&&link.right<=headerBounds.right+1,
                    sameRow:nav.left>=link.right-1&&Math.min(nav.bottom,link.bottom)>Math.max(nav.top,link.top)};
                });
                assert.equal(evidence.source,new URL(wordmarkAssets[visibleMode],portfolioBase).href);
                assert.ok(evidence.naturalWidth>0&&evidence.naturalHeight>0,'SVG decode failed');
                assert.ok(evidence.width>0&&evidence.height>0&&evidence.left>=-1&&evidence.right<=evidence.viewport+1,JSON.stringify(evidence));
                assert.ok(evidence.scrollWidth<=evidence.viewport+2,'Horizontal overflow');
                assert.ok(Math.abs(evidence.width/evidence.height-evidence.naturalWidth/evidence.naturalHeight)<0.2,'Distorted aspect ratio');
                assert.ok(evidence.contained,'Navbar image or link is not contained');
                if(route===''&&width>=1024)assert.ok(evidence.sameRow,'Desktop navigation must remain alongside the navbar wordmark');
                // WCAG relative luminance calculation for the known approved SVG fills.
                // Logos are exempt from the WCAG text-contrast requirement; 4.5:1
                // is used here as a voluntary brand-quality target.
                const luminance=rgb=>{
                  const linear=rgb.map(n=>{const x=n/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4;});
                  return 0.2126*linear[0]+0.7152*linear[1]+0.0722*linear[2];
                };
                const channels=evidence.background.match(/[\d.]+/g)?.map(Number);
                assert.ok(channels&&channels.length>=3&&(channels.length===3||channels[3]===1),'Expected opaque header background: '+evidence.background);
                const bg=luminance(channels.slice(0,3));
                for(const color of wordmarkColors[visibleMode]) {
                  const fg=luminance(color.slice(1).match(/../g).map(hex=>parseInt(hex,16)));
                  const ratio=(Math.max(bg,fg)+0.05)/(Math.min(bg,fg)+0.05);
                  assert.ok(ratio>=4.5,'Low wordmark contrast: '+color+' vs '+evidence.background+' = '+ratio.toFixed(2));
                }
                await header.screenshot({path:screenshot,timeout:5000});
              }catch(error){
                await page.screenshot({path:screenshot,timeout:5000}).catch(()=>{});
                throw error;
              }finally{await page.close();}
            });
          }
        }finally{await context.close();}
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
