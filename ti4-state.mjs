export const CARDS = [
  ['Leadership','#ff826c','Gain three command tokens, then optionally spend influence for more.','Spend influence for command tokens at a rate of three per token.'],
  ['Diplomacy','#ffad74','Protect an eligible non-Mecatol system by adding opponents’ command tokens, then ready up to two exhausted planets.','Spend a strategy token to ready up to two exhausted planets.'],
  ['Politics','#ffd36e','Appoint a speaker other than the current speaker, draw two action cards, and arrange the top two agendas.','Spend a strategy token to draw two action cards.'],
  ['Construction','#87dba0','Place a PDS or space dock, then optionally place another PDS on controlled planets.','Spend a strategy token in a system and place a PDS or space dock on a controlled planet there.'],
  ['Trade','#6ae0da','Gain three trade goods, replenish commodities, and choose who may replenish for free.','Replenish commodities by spending a strategy token unless the Trade player waived that cost.'],
  ['Warfare','#76bdf9','Recover one of your board command tokens, gain a command token, and redistribute your command pools.','Spend a strategy token to produce with a space dock in your home system.'],
  ['Technology','#bfabff','Research one technology, then optionally pay five resources to research another.','Spend a strategy token and four resources to research one technology.'],
  ['Imperial','#ff9fd4','Optionally score a qualifying public objective. Gain a point if you control Mecatol Rex, otherwise you may draw a secret objective.','Spend a strategy token to draw a secret objective.']
];
const freshCards = goods => CARDS.map((_,i)=>({owner:null,used:false,goods:goods?.[i]??0,awarded:0}));
const requireState=(condition,message)=>{if(!condition)throw new Error(message);};
export function newTracker(players,goal,speaker=0){
  requireState(players.length>=3&&players.length<=8,'Choose three to eight players.');
  requireState(players.every(p=>p.name.trim())&&[10,14].includes(goal)&&Number.isInteger(speaker)&&speaker>=0&&speaker<players.length,'Enter player names and valid setup choices.');
  return {id:crypto.randomUUID(),goal,players:players.map(p=>({...p,score:0})),speaker,round:1,
    phase:'strategy',cards:freshCards(),picks:[],passed:[],active:null,override:[],agenda:false,history:[]};
}
const pickLimit=s=>s.players.length<=4?2:1;
export const nextPicker=s=>s.picks.length<s.players.length*pickLimit(s)?(s.speaker+s.picks.length)%s.players.length:null;
export function turnOrder(s){
  if(s.override.length)return s.override;
  return [...new Set(s.cards.map(c=>c.owner).filter(id=>id!==null))];
}
export function transition(previous,{type,index,delta,value}){
  const s=structuredClone(previous);
  const card=s.cards[index], player=s.players[index];
  switch(type){
    case 'pick': {
      const id=nextPicker(s);
      requireState(s.phase==='strategy'&&card?.owner===null&&id!==null,'That card is unavailable.');
      card.owner=id;card.awarded=card.goods;card.goods=0;s.picks.push(index);
      break;
    }
    case 'unpick': {
      requireState(s.phase==='strategy'&&s.picks.length,'There is no pick to reverse.');
      const last=s.cards[s.picks.pop()];
      last.owner=null;last.goods=last.awarded;last.awarded=0;
      break;
    }
    case 'start':
      requireState(s.phase==='strategy'&&nextPicker(s)===null,'Finish assigning cards first.');
      s.cards.forEach(c=>{if(c.owner===null)c.goods++;});
      s.phase='action';s.active=turnOrder(s)[0];
      break;
    case 'used':
      requireState(s.phase==='action'&&card?.owner!==null&&card?.owner===s.active&&!card.used,'Only the current player can use a ready card.');
      card.used=true;
      break;
    case 'pass':
    case 'next': {
      requireState(s.phase==='action','The action phase is complete.');
      if(type==='pass'){
        requireState(s.cards.every(c=>c.owner!==s.active||c.used),'Use all of this player’s assigned cards before passing.');
        s.passed.push(s.active);
      }
      const order=turnOrder(s), at=order.indexOf(s.active);
      s.active=order.map((_,step)=>order[(at+step+1)%order.length]).find(id=>!s.passed.includes(id))??null;
      if(s.active===null)s.phase='status';
      break;
    }
    case 'score':
      requireState(player&&[1,-1].includes(delta)&&player.score+delta>=0,'Invalid score adjustment.');
      player.score+=delta;break;
    case 'speaker':
      requireState(player,'Choose a speaker.');s.speaker=index;break;
    case 'rename':
      requireState(player&&typeof value==='string'&&value.trim(),'Enter a name.');
      player.name=value.trim().slice(0,40);break;
    case 'override':
      requireState(s.phase==='action'&&Array.isArray(value)&&value.length===s.players.length&&new Set(value).size===value.length&&value.every(id=>Number.isInteger(id)&&s.players[id]),'Enter each seat number exactly once.');
      s.override=value;break;
    case 'status':
      requireState(s.phase==='status','Finish the action phase first.');
      s.agenda=Boolean(value);s.phase=s.agenda?'agenda':'complete';break;
    case 'agenda':
      requireState(s.phase==='agenda','There is no agenda phase to complete.');s.phase='complete';break;
    case 'round': {
      requireState(s.phase==='complete','Complete the remaining phases first.');
      const {history,...snapshot}=previous;
      s.history.push(structuredClone(snapshot));
      s.cards=freshCards(s.cards.map(c=>c.goods));
      s.round++;s.phase='strategy';s.picks=[];s.passed=[];s.active=null;s.override=[];
      break;
    }
    default: throw new Error('Unknown tracker action.');
  }
  return s;
}
