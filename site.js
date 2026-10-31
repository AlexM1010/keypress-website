
document.getElementById('export-flow').addEventListener('click', () => {
  const status = document.getElementById('export-status');
  try {
    const projects = JSON.parse(localStorage.getItem('keypress-browser-tour-projects-v1') || '[]');
    const id = localStorage.getItem('keypress-browser-tour-last-project');
    const project = projects.find(item => item.id === id);
    if (!project) { status.textContent = 'Name your macro and save it in the editor first.'; return; }
    const {modifiedAt, subflow, ...flow} = project;
    const url = URL.createObjectURL(new Blob([JSON.stringify(flow, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = (project.name.replace(/[^a-z0-9 -]/gi, '').trim() || 'flow') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Saved flow downloaded. Check it in Keypress before running.';
  } catch { status.textContent = 'Browser storage is unavailable. Allow storage to save and download a flow.'; }
});

const editor=document.getElementById('tour-editor'), panel=document.getElementById('tour-panel');
const status=document.getElementById('tour-status'), progress=document.getElementById('tour-progress');
const stop=document.getElementById('tour-stop'), dismiss=document.getElementById('tour-dismiss');
const fields={'Task output':document.getElementById('task-output'),'Reply recipient':document.getElementById('reply-recipient'),'Reply subject':document.getElementById('reply-subject'),'Reply message':document.getElementById('task-output')};
const taskArea=document.getElementById('automation-lab');
const draftPreview=document.getElementById('draft-preview');
const taskState=document.getElementById('task-state'), taskLog=document.getElementById('task-log');
let running=false, hostRun=new AbortController();
const send=type=>editor.contentWindow.postMessage({channel:'keypress-tour',type},location.origin);
function end(message){
 running=false;hostRun.abort();status.textContent=message;stop.hidden=true;dismiss.hidden=false;
 document.querySelectorAll('.tour-highlight').forEach(el=>el.classList.remove('tour-highlight'));
}
function navigate(section){
 const target=document.getElementById(section);
 document.querySelectorAll('.tour-highlight').forEach(el=>el.classList.remove('tour-highlight'));
 target.classList.add('tour-highlight');
 target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
function resetTask(){
 for(const name of ['Reply recipient','Reply subject','Reply message'])fields[name].value='';
 draftPreview.hidden=true;
 taskState.textContent='Ready to draft';taskState.dataset.state='idle';
 taskLog.textContent='Task reset. Ready for your next run.';
}
document.getElementById('task-reset').addEventListener('click',resetTask);
function draftError(){
 if(!fields['Reply recipient'].value.trim()||!fields['Reply recipient'].checkValidity())return 'Add a valid recipient before saving the draft.';
 if(!fields['Reply subject'].value.trim()||!fields['Reply message'].value.trim())return 'Fill the subject and message before saving the draft.';
}
document.getElementById('reply-save').addEventListener('click',()=>{
 const error=draftError();if(error){taskState.textContent='Draft incomplete';taskLog.textContent=error;return;}
 document.getElementById('draft-recipient').textContent=fields['Reply recipient'].value;
 document.getElementById('draft-subject').textContent=fields['Reply subject'].value;
 document.getElementById('draft-message').textContent=fields['Reply message'].value;
 draftPreview.hidden=false;taskState.textContent='Draft saved';taskState.dataset.state='ready';
 taskLog.textContent='The fields are filled and the draft is ready for review. Nothing has been sent.';
 draftPreview.closest('.lab-result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
});
for(const name of ['Reply recipient','Reply subject','Reply message'])fields[name].addEventListener('input',()=>{
 if(!running){draftPreview.hidden=true;taskState.textContent='Unsaved changes';taskState.dataset.state='idle';}
});
function pause(ms,signal){return new Promise((resolve,reject)=>{
 const abort=()=>{clearTimeout(timer);reject(signal.reason);};
 const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);
 signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
});}
async function act(action,signal){
 signal.throwIfAborted();
 if(action.kind==='click'){
  const button=[...document.querySelectorAll('[data-demo-click],[data-tour-target]')].find(el=>el.getAttribute('aria-label')===action.name||el.dataset.demoClick===action.name);
  if(!button)throw new Error('This browser flow can only click named targets on this page.');
  if(action.name==='Save draft'){const error=draftError();if(error)throw new Error(error);}
  button.click();return {};
 }
 if(action.kind==='find'){
  const field=fields[action.name];if(!field)throw new Error('Find Target can only find the task fields.');
  const disclosure=field.closest('details');if(disclosure)disclosure.open=true;
  field.scrollIntoView({behavior:'instant',block:'center'});
  const r=field.getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height};
 }
 if(action.kind==='read'){
  const field=[...new Set(Object.values(fields))].find(el=>{const r=el.getBoundingClientRect();return action.x>=r.left+scrollX&&action.x<=r.right+scrollX&&action.y>=r.top+scrollY&&action.y<=r.bottom+scrollY;});
  if(!field)throw new Error('Read Element must point at a task field. Run Find Target immediately before reading.');
  field.scrollIntoView({behavior:'instant',block:'center'});
  return {text:field.value.slice(0,400)};
 }
 if(action.kind==='type'){
  if(!['Task output','Reply recipient','Reply subject','Reply message'].includes(action.name)||typeof action.text!=='string'||action.text.length>400||!Number.isFinite(action.perKeyDelay)||action.perKeyDelay<0||action.perKeyDelay>50)throw new Error('Typing is limited to the demo reply fields.');
  const field=fields[action.name];field.scrollIntoView({behavior:'instant',block:'center'});field.focus({preventScroll:true});if(field.type!=='email')field.setSelectionRange(field.value.length,field.value.length);
  draftPreview.hidden=true;taskState.textContent='Typing';taskLog.textContent='The canvas is filling '+action.name.toLowerCase()+'.';
  for(const char of action.text){signal.throwIfAborted();if(field.type==='email')field.value+=char;else field.setRangeText(char,field.selectionStart,field.selectionEnd,'end');field.dispatchEvent(new Event('input',{bubbles:true}));await pause(action.perKeyDelay,signal);}
  return {};
 }
 if(action.kind==='scroll'){
  if(!['Down','Up','Left','Right'].includes(action.direction)||!Number.isInteger(action.distance)||action.distance<0||action.distance>20)throw new Error('Unsupported browser scroll.');
  const amount=action.distance*40;window.scrollBy({top:action.direction==='Down'?amount:action.direction==='Up'?-amount:0,left:action.direction==='Right'?amount:action.direction==='Left'?-amount:0,behavior:'instant'});return {};
 }
 throw new Error('Unsupported website action.');
}
stop.addEventListener('click',()=>{hostRun.abort();send('stop');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&running){hostRun.abort();send('stop');}});
dismiss.addEventListener('click',()=>panel.hidden=true);
// Opening the editor afresh: any run is stopped, the task area is put back, and the editor's own
// address says what to open (reset: the starting macro; guided: the guided tour, which then runs).
function reopenEditor(change){
 hostRun.abort();send('stop');running=false;panel.hidden=true;taskArea.hidden=true;resetTask();
 document.querySelectorAll('.tour-highlight').forEach(el=>el.classList.remove('tour-highlight'));
 const url=new URL(editor.src);url.searchParams.delete('reset');url.searchParams.delete('guided');change(url.searchParams);editor.src=url.href;
}
document.getElementById('reset-tour').addEventListener('click',()=>reopenEditor(params=>params.set('reset','1')));
document.getElementById('guided-tour').addEventListener('click',()=>{
 reopenEditor(params=>params.set('guided','1'));
 document.getElementById('playground').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
});
// An older saved copy this version cannot open is left alone; the editor opens the starting macro
// and says so here, quietly, with a way to remove it.
const olderCopy=document.getElementById('older-copy'),olderCopyText=document.getElementById('older-copy-text');
const olderCopyMessage=olderCopyText.textContent;
document.getElementById('older-copy-remove').addEventListener('click',()=>send('remove-older-copy'));
document.getElementById('older-copy-dismiss').addEventListener('click',()=>{olderCopy.hidden=true;});
document.querySelectorAll('[data-tour-target]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.tourTarget)));
window.addEventListener('message',async event=>{
 if(event.origin!==location.origin||event.source!==editor.contentWindow||event.data?.channel!=='keypress-tour')return;
 const data=event.data;
 if(data.type==='older-copy'){olderCopyText.textContent=olderCopyMessage;olderCopy.hidden=false;return;}
 if(data.type==='older-copy-failed'){olderCopyText.textContent='The older copy could not be removed: '+String(data.message||'try again.').slice(0,200);olderCopy.hidden=false;return;}
 if(data.type==='older-copy-removed'){olderCopy.hidden=true;reopenEditor(()=>{});return;}
 if(data.type==='started'){
  taskArea.hidden=false;
  hostRun.abort();hostRun=new AbortController();running=true;panel.hidden=false;stop.hidden=false;dismiss.hidden=true;
  progress.removeAttribute('value');status.textContent='The canvas flow is running. Stop or Esc ends the run.';
 }else if(data.type==='progress'){
  status.textContent='Step '+data.step+' · '+data.action.name.replace(/([a-z])([A-Z])/g,'$1 $2')+(data.action.iteration>1?' · visit '+data.action.iteration:'');
 }else if(data.type==='action'){
  let result,error;
  try{if(!running)throw new Error('The canvas run is no longer active.');result=await act(data.action,hostRun.signal);}catch(e){error=e.message||'Action stopped.';}
  editor.contentWindow.postMessage({channel:'keypress-tour',type:'ack',requestID:data.requestID,result,error},location.origin);
 }else if(data.type==='finished'){
  if(taskState.textContent==='Typing'){taskState.textContent='Message written';taskState.dataset.state='ready';taskLog.textContent='The flow filled its fields. Add a Click on Save draft to save it for review.';}
  progress.max=1;progress.value=1;end('Flow complete. Edit the canvas and press its Run button again.');
 }else if(data.type==='stopped')end('Flow stopped. Return to the canvas to run it again.');
 else if(data.type==='error'){panel.hidden=false;end(data.message);}
});

// Decorative motion pauses with the footer switch, a reduced-motion setting or a hidden tab.
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle=document.getElementById('motion-toggle');
let motionPaused=false;
const still=()=>motionPaused||motionPreference.matches||document.hidden;
function updateMotion(){
 document.body.classList.toggle('motion-paused',still());
 motionToggle.setAttribute('aria-pressed',String(motionPaused));
 motionToggle.setAttribute('aria-label',motionPaused?'Resume decorative animations':'Pause decorative animations');
 motionToggle.firstChild.textContent=motionPaused?'Motion off':'Motion on';
 hero.motion();
}

// The hero: Keypress shows it, reads it and runs it, three times round, then rests on the run.
// Choosing a stage stops the loop there. With motion paused each stage is a still picture.
const hero=(()=>{
 const steps=[...document.querySelectorAll('#hero-list .h-step')];
 const state=document.getElementById('hero-state'),stateText=document.getElementById('hero-state-text');
 const keys=document.getElementById('hero-keys'),toast=document.getElementById('hero-toast');
 const chip=document.getElementById('hero-edit'),name=chip.textContent;
 const stages=[...document.querySelectorAll('.h-caption button')];
 let timers=[],rounds=0,stage=2,looping=true;
 const later=(ms,f)=>timers.push(setTimeout(f,ms));
 const show=(kind,text)=>{state.dataset.kind=kind;stateText.textContent=text;};
 function clear(){
  timers.forEach(clearTimeout);timers=[];
  steps.forEach(s=>s.classList.remove('h-now','h-did','h-hidden'));
  chip.classList.remove('h-edit');chip.textContent=name;
  keys.classList.remove('h-on','h-press');toast.classList.remove('h-on');
 }
 function mark(i){stage=i;stages.forEach((b,j)=>j===i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));}
 function picture(i){
  clear();mark(i);
  if(i===0)show('rec','Recorded');
  else if(i===1){chip.classList.add('h-edit');show('','Editing');}
  else{steps.forEach(s=>s.classList.add('h-did'));show('done','Worked');toast.classList.add('h-on');}
 }
 function record(){
  clear();mark(0);show('rec','Recording');steps.forEach(s=>s.classList.add('h-hidden'));
  steps.forEach((s,i)=>later(450+i*520,()=>s.classList.remove('h-hidden')));
  if(looping)later(450+steps.length*520+600,read);
 }
 function read(){
  clear();mark(1);show('','Editing');
  later(500,()=>{chip.classList.add('h-edit');chip.textContent='order owner';});
  later(1500,()=>{chip.textContent=name;});
  later(2600,()=>chip.classList.remove('h-edit'));
  if(looping)later(3200,run);
 }
 function run(){
  clear();mark(2);show('','Ready');keys.classList.add('h-on');
  later(700,()=>keys.classList.add('h-press'));
  later(950,()=>{keys.classList.remove('h-press');show('run','Running');});
  steps.forEach((s,i)=>later(1100+i*560,()=>{steps.forEach(x=>x.classList.remove('h-now'));s.classList.add('h-now');if(i)steps[i-1].classList.add('h-did');}));
  const end=1100+steps.length*560;
  later(end,()=>{steps.forEach(x=>{x.classList.remove('h-now');x.classList.add('h-did');});show('done','Worked');keys.classList.remove('h-on');toast.classList.add('h-on');});
  if(looping&&++rounds<3)later(end+2600,record);
 }
 const play=[record,read,run];
 stages.forEach((b,i)=>b.addEventListener('click',()=>{looping=false;still()?picture(i):play[i]();}));
 return {motion(){if(still())picture(stage);else if(looping&&!timers.length)record();}};
})();
motionToggle.addEventListener('click',()=>{motionPaused=!motionPaused;updateMotion();});
motionPreference.addEventListener('change',updateMotion);
document.addEventListener('visibilitychange',updateMotion);
updateMotion();

// What people hand over: four examples as tabs, with arrow keys between them.
const caseTabs=[...document.querySelectorAll('.h-tabs [role=tab]')];
function chooseCase(tab,focus){
 for(const t of caseTabs){
  const on=t===tab;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;
  document.getElementById(t.getAttribute('aria-controls')).hidden=!on;
 }
 if(focus)tab.focus();
}
caseTabs.forEach((tab,i)=>{
 tab.addEventListener('click',()=>chooseCase(tab));
 tab.addEventListener('keydown',e=>{
  const step={ArrowRight:1,ArrowLeft:-1}[e.key];if(!step)return;
  e.preventDefault();chooseCase(caseTabs[(i+step+caseTabs.length)%caseTabs.length],true);
 });
});

// Time back: the visitor's own numbers, 21 working days a month.
const calcTimes=document.getElementById('calc-times'),calcMins=document.getElementById('calc-mins');
function timeBack(){
 document.getElementById('calc-times-out').textContent=calcTimes.value+'×';
 document.getElementById('calc-mins-out').textContent=calcMins.value+' min';
 const hours=calcTimes.value*calcMins.value*21/60;
 document.getElementById('calc-hours').textContent=hours>=10?String(Math.round(hours)):hours.toFixed(1);
}
calcTimes.addEventListener('input',timeBack);calcMins.addEventListener('input',timeBack);timeBack();
