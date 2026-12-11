const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const http=require('node:http');
const allViewports=[[1920,1080],[1366,768],[1024,768],[768,1024],[390,844]];
const viewports=process.env.VIEWPORT?allViewports.filter(([w,h])=>w+'x'+h===process.env.VIEWPORT):allViewports;
assert.ok(viewports.length,'Invalid VIEWPORT');
const inheritedIds=['facts','signed','equiv','fractions','collect','expand','place','wholeadd','wholemul','signedorder','priority','factors','fractionmeaning','simplifyfrac','commonfrac','notation'];
const ids=[...inheritedIds,'wholediv','hcflcm','powersroots','decimalplace','decimaladd','decimaldiv','fractionamount','fractodecimal','fdp','equality','onestep'];
const diagnostics={facts:4,signed:4,place:4,factors:3,notation:3,wholediv:3,powersroots:4,decimalplace:3,fdp:3,equality:3,onestep:4};
const masteryCounts={facts:7,signed:17,place:8,powersroots:8,decimalplace:8,fdp:7,equality:7,onestep:9};
const out=path.resolve('evidence');fs.mkdirSync(out,{recursive:true});
const report=[];
async function layout(page,label){
 const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,main:document.querySelector('main').getBoundingClientRect().width,images:[...document.querySelectorAll('svg')].every(el=>el.getBoundingClientRect().width>0)}));
 assert.ok(g.scroll<=g.width+1,label+' overflow '+JSON.stringify(g));assert.ok(g.images,label+' invisible diagram');
}
async function shot(page,dir,name){
 await page.evaluate(()=>scrollTo(0,0));await layout(page,name);await page.screenshot({path:path.join(dir,name+'.png'),fullPage:false,animations:'disabled'});
 const tall=await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+2);
 if(tall||inheritedIds.some(id=>name.startsWith(id+'-'))||name.includes('library'))await page.screenshot({path:path.join(dir,name+'-full.png'),fullPage:true,animations:'disabled'});
}
async function open(page,id){
 await page.locator('#cards .card[data-module="'+id+'"]').getByRole('button',{name:'Open module'}).click();
}
async function answer(page,wrong=false,skip=false){
 const expected=await page.evaluate(()=>({answer:qs[idx].answer,prompt:qs[idx].prompt,phase,idx,wrong:qs[idx].wrong&&!check(qs[idx],qs[idx].wrong)?qs[idx].wrong:null,feedback:qs[idx].feedback}));
 if(skip)await page.locator('#skip').click();else{await page.locator('#answer').fill(wrong?(expected.wrong||'99999999'):expected.answer);await page.getByRole('button',{name:'Check answer'}).click()}
 const f=await page.locator('#feedback').innerText();assert.equal(f.startsWith('Correct.'),!wrong&&!skip,expected.prompt+' '+f);
 if(wrong&&!skip&&expected.wrong&&expected.feedback)assert.ok(f.startsWith(expected.feedback),expected.prompt+' targeted feedback: '+f);
 // Duplicate submissions must be blocked once marked.
 assert.ok(await page.locator('#answer').isDisabled());
 await page.locator('#next').click();
 return expected;
}
async function complete(page,{oneError=false,skipFirst=false,phaseName}={}){
 let seen=new Set(),count=0,limit=30;
 while(await page.locator('#answer').count()){
  const meta=await page.evaluate(()=>({prompt:qs[idx].prompt,phase,idx}));
  if(phaseName)assert.equal(meta.phase,phaseName);
  assert.ok(!seen.has(meta.prompt),'Duplicate question in session '+meta.prompt);seen.add(meta.prompt);
  await answer(page,oneError&&count===0,skipFirst&&count===0);
  count++;assert.ok(count<=limit,'loop exceeded limit');
 }
 return {count,seen};
}
async function run(){
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync('index.html'))});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true});
 try{
  for(const [width,height] of viewports){
   const name=width+'x'+height,dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:true});
   await context.addInitScript(({width,height})=>{let state=(width*65537+height)>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}}, {width,height});
   const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(new Date('2026-12-11T10:00:00Z'));
   await page.goto(url);
   await shot(page,dir,'00-library');
   assert.equal(await page.locator('#cards .card').count(),ids.length);
   assert.equal(await page.locator('#cards .domain').count(),3);
   await open(page,'fractions');assert.match(await page.locator('#recommend').innerText(),/Finding common denominators/);await page.locator('#recommend').getByRole('button',{name:/Review Finding common denominators/}).click();assert.equal(await page.locator('h1').innerText(),'Finding common denominators');await page.locator('#home').click();
   await open(page,'fractodecimal');await page.locator('#recommend').getByRole('button',{name:/Review Dividing decimals by whole numbers/}).click();assert.equal(await page.locator('h1').innerText(),'Dividing decimals by whole numbers');await page.locator('#home').click();
   for(const id of ids){
    await open(page,id);
    assert.ok(await page.locator('#retain').isDisabled());
    await page.locator('#screen').click();
    assert.ok(await page.locator('#hint').isHidden());
    const diagnostic=await complete(page,{skipFirst:true,phaseName:'Diagnostic'});
    assert.equal(diagnostic.count,diagnostics[id]||2);
    assert.match(await page.locator('article').innerText(),/Developing|Learning/);
    await page.locator('#learn').click();
    assert.equal(await page.locator('.diagram svg').count(),1);
    await shot(page,dir,id+'-learn');
    await page.locator('#go').click();
    assert.match(await page.locator('.guide').innerText(),/Complete the last step/i);
    await shot(page,dir,id+'-guided');
    await answer(page);assert.match(await page.locator('.guide').innerText(),/Use the first step/i);
    await answer(page);assert.equal(await page.locator('.guide').count(),0);
    await page.locator('#hint').click();assert.ok((await page.locator('#feedback').innerText()).length>0);
    await complete(page,{phaseName:'Guided practice'});
    await page.locator('#master').click();
    assert.ok(await page.locator('#hint').isHidden());assert.equal(await page.locator('.guide').count(),0);
    await shot(page,dir,id+'-mastery');
    const mastery=await complete(page,{oneError:true,phaseName:'Mastery'});
    assert.equal(mastery.count,masteryCounts[id]||6);
    assert.match(await page.locator('article').innerText(),/Skill secure/);
    await page.locator('#back').click();assert.ok(await page.locator('#retain').isDisabled());
    await page.locator('#home').click();
    report.push({viewport:name,module:id,diagnostic:diagnostic.count,mastery:mastery.count,retention:'pending'});
   }
   await shot(page,dir,'99-secure-library');
   await page.reload();
   assert.equal(await page.locator('.state').filter({hasText:'Secure'}).count(),ids.length);
   const downloadPromise=page.waitForEvent('download');await page.locator('#export').click();
   const dl=await downloadPromise,exportFile=path.join(dir,'progress.json');await dl.saveAs(exportFile);
   const data=JSON.parse(fs.readFileSync(exportFile,'utf8'));assert.equal(Object.keys(data.progress).length,ids.length);
   // Import into a clean local store, then re-read after reload.
   await page.evaluate(()=>localStorage.clear());await page.reload();
   assert.equal(await page.locator('.state').filter({hasText:'Not yet checked'}).count(),ids.length);
   const inheritedExport={version:data.version,progress:Object.fromEntries(Object.entries(data.progress).filter(([id])=>inheritedIds.includes(id)))};
   await page.locator('#import').setInputFiles({name:'pr02-progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(inheritedExport))});
   await page.waitForFunction(n=>[...document.querySelectorAll('.state')].filter(x=>x.textContent==='Secure').length===n,inheritedIds.length);
   assert.equal(await page.locator('.state').filter({hasText:'Not yet checked'}).count(),ids.length-inheritedIds.length);
   await page.locator('#import').setInputFiles(exportFile);
   await page.waitForFunction(n=>document.querySelectorAll('.state').length===n&&[...document.querySelectorAll('.state')].every(x=>x.textContent==='Secure'),ids.length);
   await page.reload();assert.equal(await page.locator('.state').filter({hasText:'Secure'}).count(),ids.length);
   // Bad imports preserve previous state.
   await page.locator('#import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":99}')});
   await page.waitForFunction(()=>document.getElementById('notice')?.textContent.includes('not a valid'));
   assert.equal(await page.locator('.state').filter({hasText:'Secure'}).count(),ids.length);
   await page.clock.setFixedTime(new Date('2026-12-13T10:00:00Z'));
   for(const id of ids){
    await open(page,id);assert.ok(await page.locator('#retain').isEnabled());await page.locator('#retain').click();
    const ret=await complete(page,{phaseName:'Retrieval'});
    assert.equal(ret.count,3);assert.match(await page.locator('article').innerText(),/Retained/);
    for(const q of ret.seen)assert.ok(!data.progress[id].prompts.includes(q),'retrieval repeated mastery prompt '+q);
    report.find(x=>x.viewport===name&&x.module===id).retention='passed';
    await page.locator('#back').click();assert.ok(await page.locator('#retain').isDisabled());await page.locator('#home').click();
   }
   await shot(page,dir,'100-retained-library');await page.reload();
   assert.equal(await page.locator('.state').filter({hasText:'Retained'}).count(),ids.length);
   await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
   await open(page,'facts');await page.locator('#retain').click();await complete(page,{oneError:true,phaseName:'Retrieval'});
   assert.match(await page.locator('article').innerText(),/Developing/);
   assert.deepEqual(errors,[],'browser exceptions '+name);
   await context.close();console.log('PASS '+name);
  }
 }finally{await browser.close();server.close();fs.writeFileSync(path.join(out,'journeys.json'),JSON.stringify(report,null,2))}
 assert.equal(report.length,ids.length*viewports.length);assert.equal(report.filter(x=>inheritedIds.includes(x.module)).length,inheritedIds.length*viewports.length);assert.ok(report.every(x=>x.retention==='passed'));
 console.log('Passed '+report.length+' complete journeys; '+viewports.length+' viewports; persistence, export/import, mastery rechecks, prerequisite navigation and later retrieval.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
