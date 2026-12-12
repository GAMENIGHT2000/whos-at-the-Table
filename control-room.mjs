export function openControlRoom(owner,runStudyOn) {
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
  const shared=element('a','Open shared Control Room');
  shared.href='https://joey.tail932da5.ts.net:8444/';
  shared.target='_blank';
  shared.rel='noopener';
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
    if(runStudyOn){
      const studyOn=button('Study On',async()=>{
        studyOn.disabled=true;
        status.textContent='Sending Study On…';
        try{status.textContent=await runStudyOn();}
        catch(error){status.textContent=error.name==='TypeError'||error.name==='TimeoutError'?'Could not confirm Study On. Check the lights before trying again.':error.message;}
        finally{studyOn.disabled=false;}
      });
      list.append(studyOn);
    }
    const visibleControls=runStudyOn?controls.filter(control=>control.label.trim().toLowerCase()!=='study on'):controls;
    if(!runStudyOn&&!visibleControls.length)list.append(element('p','Add an Alexa command or routine to get started.'));
    for(const control of visibleControls){
      const row=element('div');
      row.append(button(control.label,()=>send(control)),
        button('Edit '+control.label,()=>edit(control)),
        button('Remove '+control.label,()=>save(controls.filter(item=>item.id!==control.id))));
      list.append(row);
    }
  }
  function send(control) {
    const code=pairing.value.trim();
    if(!code){
      status.textContent='Connect Home Assistant on this PC, then enter the pairing code.';
      return;
    }
    try { sessionStorage.setItem(key+':pairing',code); } catch {}
    const form=element('form');
    form.method='post';
    form.action='http://127.0.0.1:4487/run';
    form.target='_blank';
    form.rel='noopener';
    form.hidden=true;
    for(const [name,value] of Object.entries({pairing:code,kind:control.kind,value:control.value})){
      form.append(Object.assign(element('input'),{type:'hidden',name,value}));
    }
    document.body.append(form);
    form.submit();
    form.remove();
    status.textContent='The local command tab shows whether Home Assistant accepted the command.';
  }
  dialog.append(close,element('h2','Control Room'),shared,list,button('Add Control',()=>edit()),editor,setup,pairingLabel,status);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
