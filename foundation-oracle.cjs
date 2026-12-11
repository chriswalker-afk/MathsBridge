const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const core=fs.readFileSync('index.html','utf8').split('<script>')[1].split('const key=')[0];
const suite=String.raw`
function ensure(ok,detail){if(!ok)throw Error(detail)}
const parseNums=s=>(s.match(/[-−]?\d+/g)||[]).map(x=>Number(x.replace('−','-')));
const parseRat=s=>s.trim().split('/').map(Number);
const eqRat=(s,n,d)=>{const [p,q=1]=parseRat(s);return p*d===q*n};
const readList=s=>s.split(',').map(Number);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function independentOracle(m,q){
 const p=q.prompt,n=parseNums(p),answer=q.answer;
 if(m.id==='place'){
  if(p.startsWith('Which is greater'))return Number(answer)===Math.max(...n);
  if(p.startsWith('Which is smaller'))return Number(answer)===Math.min(...n);
  if(p.startsWith('Put ')){let ordered=n.slice().sort((a,b)=>a-b);if(p.includes('descending'))ordered.reverse();return new Set(n).size===3&&equal(readList(answer),ordered)}
  if(p.startsWith('What is the value')){const digits=String(n[1]);let index=digits.indexOf(String(n[0]));return digits.lastIndexOf(String(n[0]))===index&&index>=0&&Number(answer)===n[0]*10**(digits.length-1-index)}
  if(p.startsWith('Which digit')){const named=['ones','tens','hundreds','thousands','ten thousands','hundred thousands'];const pos=named.findIndex(x=>p.includes('the '+x+' place'));return pos>=0&&Number(answer)===Math.floor(n[0]/10**pos)%10}
  return Number(answer)===n.reduce((a,b)=>a+b,0);
 }
 if(m.id==='wholeadd'||m.id==='wholemul'||m.id==='priority'){
  // Independent arithmetic grammar: the generator supplies only digits, spaces, operators and brackets.
  const expr=p.replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
  ensure(/^[\d\s+*/()-]+$/.test(expr),'unsafe oracle expression');
  return Number(answer)===Function('return ('+expr+')')();
 }
 if(m.id==='signedorder'){
  if(p.startsWith('Which'))return Number(answer)===Math.max(...n);
  const ordered=n.slice().sort((a,b)=>a-b);if(p.includes('descending'))ordered.reverse();return new Set(n).size===4&&equal(readList(answer),ordered);
 }
 if(m.id==='factors'){
  if(p.startsWith('List')){let f=[];for(let i=1;i<=n[0];i++)if(n[0]%i===0)f.push(i);return equal(readList(answer),f)}
  if(p.startsWith('Write'))return equal(readList(answer),[1,2,3,4].map(i=>i*n[0]));
  return answer===(n[1]%n[0]===0?'yes':'no');
 }
 if(m.id==='fractionmeaning'){
  if(q.type==='parts')return equal(parseRat(answer),[n[0],n[1]])&&q.visual.n===n[0]&&q.visual.d===n[1]&&n[0]<n[1];
  return Number(answer)===(p.includes('make the whole')?n[1]:n[0]);
 }
 if(m.id==='simplifyfrac'){
  const [a,b=1]=parseRat(answer);
  if(!eqRat(answer,n[0],n[1])||b<1)return false;
  for(let k=2;k<=b;k++)if(a%k===0&&b%k===0)return false;
  return true;
 }
 if(m.id==='commonfrac'){
  const [a,b,c,d,D]=n,parts=answer.split(',').map(parseRat);
  return parts.length===2&&parts.every(x=>x.length===2&&x[1]===D)&&parts[0][0]*b===a*D&&parts[1][0]*d===c*D;
 }
 if(m.id==='notation'){
  if(q.type==='product')return answer===n[0]+'*'+p.match(/\d([abxy])/)[1];
  if(q.type==='coefficient')return answer===n[0]+p.match(/× ([abxy])/)[1];
  if(q.type==='power'){const factors=p.slice(6,p.indexOf(' using')).split(' × ');return factors.every(x=>x===factors[0])&&answer===factors[0]+'^'+factors.length}
  if(p.includes('coefficient'))return Number(answer)===n[0];
  return Number(answer)===p.slice(p.indexOf(' in ')+4).split(/ [+\u2212] /).length;
 }
 return false;
}
let counts={},checks=0;
for(const m of extension){
 let count=0;
 for(let v=0;v<m.variants;v++)for(let a=2;a<=12;a++)for(let b=2;b<=12;b++){
  const q=makeQuestion(m,v,a,b);
  ensure(independentOracle(m,q),m.id+' '+q.prompt+' -> '+q.answer);
  ensure(check(q,q.answer),m.id+' mark '+q.answer);
  ensure(!check(q,''),m.id+' blank');
  ensure(!check(q,'99999999'),m.id+' wrong');
  ensure(q.guide0&&q.guide1&&q.solution&&q.hint,m.id+' teaching steps');
  count++;checks++;
 }
 counts[m.id]=count;
 const plan=masteryPlan(m),good=plan.map((v,i)=>({ok:true,v,hint:false,prompt:'q'+i}));
 ensure(masteryDecision(plan,good),'all correct '+m.id);
 const failed=good.map((r,i)=>i===0?{...r,ok:false}:r);
 ensure(!masteryDecision(plan,failed),'unrechecked error '+m.id);
 ensure(masteryDecision(plan,[...failed,{ok:true,v:plan[0],hint:false,prompt:'fresh'}]),'valid recheck '+m.id);
 ensure(!masteryDecision(plan,[...failed,good[0]]),'same prompt recheck '+m.id);
 for(let i=0;i<20;i++)ensure(new Set(retentionPlan(m)).size===3,'retrieval variations '+m.id);
}
const cases=[
 ['list','-3, 0, 2',['−3, 0, +2'],['0,-3,2','-3, 0','-3, 0, 2, 2','-3 0 2']],
 ['set','1, 2, 3, 6',['6, 3, 1, 2'],['1,2,3,3','1,2,6','0,1,2,3,6']],
 ['parts','4/8',['4 / 8'],['1/2','8/4','4/0','4.0/8']],
 ['pair','4/12, 3/12',['4 / 12, 3 / 12'],['1/3, 1/4','3/12,4/12','4/12','4/12,3/0']],
 ['power','x^3',['x³','x^3'],['3x','x*x*x','x^2','x^33']],
 ['product','4*x',['4 × x','x*4'],['4x','4+x','x*4*1']],
 ['coefficient','4x',['4 x'],['4*x','x4','4+x','4y']],
 ['choice','yes',['YES'],['y','true','no']]
];
for(let [type,answer,good,bad] of cases){const q={type,answer};for(let x of good)ensure(check(q,x),'valid '+type+' '+x);for(let x of bad)ensure(!check(q,x),'invalid '+type+' '+x)}
const inherited=modules.filter(m=>!approvedBIds.includes(m.id));const ids=new Set(inherited.map(m=>m.id));ensure(ids.size===16,'unique modules');
const visited=new Set(),stack=new Set();
function visit(id){ensure(ids.has(id),'unknown prerequisite '+id);ensure(!stack.has(id),'cycle '+id);if(visited.has(id))return;stack.add(id);for(let dep of byId(id).needs||[])visit(dep);stack.delete(id);visited.add(id)}
for(let id of ids)visit(id);
const skills=inherited.flatMap(m=>m.ids.split(' · '));ensure(new Set(skills).size===19,'unique matrix IDs');
ensure(importProgress({version:1,progress:{}},'2026-12-11')&&Object.keys(importProgress({version:1,progress:{}},'2026-12-11')).length===0,'empty import');
let rejected=false;try{importProgress({version:1,progress:{invalid:{status:'Secure'}}},'2026-12-11')}catch{rejected=true}ensure(rejected,'reject unknown progress entry');
({counts,checks,modules:ids.size,skills:skills.length})
`;
const result=vm.runInNewContext(core+suite);
assert.equal(result.checks,5324);assert.equal(result.modules,16);assert.equal(result.skills,19);
console.log(JSON.stringify(result));
