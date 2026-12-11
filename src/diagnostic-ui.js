/* PR04 — interface and local session persistence. */
let diagnostic=null,diagnosticWarning='';
try{diagnostic=diagValid(JSON.parse(localStorage.getItem(diagKey)||'null'),today())}catch{diagnosticWarning='A saved diagnostic could not be restored. Your module progress is unchanged.'}
function saveDiagnostic(){try{if(diagnostic)localStorage.setItem(diagKey,JSON.stringify(diagnostic));else localStorage.removeItem(diagKey)}catch{storageWarning=true;showStorageWarning()}}
function diagButton(parent,label,fn,primary=false,id=''){
 const b=document.createElement('button');b.type='button';b.textContent=label;if(primary)b.className='primary';if(id)b.id=id;b.onclick=fn;parent.append(b);return b;
}
function diagParagraph(parent,text,cls=''){const p=document.createElement('p');p.textContent=text;if(cls)p.className=cls;parent.append(p);return p}
function diagnosticEntry(){
 const panel=document.createElement('section');panel.className='diagnostic-entry';panel.id='diagnostic-entry';
 panel.innerHTML='<div class="tag">Find your starting point</div><h2>Not sure what to practise?</h2><p>Take a short, independent check. Maths Bridge will investigate relevant prerequisite gaps and suggest a learning pathway. This is not a mastery test.</p><p class="muted">31 foundational skills available · no login · progress stays on this device.</p><div class="controls" id="diag-entry-controls"></div>';
 const controls=panel.querySelector('#diag-entry-controls');
 if(diagnostic){const pending=!!diagNext(diagnostic);diagButton(controls,pending?'Resume diagnostic':'View my learning pathway',()=>pending?diagnosticQuestion():diagnosticReport(),true,'diag-resume')}
 diagButton(controls,diagnostic?'Start a new check':'Find my starting point',diagnosticSetup,!diagnostic,'diag-start');
 if(diagnosticWarning)diagParagraph(panel,diagnosticWarning,'feedback');
 document.getElementById('cards').before(panel);
}
function diagnosticShell(title,body){
 active=null;app.innerHTML='<button id="diag-library">← Skills library</button><p class="tag">Maths Bridge · Diagnostic</p><h1>'+escapeHTML(title)+'</h1>'+body;
 document.getElementById('diag-library').onclick=home;showStorageWarning();
}
function diagnosticSetup(){
 diagnosticShell('Find your starting point','<article class="diagnostic-article"><h2>Choose your check</h2><p>Use paper if helpful, but work without a calculator or hints. You can leave and return at any time. The check will not award Secure or Retained status.</p><label for="diag-goal">What would you like to check?</label><select id="diag-goal"><option value="">A broad starting check (up to 30 questions)</option></select><p class="muted">Choose a particular skill for a shorter, focused check (up to 12 questions). Only relevant prerequisites are explored. Not every skill will be assessed.</p><p>Scope: 31 of 117 matrix micro-skills. The other 86 are not yet available.</p><div id="diag-setup-warning"></div><div class="controls"><button class="primary" id="diag-begin">Start independent check</button><button id="diag-cancel">Back</button></div></article>');
 if(diagnostic)diagParagraph(document.getElementById('diag-setup-warning'),'Starting a new check replaces your saved diagnostic. Export progress from the library first if you want to keep it.','feedback');
 const select=document.getElementById('diag-goal');for(let [prefix,name] of [['N','Number'],['F','Fractions, decimals & percentages'],['A','Algebra']]){
  const group=document.createElement('optgroup');group.label=name;for(let spec of Object.values(diagCatalog).filter(x=>x.id.startsWith(prefix))){const op=document.createElement('option');op.value=spec.id;op.textContent=spec.name;group.append(op)}select.append(group);
 }
 document.getElementById('diag-cancel').onclick=home;
 document.getElementById('diag-begin').onclick=()=>{const goal=select.value;diagnostic=diagNew(goal?'target':'broad',goal||null,Math.floor(Math.random()*4294967296),today(),progress);diagnosticWarning='';saveDiagnostic();diagnosticQuestion()};
}
function diagnosticQuestion(){
 if(!diagnostic){diagnosticSetup();return}
 const item=diagNext(diagnostic);if(!item){diagnosticReport();return}
 const q=item.q,offset=diagnostic.followups.at(-1)||0,budget=diagnostic.followups.length?12:diagInitialBudget(diagnostic),count=diagnostic.events.length-offset;
 diagnosticShell('Your independent check','<article class="diagnostic-article"><div class="progressline"><span>Question '+(count+1)+' · up to '+budget+'</span><span class="muted">'+(diagnostic.followups.length?'Follow-up '+diagnostic.followups.length:diagnostic.mode==='target'?'Focused check':'Broad check')+'</span></div><div class="bar" role="progressbar" aria-label="Question budget used" aria-valuenow="'+count+'" aria-valuemax="'+budget+'"><i style="width:'+100*count/budget+'%"></i></div><p class="muted">We may ask about an earlier skill if needed. No marks are shown during the check.</p><div class="math" id="diag-prompt"></div><form id="diag-form"><label for="diag-answer">Your answer'+(q.simplify?(q.type==='linear'?' (fully simplified / expanded)':' (simplest form)'):'')+'</label><br><input type="text" id="diag-answer" maxlength="120" autocomplete="off" spellcheck="false" aria-describedby="diag-format"><p id="diag-format" class="muted"></p><div class="controls"><button class="primary" type="submit" id="diag-submit">Submit answer</button><button type="button" id="diag-skip">I don’t know yet</button><button type="button" id="diag-pause">Save & return to library</button></div><p id="diag-error" role="status"></p></form></article>');
 document.getElementById('diag-prompt').innerHTML=mathHTML(q.prompt).replace(/^(Simplify|Expand|Solve)\s+/,'<span class="instruction">$1</span>');
 document.getElementById('diag-format').textContent=helpByType[q.type]||(q.type==='linear'?'Use letters, e.g. 3x-2.':'Enter a number or fraction, e.g. 3/4.');
 const input=document.getElementById('diag-answer');let locked=false;
 function submit(skip){if(locked)return;try{diagAppend(diagnostic,item.id,input.value,skip,today())}catch(e){document.getElementById('diag-error').textContent=e.message;return}locked=true;document.querySelectorAll('#diag-form button,#diag-answer').forEach(el=>el.disabled=true);saveDiagnostic();diagnosticQuestion()}
 document.getElementById('diag-form').onsubmit=e=>{e.preventDefault();submit(false)};document.getElementById('diag-skip').onclick=()=>submit(true);document.getElementById('diag-pause').onclick=home;
 input.focus({preventScroll:true});
}
function diagnosticReport(){
 if(!diagnostic){diagnosticSetup();return}
 if(diagNext(diagnostic)){diagnosticQuestion();return}
 const result=diagReview(diagnostic,progress),rows=Object.values(result.rows),checked=rows.filter(r=>r.events.length),ready=checked.filter(r=>r.state==='provisionally ready').length;
 const label=diagnostic.mode==='target'?diagCatalog[diagnostic.goal].name:'Broad starting check';
 diagnosticShell('Your learning pathway','<article class="diagnostic-article"><div class="tag">'+escapeHTML(label)+'</div><h2>What your check tells us</h2><div class="diag-metrics"><div><b>'+diagnostic.events.length+' / '+diagBudget(diagnostic)+'</b><span>questions used</span></div><div><b>'+checked.length+'</b><span>skills sampled</span></div><div><b>'+ready+'</b><span>provisionally ready</span></div></div><p>These are screening results, not mastery certificates. '+(result.budgetReached?'The current question limit was reached. Some skills may need more evidence.':'This check is complete.')+'</p><p class="muted">'+result.unsupported+' of the 117 matrix skills are not yet available. No claim is made about them.</p><div id="diag-report-controls" class="controls"></div><h2>Recommended next steps</h2><div id="diag-path"></div><h2>Evidence and uncertainty</h2><p class="muted">Two correct independent items give provisional readiness only. Mixed answers remain developing. Unchecked skills are not assumed secure.</p><div id="diag-evidence"></div></article>');
 const controls=document.getElementById('diag-report-controls');if(result.canFollowup)diagButton(controls,'Continue with up to 12 questions',()=>{diagFollowup(diagnostic);saveDiagnostic();diagnosticQuestion()},true,'diag-followup');diagButton(controls,'New focused or broad check',diagnosticSetup,false,'diag-report-new');diagButton(controls,'Print pathway',()=>window.print(),false,'diag-report-print');
 const path=document.getElementById('diag-path');
 if(!result.pathway.length)diagParagraph(path,checked.length?'No unresolved difficulty was observed in the sampled items. Use an independent mastery check before claiming a skill is secure.':'No responses have been recorded yet.');
 if(result.checks.length)diagParagraph(path,'Check these prerequisites before claiming readiness: '+result.checks.map(id=>diagCatalog[id].name).join('; ')+'. They are not automatically assigned as learning gaps.','diag-notice');
 if(result.missing.length)diagParagraph(path,'Teacher review needed: unsupported prerequisite IDs '+result.missing.join(', ')+'.','diag-notice');
 for(let entry of result.pathway){
  const row=result.rows[entry.id],box=document.createElement('section');box.className='diag-step';box.dataset.skill=entry.id;
  box.innerHTML='<div class="tag">'+(entry.actionable?'Ready to work on now':'Check prerequisites first')+' · '+entry.id+'</div><h3>'+escapeHTML(entry.name)+'</h3>';
  diagParagraph(box,entry.actionable?'Difficulty observed in the check.':'Check or revisit: '+entry.waiting.map(id=>diagCatalog[id]?.name||id).join('; ')+'.');
  if(entry.supports.length)diagParagraph(box,'Supports: '+entry.supports.map(id=>diagCatalog[id].name).join('; '),'muted');
  if(row.conflict)diagParagraph(box,'Earlier module mastery conflicts with this screening evidence. Recheck independently; the saved mastery record has not been overwritten.','diag-notice');
  const c=document.createElement('div');c.className='controls';box.append(c);diagButton(c,'Learn this skill',()=>{open(byId(entry.module));learn()},entry.actionable);diagButton(c,'Independent mastery check',()=>{open(byId(entry.module));start('Mastery')});path.append(box);
 }
 const evidence=document.getElementById('diag-evidence');
 for(let row of rows.filter(r=>r.events.length)){
  const d=document.createElement('details');d.className='diag-evidence';d.dataset.skill=row.id;
  d.innerHTML='<summary><b>'+escapeHTML(row.name)+'</b><span>'+escapeHTML(row.state)+(row.resolved?' · later mastery demonstrated':'')+'</span></summary>';
  diagParagraph(d,row.events.filter(e=>e.outcome==='correct').length+' of '+row.events.length+' independent responses correct.');
  if(row.prior||row.current)diagParagraph(d,'Module-level evidence at start: '+(row.prior?row.prior.status+' ('+row.prior.date+')':'none')+'. Current: '+(row.current?row.current.status+' ('+row.current.date+')':'none')+'.','muted');
  if(row.conflict)diagParagraph(d,'Conflicting evidence: independent recheck recommended.','diag-notice');
  for(let e of row.events){let p=document.createElement('p');p.className='diag-attempt';p.innerHTML='<span class="equation">'+mathHTML(e.item.q.prompt)+'</span><br>'+escapeHTML(e.outcome==='skipped'?'Not attempted':('Your answer: '+e.response+' · '+e.outcome))+(result.canFollowup?'':'<br>Expected: '+mathHTML(e.item.q.answer));d.append(p)}
  evidence.append(d);
 }
 if(result.incomplete.length)diagParagraph(evidence,'Further evidence needed: '+result.incomplete.map(id=>diagCatalog[id].name).join('; ')+'.','diag-notice');
 const unchecked=document.createElement('details');unchecked.className='diag-evidence';unchecked.innerHTML='<summary><b>Not checked ('+result.notChecked.length+')</b></summary>';
 diagParagraph(unchecked,result.notChecked.length?result.notChecked.map(id=>diagCatalog[id].name).join('; '):'All skills in this check’s scope have at least one response.');evidence.append(unchecked);
}
