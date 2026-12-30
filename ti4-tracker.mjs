import {CARDS,newTracker,nextPicker,transition} from './ti4-state.mjs';

const RULES='https://images-cdn.fantasyflightgames.com/filer_public/51/55/51552c7f-c05c-445b-84bf-4b073456d008/ti10_pok_living_rules_reference_20_web.pdf';
const colors=['#fd7262','#6ebaff','#ffda75','#8cdb67','#c696ff','#ff9cda','#a3e0df','#dadde4'];
function element(tag,text='',className=''){
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=className;
  return el;
}
function labelled(text,input){
  const label=element('label',text);
  label.append(input);
  return label;
}
function select(options){
  const field=element('select');
  for(const [value,label] of options)field.add(new Option(label,value));
  return field;
}
export function mountTracker(root,{uid,allowed}){
  if(!uid||!allowed())return;
  const key='rdu:ti4:v1:'+uid;
  let raw=localStorage.getItem(key);
  const empty=()=>({active:null,archives:[],undo:[]});
  let data=raw?JSON.parse(raw):empty();
  let historical=null,editing=false,notice='',lastAction=-Infinity;
  function button(label,callback,disabled=false){
    const b=element('button',label);
    b.type='button';
    b.disabled=disabled;
    b.onclick=()=>{
      if(!allowed())return;
      try{notice='';callback();}
      catch(error){notice=error.message;render();}
    };
    return b;
  }
  function save(next){
    if(!allowed())return;
    if(localStorage.getItem(key)!==raw){
      raw=localStorage.getItem(key);
      data=raw?JSON.parse(raw):empty();
      throw new Error('The save changed in another tab. Review the updated tracker.');
    }
    const serialized=JSON.stringify(next);
    localStorage.setItem(key,serialized);
    raw=serialized;
    data=next;
    render();
  }
  function act(type,fields={}){
    const now=performance.now();
    if(now-lastAction<220)return;
    lastAction=now;
    save({...data,active:transition(data.active,{type,...fields}),undo:[...data.undo.slice(-39),data.active]});
  }
  function setup(){
    const form=element('form','','ti4-setup');
    const count=select(Array.from({length:6},(_,i)=>[i+3,String(i+3)]));
    count.value='5';
    const goal=select([[10,'10 points'],[14,'14 points']]);
    const speaker=select([]);
    const seats=element('div','','ti4-grid');
    let fields=[];
    function draw(){
      const old=fields;
      fields=[];
      seats.replaceChildren();
      speaker.replaceChildren();
      for(let i=0;i<Number(count.value);i++){
        const name=element('input');
        name.value=old[i]?.name.value??'';
        name.maxLength=40;
        name.required=true;
        const faction=element('input');
        faction.value=old[i]?.faction.value??'';
        faction.maxLength=40;
        const color=element('input');
        color.type='color';
        color.value=old[i]?.color.value??colors[i];
        fields.push({name,faction,color});
        speaker.add(new Option('Seat '+(i+1),i));
        const seat=element('div','','ti4-panel');
        seat.append(labelled('Seat '+(i+1)+' name',name),labelled('Faction (optional)',faction),labelled('Color',color));
        seats.append(seat);
      }
    }
    count.onchange=draw;
    draw();
    const submit=element('button','Start Game');
    submit.type='submit';
    const error=element('p');
    error.setAttribute('role','status');
    form.append(labelled('Players in clockwise order',count),labelled('Victory goal',goal),labelled('Starting speaker',speaker),seats,submit,error);
    form.onsubmit=event=>{
      event.preventDefault();
      if(!allowed())return;
      try{
        const players=fields.map(({name,faction,color})=>({name:name.value.trim(),faction:faction.value.trim(),color:color.value}));
        if(new Set(players.map(p=>p.color)).size!==players.length)throw new Error('Choose a distinct color for each player.');
        save({...data,active:newTracker(players,Number(goal.value),Number(speaker.value)),undo:[]});
      }catch(err){error.textContent=err.message;}
    };
    return form;
  }
  function render(){
    root.replaceChildren();
    if(!allowed())return;
    const status=element('p',notice,'ti4-notice');
    status.setAttribute('role','status');
    const rules=element('a','Official TI4 rules');
    rules.href=RULES;
    rules.target='_blank';
    rules.rel='noopener';
    root.append(element('h2','Twilight Imperium 4'),element('p','Prophecy of Kings table companion · Saves in this browser'),rules,status);
    const s=historical??data.active;
    if(!s)root.append(setup());
    else drawGame(s);
    if(!historical&&data.archives.length){
      const list=element('details');
      list.append(element('summary','Archived games'));
      data.archives.forEach(record=>list.append(button(record.players.map(p=>p.name).join(', ')+' · Round '+record.round,()=>{historical=record;render();})));
      root.append(list);
    }
  }
  function drawGame(s){
    const readOnly=historical!==null;
    const scores=element('div','','ti4-grid');
    const tools=element('div','','ti4-tools');
    root.append(element('h3','Victory points · Goal '+s.goal),scores,tools);
    s.players.forEach((p,index)=>{
      const score=element('div','','ti4-panel');
      score.style.setProperty('--accent',p.color);
      score.append(element('strong',p.name+(s.speaker===index?' · Speaker':'')),element('p',String(p.score),'ti4-points'));
      if(p.faction)score.append(element('small',p.faction));
      if(editing&&!readOnly){
        const minus=button('−',()=>act('score',{index,delta:-1}),!p.score);
        const plus=button('+',()=>act('score',{index,delta:1}));
        minus.setAttribute('aria-label','Subtract one point from '+p.name);
        plus.setAttribute('aria-label','Add one point to '+p.name);
        score.append(minus,plus);
      }
      scores.append(score);
    });
    if(readOnly)tools.append(button('Return to live tracker',()=>{historical=null;render();}));
    else{
      tools.append(button(editing?'Done editing':'Edit scores',()=>{editing=!editing;render();}),
        button('Undo',()=>save({...data,active:data.undo.at(-1),undo:data.undo.slice(0,-1)}),!data.undo.length));
      const speaker=select(s.players.map((p,index)=>[index,p.name]));
      speaker.value=s.speaker;
      speaker.disabled=s.phase==='strategy'&&s.picks.length>0;
      speaker.onchange=()=>act('speaker',{index:Number(speaker.value)});
      tools.append(labelled('Speaker',speaker));
    }
    const picker=nextPicker(s);
    const phase=s.phase==='strategy'?(picker===null?'Picks complete':'Strategy pick · '+s.players[picker].name)
      :s.phase==='action'?'Current turn · '+s.players[s.active].name+(s.override.length?' · Manual initiative':'')
      :s.phase==='status'?'Status phase':s.phase==='agenda'?'Agenda phase':'Round complete';
    root.append(element('h3','Round '+s.round+' · '+phase+(readOnly?' · Read only':'')));
    const grid=element('div','','ti4-grid ti4-strategy');
    CARDS.forEach(([name,color,primary,secondary],index)=>{
      const card=s.cards[index],assigned=card.owner!==null;
      const passed=assigned&&s.passed.includes(card.owner),active=assigned&&!passed&&s.active===card.owner;
      const tile=element('article','','ti4-panel');
      tile.style.setProperty('--accent',color);
      const art=element('img','','ti4-card-art');
      art.alt='';
      art.loading='lazy';
      art.src=new URL('./art/ti4/ti4_card_'+String(index+1).padStart(2,'0')+'_'+name.toLowerCase()+'.webp',import.meta.url).href;
      tile.append(art);
      tile.dataset.state=passed?'passed':active?'active':assigned?'assigned':'available';
      tile.append(element('h4',(index+1)+' · '+name));
      if(passed)tile.append(element('strong','PASSED','ti4-passed'));
      tile.append(element('p',assigned?s.players[card.owner].name+(active?' · Current Turn':'')+(card.used?' · Used':'')
        :'Unselected · '+card.goods+' trade goods'));
      if(card.awarded)tile.append(element('small',card.awarded+' trade goods collected'));
      tile.append(element('strong','Primary'),element('p',primary),element('strong','Secondary'),element('p',secondary));
      if(!readOnly&&s.phase==='strategy')tile.append(button('Assign '+name,()=>act('pick',{index}),assigned||picker===null));
      if(!readOnly&&s.phase==='action'&&active)tile.append(button('Mark '+name+' used',()=>act('used',{index}),card.used));
      grid.append(tile);
    });
    root.append(grid);
    if(!readOnly)drawActions(s,picker);
  }
  function drawActions(s,picker){
    const actions=element('div','','ti4-tools');
    root.append(actions);
    if(s.phase==='strategy')actions.append(button('Undo last pick',()=>act('unpick'),!s.picks.length),
      button('Start action phase',()=>act('start'),picker!==null));
    if(s.phase==='action')actions.append(button('Pass',()=>act('pass')),button('Next turn',()=>act('next')),
      button('Override initiative',()=>{
        const text=prompt('Seat numbers in initiative order, separated by commas.');
        if(text!==null)act('override',{value:text.split(',').map(id=>Number(id.trim())-1)});
      }));
    if(s.phase==='status'){
      root.append(element('p','Score objectives, reveal the next objective, draw cards, remove and redistribute tokens, ready cards, repair units and return strategy cards.'));
      const agenda=element('input');
      agenda.type='checkbox';
      agenda.checked=s.agenda;
      actions.append(labelled('Mecatol Rex custodians token removed',agenda),
        button('Complete status phase',()=>act('status',{value:agenda.checked})));
    }
    if(s.phase==='agenda'){
      root.append(element('p','Resolve both agendas at the table, then ready planets.'));
      actions.append(button('Complete agenda phase',()=>act('agenda')));
    }
    if(s.phase==='complete')actions.append(button('End round and start strategy',()=>act('round')));
    const history=select([['','Live round'],...s.history.map((record,index)=>[index,'Round '+record.round])]);
    history.onchange=()=>{if(history.value!==''){historical=s.history[Number(history.value)];render();}};
    actions.append(labelled('Round history',history),button('Archive game',()=>{
      if(confirm('Archive the current game and return to setup?'))save({active:null,archives:[...data.archives,s],undo:[]});
    }));
  }
  render();
}
