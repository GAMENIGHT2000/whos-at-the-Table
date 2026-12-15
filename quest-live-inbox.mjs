import {attachQuestBackground, playQuestRewardSound} from './quest-welcome.mjs';

const styles={Common:'standard',Rare:'rare',Epic:'achievement',Legendary:'construction'};
const feet=[[218,1047],[540,1052],[862,1047],[190,1313],[540,1318],[890,1311]];
const art=file=>new URL('./quest-post-office-art/'+file+'.png',import.meta.url).href;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const gemNames={ruby:'Ruby of Fortune',sapphire:'Sapphire of Wisdom',emerald:'Emerald of Growth',amethyst:'Amethyst of Time',topaz:'Topaz of Discovery',moonstone:'Moonstone of Luck',sunstone:'Sunstone of Energy',obsidian:'Obsidian of Protection',diamond:'Diamond of Prosperity',opal:'Opal of Friendship'};
function node(tag,text,css){
 const item=document.createElement(tag);
 if(text)item.textContent=text;
 if(css)item.className=css;
 return item;
}
function button(text,click){
 const el=node('button',text);
 el.type='button';el.onclick=click;return el;
}
function image(name,css){
 const item=node('img','',css);
 item.src=art(name);item.alt='';return item;
}
function position(el,x,y){
 el.style.setProperty('--x',x/10.8+'%');
 el.style.setProperty('--y',y/19.2+'%');
 return el;
}
function rewardLabel(reward){
 switch(reward.category){
  case 'creature':return reward.species+' · '+reward.rarity+' · Level 1';
  case 'bonusChest':return reward.tier+' bonus chest';
  case 'gems':return reward.quantity+' × '+gemNames[reward.item];
  case 'materials':return reward.quantity+' wood';
  default:return reward.quantity+' gold';
 }
}
const gemArt={ruby:'ruby_fortune',sapphire:'sapphire_wisdom',emerald:'emerald_growth',amethyst:'amethyst_time',topaz:'topaz_discovery',moonstone:'moonstone_luck',sunstone:'sunstone_energy',obsidian:'obsidian_protection',diamond:'diamond_prosperity',opal:'opal_friendship'};
function rewardArt(reward,type){
 if(reward.category==='coins')return 'gold_coin_single_v1';
 if(reward.category==='gems'&&gemArt[reward.item])return 'gem_'+gemArt[reward.item]+'_v1';
 if(reward.category==='creature')return 'creature_carrier_closed_v1';
 if(reward.category==='bonusChest')return 'parcel_'+type+'_closed_v1';
 return null;
}
async function opening(scene,type){
 if(reduce.matches)return;
 const file=art('post_office_parcel_'+(type==='standard'?'':type+'_')+'open_sheet_v1');
 const sheet=new Image();sheet.src=file;
 try{await sheet.decode();}catch{return;}
 if(!scene.isConnected)return;
 const sprite=node('span','','quest-opening');
 sprite.style.backgroundImage='url("'+file+'")';scene.append(sprite);
 const frames=Array.from({length:13},(_,i)=>{
  const frame=Math.min(i,11);
  return {backgroundPosition:(frame%4)*100/3+'% '+Math.floor(frame/4)*50+'%',offset:i/12,easing:'steps(1,end)'};
 });
 try{await sprite.animate(frames,{duration:1380,fill:'forwards'}).finished;}catch{}
 sprite.remove();
}
export async function openQuestInbox(api,host,exitQuest){
 if(!document.querySelector('link[data-quest-inbox]')){
  const css=node('link');css.rel='stylesheet';css.href=new URL('./quest-live-inbox.css',import.meta.url).href;css.dataset.questInbox='';document.head.append(css);
 }
 const dialog=node('section','','quest-inbox');
 dialog.setAttribute('aria-label','Quest Post Office');
 const title=node('h2','Quest Post Office'), status=node('p','Loading your chests…','quest-inbox-status');
 status.setAttribute('role','status');
 const header=node('header'),content=node('section');
 header.append(title,button('Back to RDU',exitQuest));
 dialog.append(header,status,content);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});host.append(dialog);header.querySelector('button').focus({preventScroll:true});
 attachQuestBackground(dialog,header);
 let page=0,data,busy=false;
 async function load(){
  data=await api({operation:'list'});
 }
 function inventory(){
  const list=Object.entries(data.inventory).map(([key,value])=>value+' '+(key==='coins'?'gold':gemNames[key]??key));
  const box=node('details');
  box.append(node('summary','Rewards and opening history'),node('p',list.length?list.join(' · '):'No opened rewards yet.'));
  for(const item of data.receipts)box.append(node('p',item.tier+' chest · '+rewardLabel(item.reward)));
  return box;
 }
 function table(){
  const pages=Math.max(1,Math.ceil(data.chests.length/6));
  page=Math.min(pages-1,page);
  const scene=node('div','','quest-table-scene');
  scene.append(image('jho_post_office_still_v1','quest-postmaster'),image('post_office_table_v1','quest-post-table'));
  for(const [index,chest] of data.chests.slice(page*6,page*6+6).entries()){
   const parcel=button('',()=>openChest(chest));parcel.className='quest-post-parcel';
   parcel.setAttribute('aria-label','Open '+chest.tier+' chest from '+chest.source);
   parcel.append(image('parcel_'+styles[chest.tier]+'_closed_v1'),node('span',chest.tier));
   scene.append(position(parcel,...feet[index]));
  }
  const arrows=node('nav');arrows.setAttribute('aria-label','Parcel pages');
  const left=button('‹ Previous',()=>{page--;table();});
  const right=button('Next ›',()=>{page++;table();});
  left.disabled=page===0;right.disabled=page+1===pages;
  arrows.append(left,node('span','Page '+(page+1)+' of '+pages),right);
  status.textContent=data.chests.length?'Select a chest to open.':'There are no unopened chests.';
  content.replaceChildren(scene,...(pages>1?[arrows]:[]),inventory());
 }
 async function openChest(chest){
  if(busy)return;busy=true;
  const type=styles[chest.tier],scene=node('div','','quest-closeup-scene');
  const closed=image('parcel_'+type+'_closed_v1','quest-selected-chest');
  scene.append(closed);content.replaceChildren(scene);status.textContent='Opening '+chest.tier.toLowerCase()+' chest…';
  try{
   const {reward}=await api({operation:'open',chestID:chest.id});
   if(!dialog.isConnected)return;
   closed.remove();await opening(scene,type);
   if(dialog.isConnected)playQuestRewardSound();
   scene.append(image('parcel_'+type+'_open_v1','quest-open-chest'));
   const icon=rewardArt(reward,type);
   if(icon)scene.append(image(icon,'quest-reward-picture'));
   status.textContent='You received '+rewardLabel(reward)+'.';
   const collect=button('Collect and return',async()=>{
    collect.disabled=true;
    try{await load();if(dialog.isConnected)table();}catch(error){status.textContent=error.message;collect.disabled=false;}
   });
   scene.onclick=()=>{if(!collect.disabled)collect.click();};
   content.append(collect);collect.focus();
  }catch(error){
   status.textContent=error.message;
   content.append(button('Retry opening',()=>openChest(chest)),button('Back to parcels',table));
  }finally{busy=false;}
 }
 try{await load();if(dialog.isConnected)table();}catch(error){status.textContent=error.message;}
}
