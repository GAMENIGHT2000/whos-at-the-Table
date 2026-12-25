const el=(tag,text,style)=>{
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(style)node.className=style;
 return node;
};
const button=(text,action)=>{
 const node=el('button',text);node.type='button';node.onclick=action;return node;
};
const image=(item,large=false)=>{
 const node=el('img');node.src=large?item.art:item.thumb;node.alt=item.name;
 if(!large)node.loading='lazy';
 node.width=large?256:96;node.height=node.width;
 return node;
};
function openDialog(title){
 const dialog=el('dialog',null,'themed-dialog');
 dialog.setAttribute('aria-label',title);
 const head=el('header');head.append(el('h2',title),button('Close',()=>dialog.close()));
 const body=el('div');
 dialog.append(head,body);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 return {dialog,body};
}
export function createThemedMeeples({api,onEquip,current,onNoticeCount}){
 let snapshot=null;
 const read=async()=>{snapshot=await api({operation:'read'});onNoticeCount?.(snapshot.state.notices.length);return snapshot;};
 const owned=(item)=>snapshot.state.owned[item.id];
 function requirement(item){
  const {availability,gameRules,achievementRules}=snapshot.catalog;
  const schedule=availability[item.id];
  if(schedule?.disabled||schedule?.until&&Date.parse(schedule.until)<=Date.now())return 'Currently unavailable.';
  if(schedule?.from&&Date.parse(schedule.from)>Date.now())return 'Available from '+new Date(schedule.from).toLocaleDateString()+'.';
  const game=gameRules.find(rule=>rule.theme===item.theme);
  if(game)return 'Play '+game.title+' in an approved Game Night session.';
  const award=achievementRules.find(rule=>rule.meepleId===item.id);
  if(award)return 'Earn the '+award.achievement+' achievement.';
  return 'Reserved for a future reward.';
 }
 const tile=(item,action,{showLock=true}={})=>{
  const node=button('',action);
  node.className='themed-tile';
  if(showLock&&!owned(item))node.classList.add('themed-locked');
  node.append(image(item),el('strong',item.name));
  if(showLock&&!owned(item))node.append(el('small','🔒 Locked'));
  if(current()===item.id)node.append(el('small','Equipped'));
  return node;
 };
 async function inspect(item,parent,notice,after){
  const {dialog,body}=openDialog(item.name);
  body.append(image(item,true),el('p',item.theme),el('p',owned(item)?'Earned '+new Date(owned(item).date).toLocaleDateString()+' · '+owned(item).source.label:requirement(item)));
  if(!owned(item))return;
  const status=el('p');status.setAttribute('role','status');
  const equip=button(current()===item.id?'Equipped':'Equip Now',async()=>{
   equip.disabled=true;
   try{
    await api({operation:'equip',id:item.id});
    onEquip(item.id);
    if(notice){await api({operation:'ack',id:notice.id});await read();}
    dialog.close();if(notice&&parent?.open)parent.close();
    if(after)await after();
   }catch(error){status.textContent=error.message;equip.disabled=false;}
  });
  equip.disabled=current()===item.id;
  body.append(equip,status);
 }
 async function openCollection(firstTheme=''){
  const {body,dialog}=openDialog('Themed Meeple Collection');
  const status=el('p','Loading collection…');body.append(status);
  try{await read();}catch(error){status.textContent=error.message;return;}
  if(!dialog.open)return;
  body.replaceChildren();
  const progress=el('p',Object.keys(snapshot.state.owned).length+' / '+snapshot.catalog.items.length+' themed meeples earned');
  const equipped=el('p','Equipped: '+(snapshot.catalog.items.find(i=>i.id===current())?.name||'Classic meeple'));
  const controls=el('div',null,'themed-controls');
  const filter=el('select');filter.setAttribute('aria-label','Theme');filter.add(new Option('All themes',''));
  for(const theme of new Set(snapshot.catalog.items.map(item=>item.theme)))filter.add(new Option(theme,theme));
  filter.value=firstTheme;
  const search=el('input');search.type='search';search.placeholder='Search character name';search.setAttribute('aria-label','Search character name');
  const only=el('input');only.type='checkbox';const label=el('label');label.append(only,document.createTextNode(' Unlocked only'));
  controls.append(search,filter,label);
  const sections=el('div');body.append(progress,equipped,controls,sections);
  const render=()=>{
   sections.replaceChildren();
   const recent=snapshot.catalog.items.filter(owned).sort((a,b)=>owned(b).date.localeCompare(owned(a).date)).slice(0,8);
   if(recent.length&&!filter.value&&!search.value){
    const section=el('section'),grid=el('div',null,'themed-grid');
    section.append(el('h3','Recently unlocked'),grid);
    for(const item of recent)grid.append(tile(item,()=>inspect(item,dialog)));
    sections.append(section);
   }
   const themes=[...new Set(snapshot.catalog.items.map(i=>i.theme))];
   for(const theme of themes.filter(t=>!filter.value||t===filter.value)){
    const all=snapshot.catalog.items.filter(i=>i.theme===theme);
    const filtered=all.filter(i=>i.name.toLowerCase().includes(search.value.trim().toLowerCase())&&(!only.checked||owned(i)));
    if(!filtered.length)continue;
    const section=el('section'), grid=el('div',null,'themed-grid');
    section.append(el('h3',theme+' · '+all.filter(owned).length+'/'+all.length),grid);
    for(const item of filtered)grid.append(tile(item,()=>inspect(item,dialog)));
    sections.append(section);
   }
   if(!sections.childElementCount)sections.append(el('p','No meeples match these filters.'));
  };
  search.oninput=filter.onchange=only.onchange=render;
  dialog.addEventListener('focusin',()=>{equipped.textContent='Equipped: '+(snapshot.catalog.items.find(i=>i.id===current())?.name||'Classic meeple');});
  render();
 }
 function formatNotice(notice){
  return notice.source.kind==='game'?'New Meeple Collection Unlocked!':'New Meeple Unlocked!';
 }
 function celebration(notice,after){
  const {dialog,body}=openDialog(formatNotice(notice));
  body.className='themed-celebration';
  body.append(el('p',notice.source.theme||notice.source.label));
  const grid=el('div',null,'themed-grid');
  for(const id of notice.ids){
   const item=snapshot.catalog.items.find(x=>x.id===id);
   if(item)grid.append(tile(item,()=>inspect(item,dialog,notice),{showLock:false}));
  }
  const status=el('p');status.setAttribute('role','status');
  const keep=button('Keep current meeple',async()=>{
   keep.disabled=true;
   try{await api({operation:'ack',id:notice.id});dialog.close();await after();}
   catch(error){status.textContent=error.message;keep.disabled=false;}
  });
  const actions=el('div',null,'themed-controls');
  actions.append(button('View Collection',()=>openCollection(notice.source.theme||'')),keep);
  if(notice.ids.length===1){
   const item=snapshot.catalog.items.find(x=>x.id===notice.ids[0]);
   if(item)body.append(image(item,true),el('h3',item.name),el('p',item.theme),
    button('Equip Now',()=>inspect(item,dialog,notice)));
  }else body.append(grid,el('p','Choose a meeple above to equip it now.'));
  body.append(actions,status);
  dialog.addEventListener('close',()=>void after(),{once:true});
 }
 async function notifications(host){
  try{await read();}catch{return;}
  if(!host.isConnected)return;
  host.replaceChildren();
  for(const notice of snapshot.state.notices){
   const card=el('article',null,'themed-notice');
   const grid=el('div',null,'themed-grid');
   for(const id of notice.ids){
    const item=snapshot.catalog.items.find(x=>x.id===id);
    if(item)grid.append(tile(item,()=>inspect(item,null,notice,refresh),{showLock:false}));
   }
   const refresh=()=>notifications(host);
   card.append(el('h3',formatNotice(notice)),el('p',notice.source.theme||notice.source.label),
    button('Change meeple now',()=>celebration(notice,refresh)),
    button('Keep current meeple',async(event)=>{
     const control=event.currentTarget;control.disabled=true;
     try{await api({operation:'ack',id:notice.id});await refresh();}
     catch(error){control.disabled=false;card.append(el('p',error.message));}
    }),grid);
   host.append(card);
  }
 }
 async function achievementRewards(host){
  try{await read();}catch{return;}
  if(!host.isConnected)return;
  host.replaceChildren(el('h3','Themed meeple rewards'));
  const grid=el('div',null,'themed-grid');host.append(grid);
  for(const reward of snapshot.catalog.achievementRules){
   const item=snapshot.catalog.items.find(x=>x.id===reward.meepleId);
   if(!item)continue;
   const node=tile(item,()=>inspect(item,null));
   node.append(el('small',reward.achievement));grid.append(node);
  }
 }
 async function admin(){
  const {body}=openDialog('Themed Meeple Administration');
  const status=el('p','Loading…');body.append(status);
  try{await read();}catch(error){status.textContent=error.message;return;}
  const member=el('input');member.placeholder='Approved member ID';member.setAttribute('aria-label','Approved member ID');
  const item=el('select');item.setAttribute('aria-label','Themed meeple');
  for(const row of snapshot.catalog.items)item.add(new Option(row.theme+' · '+row.name,row.id));
  const config=el('textarea');config.rows=14;config.setAttribute('aria-label','Editable reward configuration');
  const {items,...settings}=snapshot.catalog;config.value=JSON.stringify(settings,null,2);
  const report=el('pre');
  const act=(title,fn)=>button(title,async()=>{try{status.textContent='Working…';await fn();status.textContent='Done.';}catch(error){status.textContent=error.message;}});
  status.textContent='';
  body.append(member,item,act('Grant meeple',()=>api({operation:'grant',memberId:member.value.trim(),id:item.value})),
   act('Show unlock history',async()=>{const result=await api({operation:'owners',id:item.value});report.textContent=JSON.stringify(result.owners,null,2);}),
   el('h3','Release configuration'),config,act('Save configuration',()=>api({operation:'settings',config:JSON.parse(config.value)})),report);
 }
 return {read,openCollection,notifications,achievementRewards,admin};
}
