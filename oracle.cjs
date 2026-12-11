const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
new vm.Script(code);
const core=code.split('const key=')[0];
const independent=String.raw`
function requireTrue(v,detail){if(!v)throw Error(detail)}
function plain(s){return s.replace(/[−–]/g,'-').replace(/\s/g,'').replace(/[()]/g,'')}
function rational(s){const [a,b='1']=s.split('/');return [Number(a),Number(b)]}
function equivalent(s,n,d=1){const [a,b]=rational(s);return a*d===b*n}
function polynomial(s,values){
 s=plain(s).replace(/^Simplify/,'');
 let sum=0,rest=s;
 while(rest){let m=/^([+-]?)(\d*)([xyab]?)/.exec(rest);if(!m||!m[0]||(!m[2]&&!m[3]))throw Error('oracle cannot parse '+s);
  sum+=(m[1]==='-'?-1:1)*(m[2]?Number(m[2]):1)*(m[3]?values[m[3]]:1);rest=rest.slice(m[0].length);
 }
 return sum;
}
function oracle(m,q){
 let p=plain(q.prompt),expected;
 if(m.id==='facts'||m.id==='signed'){
  const missing=/^(\d+)×□=(\d+)$/.exec(p);
  if(missing)return equivalent(q.answer,Number(missing[2]),Number(missing[1]));
  const v=/^(-?\d+)([+×÷-])(-?\d+)$/.exec(p);
  if(!v)throw Error(p);
  const a=Number(v[1]),b=Number(v[3]);
  if(v[2]==='÷')return b!==0&&equivalent(q.answer,a,b);
  return equivalent(q.answer,v[2]==='×'?a*b:v[2]==='+'?a+b:a-b);
 }
 if(m.id==='equiv'){
  const [left,right]=p.split('='),a=left.split('/'),b=right.split('/');
  const n=Number(q.answer);return Number(a[0])*Number(b[1]==='□'?n:b[1])===Number(a[1])*Number(b[0]==='□'?n:b[0]);
 }
 if(m.id==='fractions'){
  const v=/^(\d+)\/(\d+)([+-])(\d+)\/(\d+)$/.exec(p);if(!v)throw Error(p);
  const a=Number(v[1]),b=Number(v[2]),c=Number(v[4]),d=Number(v[5]);let [n,k]=rational(q.answer);
  if(k<1||!Number.isInteger(n)||!Number.isInteger(k))return false;
  for(let factor=2;factor<=k;factor++)if(n%factor===0&&k%factor===0)return false;
  return equivalent(q.answer,a*d+(v[3]==='+'?1:-1)*b*c,b*d);
 }
 if(m.id==='collect')return [-3,0,2,7].every(x=>{const v={x,y:x+1,a:2*x+1,b:3-x};return polynomial(q.answer,v)===polynomial(p,v)});
 const v=/^Expand(-?\d+)\(([^)]+)\)$/.exec(q.prompt.replace(/[−–]/g,'-').replace(/\s/g,''));
 if(!v)throw Error('bad expansion '+q.prompt);
 return [-3,0,2,7].every(x=>polynomial(q.answer,{x})===Number(v[1])*polynomial(v[2],{x}));
}
let count=0,legacy=0;
for(let m of modules.filter(m=>legacyIds.includes(m.id)))for(let v=0;v<variantCount(m);v++)for(let a=2;a<=12;a++)for(let b=2;b<=12;b++){
 const q=makeQuestion(m,v,a,b);
 requireTrue(oracle(m,q),'Oracle mismatch '+m.id+' '+q.prompt+' -> '+q.answer);
 requireTrue(check(q,q.answer),'mark '+q.prompt);
 requireTrue(!check(q,''),'blank '+q.prompt);
 if(q.type==='number')requireTrue(!check(q,'99999999'),'wrong integer '+q.prompt);
 else requireTrue(!check(q,'99999x'),'wrong expression '+q.prompt);
 count++;if(v<m.variants)legacy++;
}
const simple=Q('','1/2','','','','','number',true),value=Q('','1/2','',''),algebra=Q('','3x-2','','','','','linear',true);
for(let s of ['1/2',' 1 / 2 '])requireTrue(check(simple,s),'valid fraction '+s);
for(let s of ['2/4','0.5','1/0','1//2','1 2/24','1/02','1e0/2',''])requireTrue(!check(simple,s),'invalid simplified fraction '+s);
for(let s of ['0.5','2/4','50000000/99999999'])requireTrue(check(value,s)===(s!=='50000000/99999999'),'exact equality '+s);
for(let s of ['3x-2','-2 + 3x','3*x - 2','3 x − 2'])requireTrue(check(algebra,s),'valid linear '+s);
for(let s of ['x+2x-2','3x-2+0','3x-2+0y','3*x*-2','3*x-2*','3x--2','3x-2+','(3x-2)','3x-1 2','3x-2+0x'])requireTrue(!check(algebra,s),'invalid linear '+s);
for(let m of modules.filter(m=>legacyIds.includes(m.id))){
 const plan=masteryPlan(m),good=plan.map((v,i)=>({ok:true,v,hint:false,prompt:'q'+i}));
 requireTrue(masteryDecision(plan,good),'all correct '+m.id);
 requireTrue(!masteryDecision(plan,good.slice(0,-1)),'partial '+m.id);
 const missed=good.map((x,i)=>i===0?{...x,ok:false}:x);
 requireTrue(!masteryDecision(plan,missed),'missing recheck');
 requireTrue(masteryDecision(plan,[...missed,{ok:true,v:plan[0],hint:false,prompt:'new'}]),'fresh recheck '+m.id);
 requireTrue(!masteryDecision(plan,[...missed,{...good[0]}]),'duplicate recheck');
 requireTrue(!masteryDecision(plan,[...missed,{ok:true,v:plan[0],hint:true,prompt:'new'}]),'hinted recheck');
 const hinted=good.map((x,i)=>i===0?{...x,hint:true}:x);
 requireTrue(!masteryDecision(plan,hinted),'hinted mastery');
 const raw={[m.id]:{status:'Secure',date:'2026-12-10',standard:2,prompts:good.map(x=>x.prompt)}};
 requireTrue(validProgress(raw,'2026-12-11')[m.id].status==='Secure','valid progress');
 requireTrue(validProgress({[m.id]:{status:'Secure',date:'2026-12-10'}},'2026-12-11')[m.id].status==='Developing','legacy status migration');
 requireTrue(!validProgress({[m.id]:{status:'Secure',date:'2026-12-12'}},'2026-12-11')[m.id],'future record rejected');
 for(let i=0;i<100;i++){const r=retentionPlan(m);requireTrue(r.length===3&&new Set(r).size===3&&r.every(v=>v>=0&&v<variantCount(m)),'retention variants '+m.id)}
}
({count,legacy})
`;
const result=vm.runInNewContext(core+independent);
assert.equal(result.legacy,2541);assert.equal(result.count,4719);
console.log(JSON.stringify({independentOracleCases:result.count,legacyCases:result.legacy,markingAndMasteryRegressions:'passed'}));
