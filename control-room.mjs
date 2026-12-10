export function openControlRoom(owner) {
  const dialog=document.createElement('dialog');
  dialog.className='v103dialog v13dialog';
  const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''});
  const button=(title,action)=>Object.assign(element('button',title),{type:'button',onclick:action});
  const key='rdu-control-room:'+owner;
  let controls=[];
  try { controls=JSON.parse(localStorage.getItem(key))||[]; } catch {}
  const list=element('div');
  const status=element('p');
  status.setAttribute('role','status');
  const close=button('×',()=>dialog.close());
  close.setAttribute('aria-label','Close Control Room');
  const setup=element('a','Connect Home Assistant on this PC');
  setup.href='http://127.0.0.1:4486/setup';
  setup.target='_blank';
  setup.rel='noopener';
  const pairing=Object.assign(element('input'),{type:'password',autocomplete:'off'});
  const pairingLabel=element('label','Local pairing code');
  pairingLabel.append(pairing);
  try { pairing.value=sessionStorage.getItem(key+':pairing')||''; } catch {}
  const editor=element('form');
  editor.hidden=true;
  const label=Object.assign(element('input'),{required:true,maxLength:48,placeholder:'Button name'});
  label.setAttribute('aria-label','Button name');
  const kind=element('select');
  kind.setAttribute('aria-label','Control type');
  kind.add(new Option('Alexa Command','command'));
  kind.add(new Option('Alexa Routine','routine'));
  const value=Object.assign(element('input'),{required:true,maxLength:80,placeholder:'For example, turn off Study'});
  value.setAttribute('aria-label','Command or routine name');
  kind.onchange=()=>{value.placeholder=kind.value==='routine'?'Exact Alexa routine name':'For example, turn off Study';};
  let editing=null;
  function edit(control) {
    editing=control?.id||null;
    label.value=control?.label||'';
    kind.value=control?.kind||'command';
    value.value=control?.value||'';
    kind.onchange();
    editor.hidden=false;
    label.focus();
  }
  function save(next) {
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { status.textContent='Could not save controls in this browser.';return; }
    controls=next;
    editor.hidden=true;
    draw();
  }
  editor.onsubmit=event=>{
    event.preventDefault();
    const input=value.value.trim();
    if (!label.value.trim()||!input||kind.value==='command'&&!/^turn (on|off) /i.test(input)){
      status.textContent='Enter a button name and an Alexa on/off command or routine name.';
      return;
    }
    const control={id:editing||crypto.randomUUID(),label:label.value.trim(),kind:kind.value,value:input};
    save(editing?controls.map(item=>item.id===editing?control:item):[...controls,control]);
  };
  editor.append(label,kind,value,element('button','Save Control'),button('Cancel',()=>{editor.hidden=true;}));
  function draw() {
    list.replaceChildren();
    if(!controls.length)list.append(element('p','Add an Alexa command or routine to get started.'));
    for(const control of controls){
      const row=element('div');
      row.append(button(control.label,event=>send(control,event.currentTarget)),
        button('Edit '+control.label,()=>edit(control)),
        button('Remove '+control.label,()=>save(controls.filter(item=>item.id!==control.id))));
      list.append(row);
    }
  }
  async function send(control,target) {
    if(!pairing.value.trim()){
      status.textContent='Connect Home Assistant on this PC, then enter the pairing code.';
      return;
    }
    target.disabled=true;
    status.textContent='Sending '+control.label+'…';
    try {
      const response=await fetch('http://127.0.0.1:4486/study',{
        method:'POST',headers:{'Content-Type':'application/json','X-Study-Pairing':pairing.value.trim()},
        body:JSON.stringify({kind:control.kind,value:control.value}),signal:AbortSignal.timeout(15000)
      });
      const result=await response.json();
      if(!response.ok||!result.success)throw Error(result.error||'Command failed.');
      try { sessionStorage.setItem(key+':pairing',pairing.value.trim()); } catch {}
      status.textContent=control.label+' command sent.';
    }catch(error){
      status.textContent=error instanceof TypeError?'The local Control Room is unavailable. Check Home Assistant or allow local network access if prompted.':error.message;
    }finally{target.disabled=false;}
  }
  dialog.append(close,element('h2','Control Room'),list,button('Add Control',()=>edit()),editor,setup,pairingLabel,status);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
