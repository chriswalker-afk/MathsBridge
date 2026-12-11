const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const code=html.split('<script>')[1].split('</script>')[0];
new vm.Script(code);
const pure=code.split('const key=')[0];
const result=vm.runInNewContext(pure+String.raw`
let count=0;
for(let m of modules.filter(m=>legacyIds.includes(m.id)))for(let i=0;i<m.variants;i++)for(let a=2;a<=12;a++)for(let b=2;b<=12;b++){
 const q=m.make(i,a,b);
 if(!check(q,q.answer)||check(q,''))throw Error(m.id+' '+q.prompt);
 count++;
}
[count, check(Q('','1/2','',''),'2/4'), !check(Q('','1/2','','','','','number',true),'2/4'),check(Q('','3x-2','','','','','linear',true),'-2+3x'),!check(Q('','6x','','','','','linear',true),'2*3x')]
`);
assert.equal(result[0],2541);
assert.ok(result.slice(1).every(Boolean));
console.log('Passed syntax, 2541 generator/answer round trips and marking regressions.');
