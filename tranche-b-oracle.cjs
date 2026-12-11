const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const core=fs.readFileSync('index.html','utf8').split('<script>')[1].split('const key=')[0];
const suite=String.raw`
function must(ok,detail){if(!ok)throw Error(detail)}
const plain=s=>s.replace(/−/g,'-');
const nums=s=>(plain(s).match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
const intNums=s=>(plain(s).match(/-?\d+/g)||[]).map(Number);
function rat(s){
 s=plain(String(s)).trim();
 if(s.includes('/')){let [n,d]=s.split('/');return [BigInt(n),BigInt(d)]}
 const m=/^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s);if(!m)throw Error('oracle cannot parse '+s);
 return [BigInt((m[1]==='-'?'-':'')+m[2]+(m[3]||'')),10n**BigInt((m[3]||'').length)];
}
const same=(a,b)=>a[0]*b[1]===a[1]*b[0];
const add=(a,b,sgn=1n)=>[a[0]*b[1]+sgn*b[0]*a[1],a[1]*b[1]];
const multiply=(a,b)=>[a[0]*b[0],a[1]*b[1]];
const divide=(a,b)=>[a[0]*b[1],a[1]*b[0]];
const rationalFDP=s=>s.endsWith('%')?divide(rat(s.slice(0,-1)),[100n,1n]):rat(s);
function oracle(m,q){
 const p=plain(q.prompt),n=nums(p),ans=q.answer;
 if(m.id==='wholediv'){
  let [x,d]=n,k=Math.floor(x/d),r=x-k*d;
  if(q.type==='list')return ans===k+', '+r&&r>=0&&r<d;
  return Number(ans)===(p.includes('Minimum buses')?Math.ceil(x/d):k);
 }
 if(m.id==='hcflcm'){
  const [x,y]=n,asH=p.includes('HCF')||p.includes('beads');
  let expected=0;
  if(asH){for(let k=1;k<=Math.min(x,y);k++)if(x%k===0&&y%k===0)expected=k}
  else{for(let k=1;k<=x*y;k++)if(k%x===0&&k%y===0){expected=k;break}}
  return Number(ans)===expected;
 }
 if(m.id==='powersroots'){
  const a=Number(ans),x=n[0];
  if(p.endsWith('²'))return a===x*x;
  if(p.endsWith('³'))return a===x*x*x;
  if(p.startsWith('√')||p.includes('A square'))return a>=0&&a*a===x;
  if(p.startsWith('∛')||p.includes('A cube'))return a*a*a===x;
  return false;
 }
 if(m.id==='decimalplace'){
  if(q.type==='decimal'){let k=p.includes('thousandths')?3:p.includes('hundredths')?2:1;
   const digits=/\.(\d{3})/.exec(p)[1];return same(rat(ans),[BigInt(digits[k-1]),10n**BigInt(k)]);
  }
  if(q.type==='relation'){let a=rat(p.match(/\d+\.\d+/g)[0]),b=rat(p.match(/\d+\.\d+/g)[1]);let d=a[0]*b[1]-b[0]*a[1];return ans===(d>0n?'>':d<0n?'<':'=')}
  let sorted=n.slice().sort((a,b)=>a-b);if(p.includes('descending'))sorted.reverse();
  return new Set(n).size===n.length&&ans.split(',').map(Number).every((v,i)=>v===sorted[i])&&ans.split(',').length===sorted.length;
 }
 if(m.id==='decimaladd'||m.id==='decimaldiv'){
  const x=p.split(/\s[+÷-]\s/);if(x.length!==2)throw Error('bad decimal expression '+p);
  const a=rat(x[0]),b=rat(x[1]);return same(rat(ans),m.id==='decimaldiv'?divide(a,b):add(a,b,p.includes(' - ')?-1n:1n));
 }
 if(m.id==='fractionamount'){let [a,b,c]=n;if(p.startsWith('A collection'))[a,b,c]=[b,c,a];return same(rat(ans),[BigInt(a*c),BigInt(b)])}
 if(m.id==='fractodecimal')return same(rat(ans),[BigInt(n[0]),BigInt(n[1])]);
 if(m.id==='fdp'){
  const from=p.match(/^Write (.+?) as /)[1];if(!same(rationalFDP(from),rationalFDP(ans)))return false;
  if(q.simplify){const [a,b]=rat(ans);for(let k=2n;k<=b;k++)if(a%k===0n&&b%k===0n)return false}
  return q.type==='percent'?ans.endsWith('%'):true;
 }
 if(m.id==='equality'){
  if(q.type==='choice'){const op=p.match(/undoes (add|subtract|multiply|divide)/)[1];return ans===({add:'subtract',subtract:'add',multiply:'divide',divide:'multiply'})[op]}
  const sides=p.split('=').map(s=>s.replace(/□/g,ans).replace(/×/g,'*').replace(/÷/g,'/'));
  return sides.every(s=>/^[\d\s+*/()-]+$/.test(s))&&Function('return ('+sides[0]+')===('+sides[1]+')')();
 }
 if(m.id==='onestep'){
  const [l,r]=p.replace(/^Solve /,'').replace(/\.$/,'').split('=');
  const lhs=l.trim().replace(/(\d)x/,'$1*x').replace(/x/g,'('+plain(ans)+')');
  return /^[\d\s+*/()-]+$/.test(lhs)&&/^\s*-?\d+\s*$/.test(r)&&Function('return ('+lhs+')===('+r+')')();
 }
 return false;
}
const counts={};let total=0;
for(let m of trancheB){
 let count=0,byVariant=[];
 for(let v=0;v<m.variants;v++){let distinct=new Set();
  for(let a=2;a<=12;a++)for(let b=2;b<=12;b++){
   let q=makeQuestion(m,v,a,b);
   must(oracle(m,q),'oracle '+m.id+' '+q.prompt+' -> '+q.answer);
   must(check(q,q.answer),'marking '+m.id+' '+q.answer);
   must(!check(q,''),'blank '+m.id);must(!check(q,'99999999'),'wrong '+m.id);
   must(q.guide0&&q.guide1&&q.hint&&q.solution,'missing learning support '+m.id);
   distinct.add(q.prompt);count++;total++;
  }
  must(distinct.size>=7,'limited variant bank '+m.id+' '+v);byVariant.push(distinct.size);
 }
 counts[m.id]={cases:count,uniqueByVariant:byVariant};
 const plan=masteryPlan(m),good=plan.map((v,i)=>({v,ok:true,hint:false,prompt:'q'+i}));
 must(masteryDecision(plan,good),'mastery '+m.id);
 const fail=good.map((x,i)=>i===0?{...x,ok:false}:x);
 must(!masteryDecision(plan,fail),'missing recheck '+m.id);
 must(masteryDecision(plan,[...fail,{v:plan[0],ok:true,hint:false,prompt:'fresh'}]),'fresh recheck '+m.id);
 must(!masteryDecision(plan,[...fail,good[0]]),'repeat recheck '+m.id);
 must(!masteryDecision(plan,[...fail,{v:plan[0],ok:true,hint:true,prompt:'fresh'}]),'hinted recheck '+m.id);
 for(let i=0;i<50;i++){const ret=retentionPlan(m);must(ret.length===3&&new Set(ret).size===3&&ret.every(v=>v<m.variants),'retrieval '+m.id)}
 must(diagram(m.id).includes('<svg'),'diagram '+m.id);
}
const inputCases=[
 ['decimal','0.375',['0.3750','+0.375'],['3/8','0.37499999','0.375%','0 .375','1e-3']],
 ['dec-list','0.099, 0.1, 0.101',['0.0990, 0.100, 0.101'],['0.1,0.099,0.101','0.099,0.101','99/1000,0.1,0.101']],
 ['percent','37.5%',['37.50%','37.5 %'],['37.5','0.375','0.375%','37.5%%','3/8%']],
 ['relation','<',[' < '],['<=','>','less']],
 ['equation','-3',['x = −3','-3','-6/2'],['y=-3','x=-2','x=3','x=-3=0']]
];
for(const [type,answer,good,bad] of inputCases){const q={type,answer};for(let v of good)must(check(q,v),'accept '+type+' '+v);for(let v of bad)must(!check(q,v),'reject '+type+' '+v)}
const all=new Set(modules.map(m=>m.id)),skills=modules.flatMap(m=>m.ids.split(' · '));
must(all.size===27&&skills.length===31&&new Set(skills).size===31,'unique skill/module coverage');
const seen=new Set(),stack=new Set();function visit(id){must(all.has(id),'unknown prerequisite '+id);must(!stack.has(id),'cycle '+id);if(seen.has(id))return;stack.add(id);for(let d of byId(id).needs||[])visit(d);stack.delete(id);seen.add(id)}for(let id of all)visit(id);
must(byId('fractodecimal').needs.includes('decimaldiv'),'matrix F04 prerequisite');
({counts,total,modules:all.size,skills:skills.length})
`;
const result=vm.runInNewContext(core+suite);
assert.equal(result.total,7139);assert.equal(result.modules,27);assert.equal(result.skills,31);
console.log(JSON.stringify(result));
