/* PR04. Skill-level matrix graph and diagnostic-only evidence. */
const diagRows={
 N01:['place',[0,1,2,3],[],[0,2],'Order and compare whole numbers'],
 N02:['place',[4,5,6],['N01'],[4,5,6],'Whole-number place value'],
 N03:['wholeadd',[0,1,2,3],['N02'],[0,1,2,3],'Add and subtract whole numbers'],
 N04:['facts',[0,3,4],[],[0],'Multiplication facts'],
 N05:['facts',[1,2,5],['N04'],[1,2],'Division facts'],
 N06:['wholemul',[0,1,2,3],['N02','N03','N04'],[0,2,3],'Multiply whole numbers'],
 N07:['wholediv',[0,1,2,3,4],['N02','N03','N05'],[0,1,2,3,4],'Divide whole numbers'],
 N09:['signedorder',[0,1,2,3],['N01'],[0,2,3],'Order signed numbers'],
 N10:['signed',[0,1,4,5,6,7,14,15],['N03','N09'],[0,1,4,5,6,7],'Add and subtract signed numbers'],
 N11:['signed',[2,3,8,9,10,11,12,13],['N04','N05','N09'],[2,3,9,12,10,13],'Multiply and divide signed numbers'],
 N12:['priority',[0,1,2,3,4],['N03','N04','N05'],[0,1,2,3,4],'Order of operations'],
 N13:['factors',[0,1,2,3],['N04','N05'],[0,2,3,1],'Factors and multiples'],
 N16:['hcflcm',[0,1,2,3],['N13'],[0,1,2,3],'Highest common factor and lowest common multiple'],
 N17:['powersroots',[0,1],['N04'],[0,1],'Squares and cubes'],
 N18:['powersroots',[2,3,4,5,6],['N17'],[2,3,4,5,6],'Square and cube roots'],
 F01:['decimalplace',[0,1,2,3,4,5,6],['N02'],[0,2,4,5,1,3,6],'Decimal place value and ordering'],
 F02:['decimaladd',[0,1,2,3],['F01','N03'],[0,1,2,3],'Add and subtract decimals'],
 F04:['decimaldiv',[0,1,2,3],['F01','N07'],[0,1,2,3],'Divide decimals by whole numbers'],
 F05:['fractionmeaning',[0,1,2,3],['N05'],[0,2,1,3],'Fractions as equal parts'],
 F06:['equiv',[0,1,2,3],['F05','N04','N05'],[0,1,2,3],'Equivalent fractions'],
 F07:['simplifyfrac',[0,1,2,3],['F06','N13'],[0,1,2,3],'Simplify fractions'],
 F10:['commonfrac',[0,1,2],['F06','N13'],[0,1,2],'Common denominators'],
 F11:['fractions',[0,1,2,3],['F10','F07','N03'],[0,2,1,3],'Add and subtract fractions'],
 F12:['fractionamount',[0,1,2,3],['F05','N05','N04'],[0,1,2,3],'Fraction of an amount'],
 F16:['fractodecimal',[0,1,2,3],['F01','F05','F04'],[0,2,1,3],'Fractions as terminating decimals'],
 F17:['fdp',[0,1,2,3,4,5],['F16','F06','N04'],[2,5,0,3,1,4],'Fraction, decimal and percentage equivalence'],
 A01:['notation',[0,1,2,3,4],['N04','N12'],[0,2,4,1,3],'Algebraic notation'],
 A03:['collect',[0,1,2,3,4],['A01','N10'],[0,2,1,3,4],'Collect like terms'],
 A05:['equality',[0,1,2,3,4,5],['N03','N04','N05'],[0,2,1,3,4,5],'Equality and inverse operations'],
 A06:['onestep',[0,1,2,3,4,5,6,7],['A01','A05','N10'],[0,4,2,6,1,5,3,7],'One-step linear equations'],
 A08:['expand',[0,1,2,3],['A01','N11','N06'],[0,3,1,2],'Expand a single bracket']
};
const diagCatalog=Object.fromEntries(Object.entries(diagRows).map(([id,[module,variants,deps,screen,name]])=>[id,{id,module,variants,deps,screen,name}]));
const diagRoots=['N02','N04','N07','N10','N11','N18','F06','F11','F17','A06','A08'];
const diagVersion=1,diagMatrix='KS3-v1.0',diagFullCount=117,diagKey='mathsbridge-diagnostic-v1';
const diagOwn=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
const diagHash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
const diagSignature=p=>p?diagHash(JSON.stringify([p.status,p.date,p.standard,p.prompts||[]])).toString(16):'';
const diagSecure=p=>!!p&&['Secure','Retained'].includes(p.status);
const diagDay=(x,day)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&x<=day&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const diagRecordStatus=p=>p&&['Learning','Developing','Provisionally ready','Secure','Retained'].includes(p.status);
const diagInitialBudget=s=>s.mode==='broad'?30:12;
const diagBudget=s=>diagInitialBudget(s)+12*(s.followups||[]).length;
const diagGoals=s=>s.mode==='broad'?diagRoots:[s.goal];
function diagClosure(roots,catalog=diagCatalog){
 const known=new Set(),missing=new Set();
 function visit(id){if(!diagOwn(catalog,id)){missing.add(id);return}if(known.has(id))return;known.add(id);for(let p of catalog[id].deps)visit(p)}
 for(let id of roots)visit(id);
 return {known,missing};
}
function diagNew(mode,goal,seed,day,progress={}){
 if(!['broad','target'].includes(mode)||(mode==='target'&&!diagOwn(diagCatalog,goal)))throw Error('Unknown diagnostic goal');
 const prior={},excluded=new Set();
 for(let m of modules){const p=progress[m.id];if(diagRecordStatus(p)){prior[m.id]={status:p.status,date:p.date};for(let prompt of p.prompts||[])excluded.add(prompt)}}
 return {version:diagVersion,matrix:diagMatrix,mode,goal:mode==='target'?goal:null,seed:seed>>>0,date:day,prior,excluded:[...excluded],events:[],reassessed:{},followups:[]};
}
function diagItem(id,catalog=diagCatalog){
 const m=/^([NFA]\d\d):(\d{1,2}):(\d{1,2}):(\d{1,2})$/.exec(id);
 if(!m||!diagOwn(catalog,m[1]))return null;
 const [skill,v,a,b]=[m[1],Number(m[2]),Number(m[3]),Number(m[4])],spec=catalog[skill];
 if(a<2||a>12||b<2||b>12||!spec.variants.includes(v)||id!==[skill,v,a,b].join(':'))return null;
 return {id,skill,v,a,b,q:makeQuestion(byId(spec.module),v,a,b)};
}
const diagPools=new Map();
function diagPool(skill,v){
 const poolKey=skill+':'+v;
 if(!diagPools.has(poolKey)){
  const items=new Map();for(let a=2;a<=12;a++)for(let b=2;b<=12;b++){const item=diagItem([skill,v,a,b].join(':'));if(item&&!items.has(item.q.prompt))items.set(item.q.prompt,item)}
  diagPools.set(poolKey,[...items.values()]);
 }
 return diagPools.get(poolKey);
}
function diagObservations(s){
 const by={};for(let e of s.events){const item=diagItem(e.id);if(!item)throw Error('Invalid item');(by[item.skill]||=[]).push({...e,item})}return by;
}
function diagState(events=[]){
 const yes=events.filter(e=>e.outcome==='correct').length,bad=events.length-yes;
 if(!events.length)return 'not checked';
 if(yes>=2&&!bad)return 'provisionally ready';
 if(bad>=2&&!yes)return 'needs learning';
 return 'developing';
}
function diagNeedsProbe(events=[]){
 return events.length<2||(events.length===2&&events.some(e=>e.outcome==='correct')&&events.some(e=>e.outcome!=='correct'));
}
function diagDistances(s,observed,catalog=diagCatalog){
 const dist=new Map(),queue=diagGoals(s).map(id=>[id,0]);
 while(queue.length){
  const [id,d]=queue.shift();if(!diagOwn(catalog,id)||(dist.has(id)&&dist.get(id)<=d))continue;dist.set(id,d);
  if((observed[id]||[]).some(e=>e.outcome!=='correct'))for(let p of catalog[id].deps)queue.push([p,d+1]);
 }return dist;
}
function diagPick(s,id,observed,used){
 const spec=diagCatalog[id],attempt=(observed[id]||[]).length,seen=new Set((observed[id]||[]).map(e=>e.item.v));
 const seq=Array.from({length:spec.screen.length},(_,i)=>spec.screen[(attempt+i)%spec.screen.length]);
 const order=[...new Set([...seq.filter(v=>!seen.has(v)),...seq,...spec.variants])];
 for(let v of order){
  const pool=diagPool(id,v).filter(i=>!used.has(i.q.prompt));
  if(pool.length)return pool[diagHash(s.seed+'|'+id+'|'+attempt+'|'+v)%pool.length];
 }return null;
}
function diagNext(s){
 if(s.events.length>=diagBudget(s))return null;
 const obs=diagObservations(s),used=new Set([...s.excluded,...s.events.map(e=>diagItem(e.id).q.prompt)]),roots=diagGoals(s);
 for(let id of roots)if(!obs[id]?.length){const item=diagPick(s,id,obs,used);if(item)return item}
 const dist=diagDistances(s,obs),goalDeps=roots.map(id=>diagClosure([id]).known);
 const influence=id=>goalDeps.filter(set=>set.has(id)).length;
 const ids=[...dist.keys()].filter(id=>diagNeedsProbe(obs[id])).sort((a,b)=>dist.get(a)-dist.get(b)||influence(b)-influence(a)||a.localeCompare(b));
 for(let id of ids){const item=diagPick(s,id,obs,used);if(item)return item}return null;
}
function diagCanFollowup(s){
 if(s.events.length!==diagBudget(s)||s.followups.length>=2)return false;
 const candidate={...s,followups:[...s.followups,s.events.length]};
 return !!diagNext(candidate);
}
function diagFollowup(s){
 if(!diagCanFollowup(s))throw Error('No further diagnostic block is available');
 s.followups.push(s.events.length);return s;
}
function diagAppend(s,id,raw,skip,day){
 const item=diagNext(s);if(!item||item.id!==id)throw Error('Not the current diagnostic question');
 const response=skip?null:String(raw).trim();
 if(!skip&&(!response||response.length>120))throw Error('Enter an answer or choose I don’t know yet');
 if(!diagDay(day,day)||day<s.date||(s.events.length&&day<s.events.at(-1).date))throw Error('Invalid attempt date');
 const outcome=skip?'skipped':check(item.q,response)?'correct':'incorrect';
 s.events.push({id,response,outcome,date:day});delete s.reassessed[diagCatalog[item.skill].module];return outcome;
}
function diagMarkMastery(s,module,record,phase){
 if(!s||!diagSecure(record))return;
 if(phase==='Mastery'&&s.events.some(e=>diagCatalog[diagItem(e.id).skill].module===module))s.reassessed[module]={after:s.events.length,signature:diagSignature(record)};
 else if(phase==='Retrieval'&&s.reassessed[module])s.reassessed[module].signature=diagSignature(record);
}
function diagValid(raw,day){
 if(raw===null||raw===undefined)return null;
 if(!raw||raw.version!==diagVersion||raw.matrix!==diagMatrix||!['broad','target'].includes(raw.mode)||!Number.isInteger(raw.seed)||raw.seed<0||raw.seed>4294967295||!diagDay(raw.date,day))throw Error('Invalid diagnostic session');
 if(raw.mode==='broad'?raw.goal!==null:!diagOwn(diagCatalog,raw.goal))throw Error('Invalid goal');
 if(!Array.isArray(raw.excluded)||raw.excluded.length>2700||raw.excluded.some(p=>typeof p!=='string'||p.length>150)||new Set(raw.excluded).size!==raw.excluded.length)throw Error('Invalid excluded items');
 if(!Array.isArray(raw.followups)||raw.followups.length>2||raw.followups.some((n,i)=>n!==diagInitialBudget(raw)+12*i||n>raw.events?.length))throw Error('Invalid follow-up blocks');
 if(!raw.prior||typeof raw.prior!=='object'||Array.isArray(raw.prior)||!raw.reassessed||typeof raw.reassessed!=='object'||Array.isArray(raw.reassessed)||!Array.isArray(raw.events)||raw.events.length>diagBudget(raw))throw Error('Invalid evidence');
 const clean=diagNew(raw.mode,raw.goal,raw.seed,raw.date);clean.excluded=raw.excluded.slice();
 for(let [id,p] of Object.entries(raw.prior)){
  if(!modules.some(m=>m.id===id)||!diagRecordStatus(p)||!diagDay(p.date,raw.date))throw Error('Invalid prior record');
  clean.prior[id]={status:p.status,date:p.date};
 }
 for(let e of raw.events){
  if(raw.followups.includes(clean.events.length))diagFollowup(clean);
  if(!e||!diagDay(e.date,day)||typeof e.id!=='string'||!['correct','incorrect','skipped'].includes(e.outcome))throw Error('Invalid attempt');
  if(e.outcome==='skipped'){if(e.response!==null)throw Error('Invalid skip')}
  else if(typeof e.response!=='string'||!e.response.trim()||e.response.length>120||e.response!==e.response.trim())throw Error('Invalid answer');
  if(diagAppend(clean,e.id,e.response,e.outcome==='skipped',e.date)!==e.outcome)throw Error('Answer evidence does not match marking');
 }
 if(raw.followups.includes(clean.events.length))diagFollowup(clean);
 if(clean.followups.length!==raw.followups.length)throw Error('Invalid follow-up history');
 for(let [id,p] of Object.entries(raw.reassessed)){
  if(!modules.some(m=>m.id===id)||!p||!Number.isInteger(p.after)||p.after<1||p.after>clean.events.length||typeof p.signature!=='string'||!/^[0-9a-f]{1,8}$/.test(p.signature))throw Error('Invalid reassessment');
  const relevant=clean.events.map((e,i)=>({module:diagCatalog[diagItem(e.id).skill].module,i})).filter(e=>e.module===id);
  if(!relevant.length||relevant.at(-1).i>=p.after)throw Error('Reassessment predates observation');
  clean.reassessed[id]={after:p.after,signature:p.signature};
 }
 return clean;
}
function diagReview(s,progress={},catalog=diagCatalog){
 const observed=diagObservations(s),roots=diagGoals(s),scope=diagClosure(roots,catalog),all=s.mode==='broad'?Object.keys(catalog):[...scope.known];
 const rows=Object.fromEntries(all.map(id=>{
  const spec=catalog[id],events=observed[id]||[],state=diagState(events),p=progress[spec.module],old=s.prior[spec.module],recheck=s.reassessed[spec.module];
  const bad=events.some(e=>e.outcome!=='correct'),resolved=bad&&diagSecure(p)&&!!recheck&&recheck.signature===diagSignature(p);
  const conflict=bad&&!resolved&&(diagSecure(p)||diagSecure(old));
  const ready=resolved||state==='provisionally ready'||(!bad&&diagSecure(p));
  return [id,{id,name:spec.name,module:spec.module,events,state,bad,resolved,conflict,ready,prior:old||null,current:p?{status:p.status,date:p.date}:null}];
 }));
 const gaps=new Set(Object.keys(rows).filter(id=>rows[id].bad&&!rows[id].resolved));
 const order=[],seen=new Set();
 function visit(id){if(seen.has(id)||!gaps.has(id))return;seen.add(id);for(let p of catalog[id].deps)visit(p);order.push(id)}
 for(let id of [...gaps].sort())visit(id);
 const missing=new Set(scope.missing);
 const pathway=order.map(id=>{
  const deps=catalog[id].deps,waiting=deps.filter(p=>!rows[p]?.ready);
  for(let p of deps)if(!diagOwn(catalog,p))missing.add(p);
  const supports=Object.keys(rows).filter(other=>gaps.has(other)&&catalog[other].deps.includes(id));
  return {id,module:catalog[id].module,name:catalog[id].name,waiting,actionable:waiting.length===0,supports};
 });
 const checks=[...new Set(pathway.flatMap(p=>p.waiting).filter(id=>diagOwn(catalog,id)&&!gaps.has(id)&&!rows[id]?.ready))].sort();
 const notChecked=Object.values(rows).filter(r=>!r.events.length).map(r=>r.id);
 const incomplete=Object.values(rows).filter(r=>r.events.length&&diagNeedsProbe(r.events)).map(r=>r.id);
 return {rows,pathway,checks,missing:[...missing].sort(),notChecked,incomplete,unsupported:diagFullCount-Object.keys(diagCatalog).length,budgetReached:s.events.length>=diagBudget(s),pending:!!diagNext(s),canFollowup:diagCanFollowup(s)};
}
