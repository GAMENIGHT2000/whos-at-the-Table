const tiers=['Common','Rare','Epic','Legendary'];
const difficulties=['Beginner','Easy','Intermediate','Advanced','Exceptional'];
const categories=[['coins','Coins'],['materials','Materials'],['gems','Gems'],['creature','Creature'],['bonusChest','Bonus chest']];
function make(tag,text){
 const element=document.createElement(tag);
 if(text)element.textContent=text;
 return element;
}
function action(label,run){
 const button=make('button',label);
 button.type='button';button.onclick=run;
 return button;
}
function numberField(label,value,min,max,onChange){
 const row=make('label',label+' ');
 const field=make('input');field.type='number';field.value=value;field.min=min;field.max=max;
 field.addEventListener('input',()=>onChange(field.valueAsNumber));
 row.append(field);return row;
}
function selectField(label,values,selected,onChange){
 const row=make('label',label+' ');
 const select=make('select');
 for(const value of values)select.add(new Option(value,value));
 select.value=selected;select.onchange=()=>onChange(select.value);row.append(select);return row;
}

export async function openQuestChestAdmin(api){
 const dialog=make('dialog');dialog.setAttribute('aria-label','Quest Administration');
 dialog.style.cssText='width:min(92vw,46rem);max-height:85vh;overflow:auto';
 const close=action('Close',()=>dialog.close());
 const title=make('h2','Quest Administration');
 const status=make('p','Loading live achievement settings…');status.setAttribute('role','status');
 const panel=make('div');
 dialog.append(close,title,status,panel);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();
 try{
  let {settings,defaults,version,draftRevision,hasDraft}=await api({operation:'read'});
  const summary=make('p');const explain=make('p','Approved Game Log reviews grant Quest chests. Players collect them from More → Quest Post Office. Publishing affects future approvals.');
  const editor=make('div');
  const tabs=make('div');
  const footer=make('div');
  let tab='Loot odds',tier='Common',filter='',saving=false;
  const updateSummary=()=>summary.textContent='Published version '+version+(hasDraft?' · Draft saved':'');
  const render=()=>{
   editor.replaceChildren();
   if(tab==='Play rewards'){
    editor.append(make('p','Only President-approved logs qualify. Granted rewards stay with players after corrections.'));
    for(const [key,label] of [['participation','Participation chests'],['competitiveWin','Extra competitive-win chests'],['cooperativeExtra','Extra cooperative chests'],['dailyCap','Daily cap (0 means no cap)']]){
     editor.append(numberField(label,settings.rules[key],0,key==='dailyCap'?100:10,value=>settings.rules[key]=value),make('br'));
    }
   }else if(tab==='Achievements'){
    const search=make('input');search.type='search';search.placeholder='Filter achievements';search.value=filter;
    search.setAttribute('aria-label','Filter achievements');
    const results=make('div');
    function list(){
     results.replaceChildren();
     const matches=settings.awards.filter(row=>row.name.toLowerCase().includes(filter.toLowerCase()));
     if(!matches.length)results.append(make('p','No matching achievements.'));
     for(const row of matches){
      const section=make('fieldset');
      section.append(make('legend',row.name+' · '+row.level),make('p',row.description));
      const enabled=make('input');enabled.type='checkbox';enabled.checked=row.enabled;enabled.onchange=()=>row.enabled=enabled.checked;
      const label=make('label','Chest reward enabled ');label.append(enabled);section.append(label);
      section.append(selectField('Difficulty',difficulties,row.difficulty,value=>row.difficulty=value),
       selectField('Chest',tiers,row.tier,value=>row.tier=value),
       numberField('Quantity',row.quantity,1,10,value=>row.quantity=value));
      results.append(section);
     }
    }
    search.oninput=()=>{filter=search.value;list();};
    editor.append(search,results);list();
   }else{
    editor.append(selectField('Chest type',tiers,tier,value=>{tier=value;render();}));
    const table=settings.loot[tier],total=make('p');
    const update=()=>total.textContent='Total: '+Object.values(table.probabilities).reduce((sum,value)=>sum+value,0)+'% (must be 100%)';
    editor.append(total);
    for(const [key,label] of categories){
     const group=make('fieldset');group.append(make('legend',label));
     group.append(numberField('Chance (%)',table.probabilities[key],0,100,value=>{table.probabilities[key]=value;update();}));
     if(table.quantities[key]){
      for(const [i,name] of ['Minimum','Maximum'].entries())group.append(numberField(name,table.quantities[key][i],1,10000,value=>table.quantities[key][i]=value));
     }
     editor.append(group);
    }
    update();
   }
  };
  async function save(operation){
   if(saving)return;
   if(operation==='publish'&&!confirm('Publish this reward configuration? Existing chests and player data stay unchanged.'))return;
   saving=true;
   try{
    const saved=await api({operation,settings,draftRevision});
    version=saved.version;draftRevision=saved.draftRevision;hasDraft=operation==='draft';updateSummary();
    status.textContent=hasDraft?'Draft saved.':'Reward configuration published.';
   }catch(error){status.textContent=error.message;}
   finally{saving=false;}
  }
  for(const name of ['Loot odds','Play rewards','Achievements'])tabs.append(action(name,()=>{tab=name;render();}));
  footer.append(action('Restore recommended defaults',()=>{settings=structuredClone(defaults);render();status.textContent='Defaults loaded for review. Save or publish to keep them.';}),
   action('Save draft',()=>save('draft')),action('Publish settings',()=>save('publish')));
  panel.append(summary,explain,tabs,editor,footer);updateSummary();render();status.textContent='';
 }catch(error){status.textContent=error.message;}
}
