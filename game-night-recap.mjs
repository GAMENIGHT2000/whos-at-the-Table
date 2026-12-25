import {recapTheme} from './game-night-recap-art.mjs';

const art=name=>new URL('./recap-art/'+name+'.png',import.meta.url).href;
const styles=`
:host{color-scheme:dark;font-family:system-ui,sans-serif;color:#fff2db;background:#100e18;--gold:#ffd584}
*{box-sizing:border-box}

main{width:min(100% - 1.25rem,48rem);margin:1.25rem auto}
header,.controls{display:flex;align-items:center;justify-content:space-between;gap:.55rem}
header{padding:.2rem .1rem .8rem}
header strong,.eyebrow{color:var(--gold)}
header small{color:#d8c9e5}
.stage{min-height:clamp(27rem,73vh,38rem);display:grid;place-items:center;text-align:center;padding:1rem;border:1px solid #5c446e;border-radius:1.2rem;overflow:hidden;background:radial-gradient(ellipse at 50% 22%,#533562 0%,#26203b 50%,#14101e 90%);box-shadow:0 .75rem 2.5rem #08060b}
.scene{width:100%;animation:appear .4s ease-out}
h1{margin:.18em 0 .35em;font-family:Georgia,serif;font-size:clamp(1.9rem,7vw,4rem);line-height:1.02}
p{margin:.5rem auto;max-width:28rem;color:#e7d9ec}
.eyebrow{font-size:.8rem;font-weight:bold;letter-spacing:.1em;text-transform:uppercase}
.players{display:grid;grid-template-columns:repeat(auto-fit,minmax(6.4rem,1fr));gap:.6rem;margin:1.2rem auto .1rem;max-width:36rem}
.player{padding:.58rem .25rem;background:#1b1628;border:1px solid #65476e;border-radius:.8rem;animation:arrival .5s both;animation-delay:calc(var(--index)*125ms);overflow-wrap:anywhere}
.player strong{display:block;font-size:.85rem}
.player img,.meeple{display:block;width:3.2rem;height:3.2rem;object-fit:contain;margin:.15rem auto .4rem}
.meeple{background:var(--meeple-color);clip-path:polygon(38% 4%,62% 4%,71% 17%,68% 34%,95% 49%,90% 66%,69% 57%,81% 94%,57% 94%,50% 69%,43% 94%,19% 94%,31% 57%,10% 66%,5% 49%,32% 34%,29% 17%)}
.badge{color:var(--gold);font-size:.82rem;display:block;min-height:1.2rem}
.player img,.player .meeple{transition:transform .52s ease-out}
.player.winner img,.player.winner .meeple{transform:translateY(-.52rem) scale(1.08)}
.player.lift img,.player.lift .meeple{transform:translateY(-.32rem)}
.player.gold{background:#e4b64f;color:#241704;border-color:#ffe495}
.player.silver{background:#bfc6d7;color:#202536;border-color:#edf0ff}
.player.bronze{background:#c18b63;color:#241408;border-color:#ffcc9a}
.player.gold .badge,.player.silver .badge,.player.bronze .badge{color:inherit}
@media(prefers-reduced-motion:reduce){.player img,.player .meeple{transition:none}}
.trophy{font-size:clamp(3rem,13vw,5rem);animation:arrival .55s ease-out;margin:.2rem 0}
.controls{margin:.8rem auto;flex-wrap:wrap}
button{font:inherit;border:1px solid #705c7f;border-radius:.55rem;background:#2b2139;color:inherit;min-height:44px;padding:.45rem .7rem;cursor:pointer}
button.primary{color:#241b2c;background:var(--gold);font-weight:750}
button:disabled{opacity:.45;cursor:default}
button:focus-visible{outline:2px solid white;outline-offset:2px}
.chapters{display:flex;gap:.6rem;align-items:center;margin:.65rem 0}.chapters select{font:inherit;min-height:44px;max-width:65%;background:#2b2139;color:inherit;border:1px solid #705c7f;border-radius:.55rem;padding:.3rem}.chapters label{color:#e7d9ec}
progress{width:100%;height:.4rem;display:block;accent-color:var(--gold)}
@keyframes appear{from{opacity:0}to{opacity:1}}
@keyframes arrival{from{opacity:0;transform:translateY(1.6rem) scale(.85)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important}}
dialog{width:min(96vw,50rem);max-height:95dvh;margin:auto;padding:.65rem;color:#fff2db;background:#100e18;border:1px solid #654a73;border-radius:1.1rem}
dialog::backdrop{background:#08060bc9}
main{margin:0 auto;width:100%}
header{position:sticky;top:0;z-index:1;background:#100e18}
.stage{min-height:clamp(21rem,62vh,34rem)}
.stage[data-theme]{position:relative;isolation:isolate;min-height:clamp(27rem,68vh,39rem);background:#191323}
.stage[data-theme]::before{content:'';position:absolute;inset:0;z-index:-2;background-image:linear-gradient(180deg,#110e1a70,#110e1a32 48%,#110e1aea),var(--scene-art);background-size:cover;background-position:center}
.stage[data-theme=tower]::before{background-position:center 35%}
.stage[data-theme] .scene{align-self:end;padding:.55rem;border-radius:.8rem;background:#151120b5}
.stage[data-theme] .scene h1{text-shadow:0 2px 14px #000}
.player img.medal{height:1.8rem;width:1.8rem;margin:.25rem auto 0;transform:none}
.result-banner{width:min(12rem,64%);height:auto;max-height:4.4rem;object-fit:contain;margin:.2rem auto;display:block}
.fx{position:absolute;pointer-events:none;z-index:-1;object-fit:contain}
.fx-lightning{right:1%;top:5%;width:72%;height:48%;opacity:.3;animation:storm 3.8s ease-in-out both}
.fx-fog{bottom:7%;left:0;width:100%;height:26%;opacity:.37;animation:mist 6s ease-in-out both}
@keyframes storm{0%{opacity:.12}45%{opacity:.64}100%{opacity:.3}}
@keyframes mist{from{transform:translateX(-6%)}to{transform:translateX(5%)}}
@media(max-width:430px){.players{grid-template-columns:repeat(3,minmax(0,1fr))}.stage[data-theme]{padding:.55rem}}
`;
const markup=`<dialog aria-label="Game Night Recap">
<main>
<header><strong>RDU Game Night</strong><button type="button" id="close" aria-label="Close recap">×</button></header>
<section class="stage" aria-label="Recap scenes"><div id="scene" class="scene"></div></section>
<div class="controls"><button type="button" id="back">Back</button><button type="button" class="primary" id="play">Play recap</button><button type="button" id="next">Next</button><small id="position"></small></div>
<progress id="progress" aria-label="Recap progress"></progress>
<div class="chapters"><label for="chapter">Jump to a game</label> <select id="chapter"></select></div>
</main>
</dialog>`;

export function openGameNightRecap(recap,meepleImage,onRatePlays){
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=styles;
  const template=document.createElement('template');
  template.innerHTML=markup;
  shadow.append(style,template.content);
  const dialog=shadow.querySelector('dialog');
  document.body.append(host);
  const games=recap.games;
  const scene=shadow.getElementById('scene');
  const stage=scene.parentElement;
  const play=shadow.getElementById('play');
  const back=shadow.getElementById('back');
  const next=shadow.getElementById('next');
  const position=shadow.getElementById('position');
  const progress=shadow.getElementById('progress');
  const players=new Set(games.flatMap(game=>game.players.map(player=>player.name)));
  const slides=[{kind:'intro'},...games.map(game=>({kind:'table',game})),{kind:'outro'}];
  let index=0,running=false,timer,revealTimer,renderVersion=0;
  const chapter=shadow.getElementById('chapter');
  chapter.add(new Option('Opening','0'));
  const titleTotals=new Map();
  for(const game of games)titleTotals.set(game.title,(titleTotals.get(game.title)||0)+1);
  const titleRounds=new Map();
  games.forEach((game,i)=>{
    const round=(titleRounds.get(game.title)||0)+1;
    titleRounds.set(game.title,round);
    const label=titleTotals.get(game.title)>1?game.title+' · Round '+round:game.title;
    chapter.add(new Option(label,String(1+i)));
  });
  chapter.add(new Option('Wrap-up',String(slides.length-1)));
  chapter.onchange=()=>{
    index=Number(chapter.value);
    if(index===slides.length-1)running=false;
    draw();schedule();
  };
  function add(root,tag,text,style){
    const element=document.createElement(tag);
    if(text)element.textContent=text;
    if(style)element.className=style;
    root.append(element);
    return element;
  }
  function textFor(game){
    if(game.mode==='Everybody Won')return 'The whole table won';
    if(game.mode==='Everybody Lost')return 'The tower wins this round';
    const winners=game.players.filter(player=>player.winner);
    if(game.mode==='Team vs. Team'&&winners.length)return 'A team win';
    return winners.length?winners.map(player=>player.name).join(' and ')+' '+(winners.length===1?'wins':'win'):'Results recorded';
  }
  function showPlayers(game){
    const list=add(scene,'div','','players');
    return game.players.map((player,i)=>{
      const card=add(list,'div','','player');
      card.style.setProperty('--index',i);
      const image=add(card,'img');image.alt='';image.src=meepleImage(player.meeple);
      add(card,'strong',player.name);
      return {player,card,badge:add(card,'span','','badge')};
    });
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const dateLabel=date=>new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  function reveal(game,cards,status,version){
    const scored=game.players.flatMap(player=>player.score!==null&&Number.isFinite(Number(player.score))?[Number(player.score)]:[]);
    const winners=game.players.filter(player=>player.winner);
    const high=winners.length&&winners.every(player=>player.score!==null&&Number(player.score)===Math.max(...scored));
    const low=winners.length&&winners.every(player=>player.score!==null&&Number(player.score)===Math.min(...scored));
    const ranked=game.mode==='Competitive'&&scored.length===game.players.length&&(high||low)
      ? [...scored].sort((a,b)=>high?b-a:a-b) : [];
    const started=performance.now();
    function count(now){
      if(renderVersion!==version)return;
      const portion=reduced.matches||!scored.length?1:Math.min(1,(now-started)/1000);
      for(const {player,badge} of cards)if(player.score!==null)badge.textContent=Math.round(Number(player.score)*portion)+' pts';
      if(portion<1){requestAnimationFrame(count);return;}
      status.textContent=textFor(game);
      if(stage.dataset.theme==='tower'&&game.mode==='Everybody Won'){
        const banner=add(scene,'img','','result-banner');
        banner.alt='';
        banner.src=art('team-victory');
        status.after(banner);
      }
      for(const {player,card,badge} of cards){
        const place=game.mode==='Competitive'?(player.place??(player.score===null?0:ranked.indexOf(Number(player.score))+1)):0;
        if(place>=1&&place<=3){
          const medal=['gold','silver','bronze'][place-1];
          card.classList.add(medal);
          const image=add(card,'img','','medal');
          image.alt='';
          image.src=art(medal);
          badge.textContent=[player.score!==null?player.score+' pts':'',['1st','2nd','3rd'][place-1]].filter(Boolean).join(' · ');
        }
        if(player.winner){
          card.classList.add('winner');
          if(!place)badge.textContent=[badge.textContent,'Winner'].filter(Boolean).join(' · ');
          if(place<1||place>3){
            const image=add(card,'img','','medal');
            image.alt='';
            image.src=art(game.mode==='Competitive'?'crown':'handshake');
          }
        }else if(place===2||place===3)card.classList.add('lift');
      }
    }
    requestAnimationFrame(count);
  }
  function draw(){
    const {kind,game}=slides[index];
    const version=++renderVersion;
    clearTimeout(revealTimer);
    scene.replaceChildren();
    for(const effect of stage.querySelectorAll('.fx'))effect.remove();
    const theme=recapTheme(game?.title);
    stage.dataset.theme=theme;
    stage.style.setProperty('--scene-art','url("'+art(theme==='tower'?'dark-tower':theme)+'")');
    if(theme==='tower'){
      for(const effect of ['lightning','fog']){
        const image=add(stage,'img','','fx fx-'+effect);
        image.alt='';
        image.src=art(effect);
      }
    }
    scene.classList.remove('scene');
    void scene.offsetWidth;
    scene.classList.add('scene');
    if(kind==='intro'){
      add(scene,'p',dateLabel(recap.date),'eyebrow');
      add(scene,'h1','Game Night Recap');
      add(scene,'p',games.length+' recorded '+(games.length===1?'game':'games')+' · '+players.size+' players');
      add(scene,'p','Watch the scores count up, podium colors appear, and winning teams celebrate together.');
    }else if(kind==='table'){
      add(scene,'p','Game '+index+' of '+games.length+' · '+dateLabel(game.date),'eyebrow');
      add(scene,'h1',game.title);
      const status=add(scene,'p',game.mode.startsWith('Everybody')?'Cooperative · '+game.players.length+' players':game.players.length+' players');
      status.setAttribute('aria-live','polite');
      const cards=showPlayers(game);
      revealTimer=setTimeout(()=>reveal(game,cards,status,version),reduced.matches?0:850);
    }else{
      add(scene,'p',dateLabel(recap.date),'eyebrow');add(scene,'h1','That’s a wrap');
      add(scene,'p',games.length+' recorded '+(games.length===1?'game':'games')+' · '+players.size+' players');
    }
    if(kind==='outro'&&onRatePlays){
      const rate=add(scene,'button','Rate Plays','primary');
      rate.type='button';
      rate.onclick=()=>{dialog.close();onRatePlays();};
    }
    back.disabled=index===0;
    next.disabled=index===slides.length-1;
    play.textContent=running?'Pause':index===slides.length-1?'Replay':index===0?'Play recap':'Resume';
    position.textContent=(index+1)+' of '+slides.length;
    chapter.value=String(index);
    progress.max=slides.length;progress.value=index+1;
  }
  function schedule(){
    clearTimeout(timer);
    if(!running)return;
    timer=setTimeout(()=>{
      if(index<slides.length-1)index++;
      if(index===slides.length-1)running=false;
      draw();schedule();
    },slides[index].kind==='table'?4300:1900);
  }
  play.onclick=()=>{
    if(index===slides.length-1){index=0;running=true;draw();}
    else{running=!running;play.textContent=running?'Pause':index===0?'Play recap':'Resume';}
    schedule();
  };
  back.onclick=()=>{if(index>0)index--;draw();schedule();};
  next.onclick=()=>{if(index<slides.length-1)index++;if(index===slides.length-1)running=false;draw();schedule();};
  dialog.addEventListener('close',()=>{
    clearTimeout(timer);clearTimeout(revealTimer);renderVersion++;host.remove();
  });
  shadow.getElementById('close').onclick=()=>dialog.close();
  draw();
  dialog.showModal();
}
