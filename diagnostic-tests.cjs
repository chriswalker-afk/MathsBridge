const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),code=html.split('<script>')[1].split('</script>')[0];
new vm.Script(code);
for(const [name,file] of [['ENGINE','src/diagnostic-engine.js'],['UI','src/diagnostic-ui.js']]){
 const inline=code.split('// BEGIN DIAGNOSTIC '+name+'\n')[1].split('\n// END DIAGNOSTIC '+name)[0];
 assert.equal(inline,fs.readFileSync(file,'utf8'),name+' standalone source drift');
}
const suite=String.raw`
const must=(ok,detail)=>{if(!ok)throw Error(detail)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const copy=s=>JSON.parse(JSON.stringify(s));
const day='2026-12-11';
const expected={
 N01:[],N02:['N01'],N03:['N02'],N04:[],N05:['N04'],N06:['N02','N03','N04'],N07:['N02','N03','N05'],N09:['N01'],N10:['N03','N09'],N11:['N04','N05','N09'],N12:['N03','N04','N05'],N13:['N04','N05'],N16:['N13'],N17:['N04'],N18:['N17'],
 F01:['N02'],F02:['F01','N03'],F04:['F01','N07'],F05:['N05'],F06:['F05','N04','N05'],F07:['F06','N13'],F10:['F06','N13'],F11:['F10','F07','N03'],F12:['F05','N05','N04'],F16:['F01','F05','F04'],F17:['F16','F06','N04'],
 A01:['N04','N12'],A03:['A01','N10'],A05:['N03','N04','N05'],A06:['A01','A05','N10'],A08:['A01','N11','N06']
};
must(Object.keys(diagCatalog).length===31,'catalog size');
for(let [id,deps] of Object.entries(expected))must(eq(diagCatalog[id].deps.slice().sort(),deps.slice().sort()),'matrix edge '+id);
let mapped=0,vis=new Set(),stack=new Set();
function dfs(id){must(!stack.has(id),'cycle '+id);if(vis.has(id))return;must(diagOwn(diagCatalog,id),'unknown '+id);stack.add(id);for(let d of diagCatalog[id].deps)dfs(d);stack.delete(id);vis.add(id)}
for(let id of Object.keys(diagCatalog))dfs(id);
for(let m of modules){
 const specs=Object.values(diagCatalog).filter(s=>s.module===m.id),owned=specs.flatMap(s=>s.variants);
 must(eq(specs.map(s=>s.id).sort(),m.ids.split(' · ').sort()),'module mapping '+m.id);
 must(owned.length===variantCount(m)&&new Set(owned).size===owned.length&&owned.every(v=>v>=0&&v<variantCount(m)),'variant ownership '+m.id);
 for(let s of specs)must(s.screen.length&&s.screen.every(v=>s.variants.includes(v)),'screen mapping '+s.id);
 mapped+=owned.length;
}
const scenarios=[
 {name:'all ready',mode:'broad',bad:[]},
 {name:'single fundamental gap',mode:'broad',bad:['N04','N05','N07','F06','F11','F17','A06']},
 {name:'multiple gaps',mode:'broad',bad:['N02','N10','F06','F11','A08','N18']},
 {name:'all skipped',mode:'broad',skip:true},
 {name:'common denominator gap',mode:'target',goal:'F11',bad:['F10','F11']},
 {name:'equivalence chain',mode:'target',goal:'F11',bad:['F06','F07','F10','F11'],follow:true},
 {name:'signed arithmetic gap',mode:'target',goal:'A06',bad:['A06','N10']},
 {name:'equality gap',mode:'target',goal:'A06',bad:['A06','A05'],follow:true},
 {name:'contradictory',mode:'target',goal:'N04',mixed:true},
 {name:'budget exhaustion',mode:'broad',skip:true,follow:true}
];
let simulations=0,attempts=0,followups=0;
function simulate(profile,seed,prior={}){
 const s=diagNew(profile.mode,profile.goal||null,seed,day,prior),prompts=new Set(),ids=new Set(),count={};
 do{
  let item;
  while((item=diagNext(s))){
   must(!ids.has(item.id)&&!prompts.has(item.q.prompt),'repeated item '+profile.name);
   must(!s.excluded.includes(item.q.prompt),'repeated old mastery question');
   must(diagClosure(diagGoals(s)).known.has(item.skill),'irrelevant probe');
   ids.add(item.id);prompts.add(item.q.prompt);
   const previous=count[item.skill]||0;count[item.skill]=previous+1;
   must(count[item.skill]<=3,'overprobe');
   let wrong=(profile.bad||[]).includes(item.skill)||(profile.mixed&&previous===0);
   const input=wrong?'99999999':item.q.answer;
   must(profile.skip||!wrong||!check(item.q,input),'invalid simulated wrong answer');
   diagAppend(s,item.id,input,!!profile.skip,day);attempts++;
   must(s.events.length<=diagBudget(s),'budget exceeded');
  }
  if(profile.follow&&diagCanFollowup(s)){diagFollowup(s);followups++;continue}
  break;
 }while(true);
 const report=diagReview(s,prior);
 must(s.events.length<=diagInitialBudget(s)+12*s.followups.length,'block limit');
 must(!report.pending,'not terminated');
 must(Object.values(report.rows).every(r=>['not checked','developing','needs learning','provisionally ready'].includes(r.state)),'screen assigned mastery');
 for(let r of Object.values(report.rows)){
  if(r.state==='provisionally ready')must(r.events.length>=2&&r.events.every(e=>e.outcome==='correct'),'false readiness');
  if(r.state==='not checked')must(!r.events.length,'unchecked evidence');
 }
 const order=report.pathway.map(p=>p.id);
 for(let p of report.pathway){
  must(p.actionable===(p.waiting.length===0),'actionable consistency');
  must(report.rows[p.id].bad&&!report.rows[p.id].resolved,'unobserved skill assigned');
  for(let d of diagCatalog[p.id].deps)if(order.includes(d))must(order.indexOf(d)<order.indexOf(p.id),'dependency order');
  if(p.actionable)must(diagCatalog[p.id].deps.every(d=>report.rows[d].ready),'actionable despite unknown prerequisite');
 }
 must(eq(diagValid(copy(s),day),s),'session replay mismatch');
 simulations++;return {s,report};
}
for(let seed=0;seed<64;seed++)for(let profile of scenarios){
 const {s,report}=simulate(profile,seed*104729+7),order=report.pathway.map(x=>x.id);
 if(profile.name==='all ready')must(s.events.length===22&&report.pathway.length===0&&report.notChecked.length===20,'all-ready frontier');
 if(profile.name==='common denominator gap')must(eq(order,['F10','F11'])&&report.pathway[0].actionable&&!report.pathway[1].actionable,'expected F10 -> F11');
 if(profile.name==='equivalence chain')must(eq(order,['F06','F07','F10','F11'])&&report.pathway[0].actionable,'expected equivalence route');
 if(profile.name==='signed arithmetic gap')must(eq(order,['N10','A06'])&&report.pathway[0].actionable,'expected signed -> equation');
 if(profile.name==='equality gap')must(eq(order,['A05','A06'])&&report.pathway[0].actionable,'expected equality -> equation');
 if(profile.name==='contradictory')must(s.events.length===3&&report.rows.N04.state==='developing'&&report.rows.N04.bad,'mixed answers not ready');
 if(profile.name==='all skipped')must(s.events.length===30&&report.budgetReached&&report.canFollowup,'bounded skip case');
}
for(let id of Object.keys(diagCatalog))for(let seed=0;seed<4;seed++){
 const {s,report}=simulate({name:'focused ready '+id,mode:'target',goal:id,bad:[]},seed);
 must(s.events.length===2&&report.rows[id].state==='provisionally ready','target ready '+id);
}
const {report:splitReport}=simulate({name:'combined split',mode:'target',goal:'N05',bad:['N05']},55);
must(splitReport.rows.N04.state==='provisionally ready'&&splitReport.rows.N05.state==='needs learning','multiplication cannot certify division');
const known=simulate({name:'unsupported edge',mode:'target',goal:'F11',bad:['F10','F11']},3);
const synthetic={...diagCatalog,F10:{...diagCatalog.F10,deps:[...diagCatalog.F10.deps,'N08']}};
const syntheticReview=diagReview(known.s,{},synthetic);
must(syntheticReview.missing.includes('N08')&&!syntheticReview.pathway.find(x=>x.id==='F10').actionable,'unsupported prerequisite cannot be ignored');
const old={status:'Secure',date:'2026-12-10',standard:2,prompts:Array.from({length:5},(_,i)=>'old prompt '+i)};
const mastery={facts:old},conflict=simulate({name:'prior mastery conflict',mode:'target',goal:'N04',bad:['N04']},5,mastery);
must(conflict.report.rows.N04.conflict&&mastery.facts.status==='Secure'&&conflict.report.pathway.length===1,'prior mastery conflict');
const updated={status:'Secure',date:day,standard:2,prompts:Array.from({length:6},(_,i)=>'fresh prompt '+i)};
diagMarkMastery(conflict.s,'facts',updated,'Mastery');
const resolved=diagReview(conflict.s,{facts:updated});
must(resolved.rows.N04.resolved&&resolved.pathway.length===0,'mastery resolves observed gap');
must(diagReview(conflict.s,{facts:{...updated,status:'Developing'}}).pathway.length===1,'downgrade reopens gap');
must(eq(diagValid(copy(conflict.s),day),conflict.s),'reassessment replay');
let pending=diagNew('target','A06',90,day),first=diagNext(pending);
diagAppend(pending,first.id,first.q.answer,false,day);
must(diagNext(diagValid(copy(pending),day)).id===diagNext(pending).id,'resume pending item');
const oldPrompt=diagNext(pending).q.prompt,excluded=diagNew('target','A06',90,day,{onestep:{...old,prompts:[first.q.prompt,oldPrompt]}});
must(!excluded.excluded.includes(diagNext(excluded).q.prompt),'exclude prior prompts');
const badCases=[
 x=>x.version=99,x=>x.matrix='wrong',x=>x.goal='N08',x=>x.seed=-1,x=>x.date='2026-02-30',
 x=>x.events[0].outcome='incorrect',x=>x.events[0].id='A06:0:99:1',x=>x.events.push(copy(x.events[0])),
 x=>x.events[0].response='<script>bad</script>',x=>x.events[0].date='2026-12-12',x=>x.followups=[12],
 x=>x.excluded=['same','same'],x=>x.prior.bad={status:'Secure',date:day}
];
for(let mutate of badCases){const bad=copy(pending);mutate(bad);let rejected=false;try{diagValid(bad,day)}catch{rejected=true}must(rejected,'accepted corrupt session')}
let duplicate=false;try{diagAppend(pending,first.id,first.q.answer,false,day)}catch{duplicate=true}must(duplicate,'duplicate submission accepted');
({simulations,attempts,followups,mapped,skills:Object.keys(diagCatalog).length,edges:Object.values(expected).reduce((n,d)=>n+d.length,0),corruptionCases:badCases.length})
`;
const result=vm.runInNewContext(code.split('const key=')[0]+suite);
assert.equal(result.skills,31);assert.equal(result.simulations,767);
console.log(JSON.stringify(result));
