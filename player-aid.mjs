import {tavernImage} from './tavern-art.mjs';
import {createSoundboard} from './soundboard.mjs?v=1';

export function openPlayerAid({owner, roster, first, log, games, openGame, openLibrary, initialShelf, initialTool, teaching, shelfBadges, markShelfPlayed, saveResults, savedMessage, onScoresSubmitted, playerSelection, soundboardEditor=false}) {
  const prefix = 'rdu15:' + owner + ':';
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback; }
    catch { return fallback; }
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'player-aid';
  const heading = document.createElement('h2');
  heading.id = 'player-aid-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const content = document.createElement('div');
  const controls = document.createElement('div');
  controls.className = 'aid-controls';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  let tick;
  const el = (tag, value) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const button = (label, run, parent = content) => {
    const node = el('button', label);
    node.type = 'button';
    node.onclick = run;
    parent.append(node);
    return node;
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
      return true;
    } catch {
      status.textContent = 'Device storage is unavailable. Changes may be lost when you leave.';
      return false;
    }
  };
  const chime = () => {
    if (read('muted', false) || !window.AudioContext) return;
    try {
      const audio = new AudioContext();
      audio.resume().then(() => {
        [523.25, 659.25, 783.99].forEach((frequency, index) => {
          const tone = audio.createOscillator();
          const gain = audio.createGain();
          const start = audio.currentTime + index * .09;
          tone.type = 'triangle';
          tone.frequency.value = frequency;
          gain.gain.setValueAtTime(.07, start);
          gain.gain.exponentialRampToValueAtTime(.001, start + .16);
          tone.connect(gain).connect(audio.destination);
          tone.start(start);
          tone.stop(start + .17);
          if (index === 2) tone.onended = () => audio.close();
        });
      }).catch(() => audio.close());
    } catch {}
  };
  const soundboard = createSoundboard({owner,editor:soundboardEditor,el,button,content,status});
  const screen = (title,showHome=true) => {
    dialog.classList.remove('aid-sheet-full');
    soundboard.leave();
    clearInterval(tick);
    heading.textContent = title;
    dialog.dataset.tavernRoom = /score/i.test(title) ? 'score_sheets' : title === 'Games' ? 'library' : /learn|teach/i.test(title) ? 'unlearned' : 'player_aids';
    status.textContent = '';
    content.classList.remove('aid-sheet-content');
    content.replaceChildren();
    controls.replaceChildren();
    if (showHome && title !== 'Player Aid') button('Player Aid', home, controls);
    button('Close', () => dialog.close(), controls);
  };
  function home() {
    screen('Player Aid');
    const grid = el('div');
    grid.className = 'aid-grid aid-tool-grid';
    content.append(grid);
    for (const [icon, label, open] of [
      ['▦', 'Games', shelves], ['🧮', 'Score Sheets', scoreSheetStart],
      ['🎲', 'Log a Play', log], ['🏁', 'Who’s First?', first],
      ['➕', 'Tracker', tracker], ['✋', 'I Passed!', passed], ['⏱', 'Turn Timer', timer],
      ['🔊', 'Soundboard', () => { screen('Soundboard'); void soundboard.show(); }]
    ]) {
      const tile = button(label, () => {
        if (open === log || open === first) dialog.close();
        open();
      }, grid);
      const artwork = {'Games':'games','Score Sheets':'score-sheets','Log a Play':'games'}[label];
      const illustration = artwork ? tavernImage('icons-'+artwork) : el('span', icon);
      illustration.className = 'aid-tool-icon';
      illustration.setAttribute('aria-hidden', 'true');
      tile.prepend(illustration);
    }
    const mute = button(read('muted', false) ? 'Sound off' : 'Sound on', () => {
      write('muted', !read('muted', false));
      home();
    });
    mute.setAttribute('aria-pressed', String(!read('muted', false)));
  }
  async function shelves(restore) {
    screen('Games', false);
    if (openLibrary) button('Game Library', () => { dialog.close(); openLibrary(); }, controls);
    const lessons = el('section');
    lessons.className = 'tavern-lesson-panel';
    lessons.hidden = true;
    const browse = el('div');
    const searchLabel = el('label', 'Search games');
    searchLabel.className = 'aid-shelf-search';
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Game or expansion name';
    search.disabled = true;
    searchLabel.append(search);
    const matches = el('div');
    matches.className = 'aid-shelf-matches';
    const pinned = el('div');
    pinned.className = 'aid-shelf-pin';
    pinned.hidden = true;
    const grid = el('div');
    grid.className = 'aid-shelf-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Shelves');
    const results = el('div');
    results.className = 'aid-shelf-results';
    const badgeTargets = [];
    const markedPlayed = new Set();
    const markingPlayed = new Set();
    let getBadges;
    let badgeRequest = 0;
    function paintBadges(entry, root) {
      if (!getBadges) return;
      const [title,,bggID] = entry;
      const flags = getBadges(title,bggID);
      root.replaceChildren();
      for (const [visible,icon,label,style] of [
        [flags.canTeach,'','Can teach','teach'],
        [flags.favorite,'♥','Favorited','favorite']
      ]) {
        if (!visible) continue;
        const badge = el('span',icon);
        badge.className = 'aid-shelf-badge aid-shelf-badge-' + style;
        badge.setAttribute('role','img');
        badge.setAttribute('aria-label',label);
        badge.title = label;
        if (style === 'teach') badge.append(tavernImage('icons-states-can-teach',{lazy:true}));
        root.append(badge);
      }
      if (!flags.unplayed || markedPlayed.has(flags.gameID)) return;
      const canMark = flags.gameID && markShelfPlayed;
      const question = canMark ? button('?',async () => {
        if (markingPlayed.has(flags.gameID)) return;
        markingPlayed.add(flags.gameID);
        question.disabled = true;
        status.textContent = 'Marking ' + title + ' as played…';
        try {
          await markShelfPlayed(flags.gameID);
          markedPlayed.add(flags.gameID);
          if (!results.isConnected) return;
          if (question === document.activeElement) {
            root.parentElement.querySelector('.aid-shelf-game')?.focus({preventScroll:true});
          }
          for (const [entry,target] of badgeTargets) paintBadges(entry,target);
          status.textContent = title + ' marked as played.';
        } catch {
          if (results.isConnected) status.textContent = 'Could not mark ' + title + ' as played. Try again.';
        } finally {
          markingPlayed.delete(flags.gameID);
          question.disabled = false;
        }
      },root) : el('span','?');
      question.className = 'aid-shelf-badge aid-shelf-badge-unplayed';
      if (canMark) {
        const label = 'Mark ' + title + ' as played';
        question.setAttribute('aria-label',label);
        question.title = label;
      } else {
        question.setAttribute('role','img');
        question.setAttribute('aria-label','Not played');
        question.title = 'Not played';
        root.append(question);
      }
    }
    async function refreshBadges() {
      if (!shelfBadges) return;
      const request = ++badgeRequest;
      try {
        const badges = await shelfBadges();
        if (request !== badgeRequest || !results.isConnected) return;
        getBadges = badges;
        for (const [entry,root] of badgeTargets) paintBadges(entry,root);
      } catch {}
    }
    browse.append(searchLabel, pinned, matches, el('p', 'Shelves'), grid, results);
    content.append(browse, lessons);
    void refreshBadges();
    if (teaching) {
      let selectedMode = '';
      let rankOnly = false;
      let loading;
      let catalog;
      const pending = new Set();
      const tabs = new Map();
      const filter = el('input');
      filter.type = 'search';
      filter.placeholder = 'Filter by game title';
      filter.setAttribute('aria-label', 'Filter by game title');
      const list = el('ul');
      list.className = 'aid-teaching-list';
      const listHeading = el('h3');
      lessons.append(listHeading, filter, list);
      const summary=el('section');
      summary.className='tavern-unlearned';
      const count=el('p','Loading unlearned games…');
      count.setAttribute('role','status');
      summary.append(tavernImage('icons-unlearned-games',{lazy:true}),el('h3','Unlearned Games'),count);
      button('What Should I Learn?',()=>void switchMode('learn',true),summary);
      browse.before(summary);
      function updateUnlearned(){
        if(!catalog)return;
        const total=catalog.filter(game=>!game.canTeach).length;
        count.textContent=total+' '+(total===1?'game':'games')+' to learn';
      }
      function loadTeaching(){
        return loading ??= teaching.load().then(games=>{
          catalog=games;
          updateUnlearned();
          return games;
        }).finally(()=>{loading=null;});
      }
      void loadTeaching().catch(()=>{count.textContent='Open Learn to try again.';});
      function renderLessons() {
        if (!catalog || !selectedMode) return;
        const canTeach = selectedMode === 'teach';
        const query = filter.value.trim().toLowerCase();
        const games = catalog.filter(game => game.canTeach === canTeach && game.name.toLowerCase().includes(query));
        games.sort((a,b) => {
          const rank = game => game.rank > 0 ? game.rank : Infinity;
          return (canTeach ? 0 : (Number(Boolean(b.starred))-Number(Boolean(a.starred))) || rank(a)-rank(b)) || a.name.localeCompare(b.name);
        });
        list.replaceChildren();
        if (!games.length) list.append(el('li',query ? 'No games match that filter.' : 'No games in this list.'));
        for (const game of games) {
          const row = el('li');
          const label = canTeach ? 'Can’t Teach' : 'Can Teach';
          const name = el('span',game.name);
          row.append(name);
          const actions=el('div');
          actions.className='aid-teaching-actions';
          row.append(actions);
          if(!canTeach&&teaching.star){
            const star=button(game.starred?'★':'☆',async ()=>{
              if(pending.has(game.id))return;
              pending.add(game.id);
              const restoreFocus=star===document.activeElement;
              star.disabled=toggle.disabled=true;
              const next=!game.starred;
              try{
                await teaching.star(game.id,next);
                game.starred=next;
                if(!lessons.isConnected)return;
                const focusStillHere=document.activeElement===star||document.activeElement===document.body;
                pending.delete(game.id);
                renderLessons();
                if(restoreFocus&&focusStillHere){
                  [...list.querySelectorAll('.aid-learn-star')]
                    .find(control=>control.dataset.gameId===game.id)?.focus();
                }
                status.textContent=game.name+(next?' moved to starred games.':' removed from starred games.');
              }catch{
                if(lessons.isConnected)status.textContent='Could not save your star. Try again.';
              }finally{
                pending.delete(game.id);
                for(const control of list.querySelectorAll('button')){
                  if(control.dataset.gameId===game.id)control.disabled=false;
                }
              }
            },actions);
            star.className='aid-learn-star';
            star.dataset.gameId=game.id;
            star.disabled=pending.has(game.id);
            star.setAttribute('aria-pressed',String(Boolean(game.starred)));
            star.setAttribute('aria-label',(game.starred?'Unstar ':'Star ')+game.name);
            star.title=game.starred?'Remove from priorities':'Prioritize learning this game';
          }
          const toggle = button(label,async () => {
            if (pending.has(game.id)) return;
            pending.add(game.id);
            toggle.disabled = true;
            status.textContent = 'Saving…';
            try {
              await teaching.save(game.id,!canTeach);
              void refreshBadges();
              game.canTeach = !canTeach;
              updateUnlearned();
              if (!lessons.isConnected) return;
              const restoreFocus = row.contains(document.activeElement);
              renderLessons();
              if (restoreFocus) filter.focus();
              status.textContent = game.name + (canTeach ? ' moved to Learn.' : ' moved to Can Teach.');
            } catch {
              if (lessons.isConnected) status.textContent = 'Could not save ' + game.name + '. Try again.';
            } finally {
              pending.delete(game.id);
              for (const control of list.querySelectorAll('button')) {
                if (control.dataset.gameId === game.id) control.disabled = false;
              }
            }
          },actions);
          toggle.dataset.gameId = game.id;
          toggle.disabled = pending.has(game.id);
          toggle.setAttribute('aria-label',label + ' ' + game.name);
          if (!canTeach) toggle.className = 'aid-mark-can-teach';
          list.append(row);
        }
      }
      filter.oninput = renderLessons;
      async function switchMode(mode, ranked = false) {
        selectedMode = !ranked && selectedMode === mode && !rankOnly ? '' : mode;
        rankOnly=ranked;
        for (const [key,tab] of tabs) tab.setAttribute('aria-pressed',String(key === selectedMode));
        browse.hidden = Boolean(selectedMode);
        lessons.hidden = !selectedMode;
        status.textContent = '';
        if (!selectedMode) return;
        listHeading.textContent = selectedMode === 'teach' ? 'Can Teach' : ranked ? 'Games to Learn' : 'Learn';
        if (catalog) {
          renderLessons();
          return;
        }
        status.textContent = 'Loading games…';
        try {
          await loadTeaching();
          if (!lessons.isConnected || !selectedMode) return;
          status.textContent = '';
          renderLessons();
        } catch {
          if (lessons.isConnected && selectedMode) status.textContent = 'Could not load games. Reopen the list to retry.';
        }
      }
      for (const [key,label] of [['teach','Can Teach'],['learn','Learn']]) {
        const close = controls.lastElementChild;
        const tab = button(label,() => void switchMode(key),controls);
        close.before(tab);
        tab.setAttribute('aria-pressed','false');
        tabs.set(key,tab);
      }
    }
    status.textContent = 'Loading shelves…';
    try {
      const {shelves: catalog} = await import('./game-shelves.mjs?v=2');
      if (!grid.isConnected) return;
      if (!browse.hidden) status.textContent = '';
      const tiles = new Map();
      function addGameTile(root,shelf) {
        const {entry}=shelf;
        const [title,expansions,bggID]=entry;
        const label=title+(expansions.length?' +'+expansions.length:'');
        const tileTop=el('div');
        tileTop.className='aid-shelf-tile-top';
        root.append(tileTop);
        if(openGame){
          const gameButton=button(label,async ()=>{
            const current=()=>dialog.open&&root.isConnected;
            gameButton.disabled=true;
            status.textContent='Opening '+title+'…';
            try{
              const route=await openGame({title,bggID,shelf});
              if(!current())return;
              if(!route){status.textContent='No game page is linked to '+title+' yet.';return;}
              dialog.close();
              route();
            }catch{
              if(current())status.textContent='Could not open '+title+'. Try again.';
            }finally{gameButton.disabled=false;}
          },tileTop);
          gameButton.className='aid-shelf-game';
        }else tileTop.append(el('span',label));
        if(shelfBadges){
          const badges=el('span');
          badges.className='aid-shelf-badges';
          tileTop.append(badges);
          badgeTargets.push([entry,badges]);
          paintBadges(entry,badges);
        }
      }
      function showShelf(number, selection, reveal=false) {
        for (const [shelf, tile] of tiles) tile.setAttribute('aria-pressed', String(shelf === number));
        matches.replaceChildren();
        status.textContent = '';
        badgeTargets.length = 0;
        pinned.hidden=true;
        pinned.replaceChildren();
        results.replaceChildren(el('h3', 'Shelf ' + number));
        const rows = catalog[number] ?? [];
        if (!rows.length) {
          results.append(el('p', 'No games cataloged on this shelf.'));
          return;
        }
        let selected;
        for (const [rowLabel, games] of rows) {
          results.append(el('h4', rowLabel));
          const list = el('ul');
          for (const entry of games) {
            const [,expansions] = entry;
            const item = el('li');
            const isSelected = entry === selection?.entry;
            addGameTile(item,{number,rowLabel,entry,expansion:isSelected?selection.expansion:undefined});
            if (expansions.length) {
              const details = el('details');
              const summary = el('summary', 'Expansions');
              const expansionList = el('ul');
              for (const expansion of expansions) expansionList.append(el('li', expansion));
              details.open = isSelected && Boolean(selection.expansion);
              details.append(summary, expansionList);
              item.append(details);
            }
            if (isSelected) {
              item.classList.add('aid-shelf-selected');
              item.tabIndex = -1;
              selected = item;
            }
            list.append(item);
          }
          results.append(list);
        }
        if (selected) {
          const location='Shelf '+number+' · '+selection.rowLabel;
          status.textContent=selection.entry[0]+' · '+location;
          const revealGame=()=>{
            selected.focus({preventScroll:true});
            selected.scrollIntoView({block:'nearest'});
          };
          pinned.hidden=false;
          addGameTile(pinned,selection);
          pinned.append(el('small',location));
          button('Show on Shelf',revealGame,pinned);
          if(reveal)revealGame();
          else pinned.querySelector('.aid-shelf-game')?.focus();
        }
      }
      for (let number = 1; number <= 37; number++) {
        const tile = button(String(number), () => {
          search.value = '';
          showShelf(number);
        }, grid);
        tile.setAttribute('aria-label', 'Shelf ' + number);
        tile.setAttribute('aria-pressed', 'false');
        tiles.set(number, tile);
      }
      const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, ' ').trim();
      const locations = Object.entries(catalog).flatMap(([number, rows]) =>
        rows.flatMap(([rowLabel, entries]) => entries.map((entry, index) => ({
          number:Number(number), rowLabel, entry, spot:index + 1
        }))));
      search.disabled = false;
      search.addEventListener('input', () => {
        matches.replaceChildren();
        status.textContent = '';
        const query = normalize(search.value);
        pinned.hidden = Boolean(query) || !pinned.childElementCount;
        if (!query) return;
        const hits = locations.flatMap(location => {
          const [title, expansions] = location.entry;
          const name = normalize(title);
          if (name.includes(query)) return [{...location, rank:name === query ? 0 : name.startsWith(query) ? 1 : 2}];
          const expansion = expansions.find(value => normalize(value).includes(query));
          return expansion ? [{...location, expansion, rank:3}] : [];
        }).sort((a,b) => a.rank - b.rank || a.entry[0].localeCompare(b.entry[0]) || a.number - b.number);
        status.textContent = hits.length ? (hits.length > 12 ? 'Showing 12 of ' : '') + hits.length +
          (hits.length === 1 ? ' match' : ' matches') : 'No shelved games match that search.';
        for (const hit of hits.slice(0,12)) {
          const result = button(hit.expansion || hit.entry[0], () => {
            search.value = '';
            showShelf(hit.number, hit);
          }, matches);
          result.append(el('small', 'Shelf ' + hit.number + ' · ' + hit.rowLabel + ' · Box ' + hit.spot));
        }
      });
      if (restore) showShelf(restore.number, restore, true);
    } catch {
      if (grid.isConnected && !browse.hidden) status.textContent = 'Could not load shelves. Reopen Games to try again.';
    }
  }
  async function pick(next, initial = [], showHome=true) {
    screen('Select players in seating order',showHome);
    const panel = el('div');
    content.append(panel);
    panel.textContent = 'Loading players…';
    try {
      const players = [...new Map((await roster()).map(player => [player.id, player])).values()];
      if (!panel.isConnected) return;
      panel.textContent = '';
      const search = el('input');
      search.type = 'search';
      search.placeholder = 'Search players';
      search.setAttribute('aria-label', 'Search players');
      const selected = initial.map(id => players.find(player => player.id === id)).filter(Boolean);
      const order = el('ol');
      const options = el('div');
      options.className = 'aid-grid';
      panel.append(search, order, options);
      const done = button('Done', () => next([...selected]), panel);
      const render = () => {
        done.disabled = !selected.length;
        order.replaceChildren();
        options.replaceChildren();
        selected.forEach((player, index) => {
          const item = el('li', player.name + ' ');
          if (index) button('Move up', () => {
            [selected[index - 1], selected[index]] = [selected[index], selected[index - 1]];
            render();
          }, item).setAttribute('aria-label', 'Move ' + player.name + ' up');
          order.append(item);
        });
        for (const player of players.filter(player => player.name.toLowerCase().includes(search.value.trim().toLowerCase()))) {
          const index = selected.indexOf(player);
          button(index >= 0 ? (index + 1) + '. ' + player.name : player.name, () => {
            if (index < 0) selected.push(player);
            else selected.splice(index, 1);
            render();
          }, options).setAttribute('aria-pressed', String(index >= 0));
        }
      };
      search.oninput = render;
      render();
    } catch (error) { panel.textContent = error.message; }
  }
  function tracker() {
    screen('Tracker');
    const state = read('tracker', {mode:'up', count:0, start:7, previous:null});
    for (const [mode, label] of [['up','Count Up'],['down','Count Down']]) {
      const tab = button(label, () => {
        if (mode === state.mode) return;
        write('tracker', {...state, mode, count:mode === 'up' ? 0 : state.start, previous:null});
        tracker();
      });
      tab.setAttribute('aria-pressed', String(state.mode === mode));
    }
    if (state.mode === 'down') {
      const label = el('label', 'Start number');
      const input = el('input');
      input.type = 'number';
      input.min = '1';
      input.value = state.start;
      label.append(input);
      content.append(label);
      button('Set start', () => {
        const start = input.valueAsNumber;
        if (!Number.isSafeInteger(start) || start < 1) {
          status.textContent = 'Enter a positive whole number.';
          return;
        }
        write('tracker', {...state, start, count:start, previous:null});
        tracker();
      });
    }
    const counter = button(state.count, () => {
      const count = state.count + (state.mode === 'up' ? 1 : -1);
      if (count < 0 || !Number.isSafeInteger(count)) return;
      if (state.mode === 'down' && count === 0) chime();
      write('tracker', {...state, count, previous:state.count});
      tracker();
      content.querySelector('.aid-counter').focus();
    });
    counter.className = 'aid-counter';
    counter.classList.toggle('complete', state.mode === 'down' && !state.count);
    counter.setAttribute('aria-label', String(state.count) + (state.mode === 'up' ? ', count up' : ', count down'));
    button('Undo', () => {
      write('tracker', {...state, count:state.previous, previous:null});
      tracker();
    }).disabled = state.previous === null;
    button('Reset', () => {
      write('tracker', {...state, count:state.mode === 'up' ? 0 : state.start, previous:state.count});
      tracker();
    });
  }
  function passed() {
    screen('I Passed!');
    const state = read('passing', null);
    const start = players => {
      write('passing', {players, order:[], history:[]});
      passed();
    };
    if (!state) return button('Select players', () => pick(start));
    const active = state.players.length - state.order.length;
    content.append(el('p', active ? active + ' active · Round ' + (state.history.length + 1) : 'Round complete'));
    const grid = el('div');
    grid.className = 'aid-grid';
    content.append(grid);
    for (const player of state.players) {
      const index = state.order.findIndex(pass => pass.id === player.id);
      const toggle = button(player.name + (index < 0 ? ' · Active' : ' · Passed ' + (index + 1)), () => {
        if (index < 0) state.order.push({id:player.id, at:Date.now()});
        else state.order.splice(index, 1);
        write('passing', state);
        passed();
      }, grid);
      toggle.className = index < 0 ? 'aid-active' : 'aid-passed';
      toggle.setAttribute('aria-pressed', String(index >= 0));
    }
    button('Next Round', () => {
      state.history.push(state.order);
      state.order = [];
      write('passing', state);
      passed();
    }).disabled = !!active;
    button('History', () => {
      screen('Passing order');
      const list = el('ol');
      for (const round of state.history) {
        list.append(el('li', round.map(pass => state.players.find(player => player.id === pass.id)?.name).join(' → ')));
      }
      content.append(list);
      button('Current round', passed);
    }).disabled = !state.history.length;
    button('New session', () => pick(start));
  }
  function timer() {
    screen('Turn Timer');
    const state = read('timer', {duration:60, remaining:60000, end:0});
    const output = el('output');
    output.className = 'aid-time';
    content.append(output);
    const input = el('input');
    input.type = 'number';
    input.min = '1';
    input.max = '86400';
    input.value = state.duration;
    const label = el('label', 'Seconds');
    label.append(input);
    content.append(label);
    const remaining = () => state.end ? Math.max(0, state.end - Date.now()) : state.remaining;
    const draw = () => {
      const seconds = Math.ceil(remaining() / 1000);
      output.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      if (!seconds && state.end) {
        const saved = read('timer', state);
        const completed = saved.end === state.end;
        state.end = 0;
        state.remaining = 0;
        if (completed) {
          write('timer', state);
          chime();
        }
        timer();
      }
    };
    const reset = running => {
      const duration = input.valueAsNumber;
      if (!Number.isSafeInteger(duration) || duration < 1 || duration > 86400) {
        status.textContent = 'Enter 1 to 86,400 seconds.';
        return;
      }
      write('timer', {duration, remaining:duration * 1000, end:running ? Date.now() + duration * 1000 : 0});
      timer();
    };
    button(state.end ? 'Pause' : state.remaining === state.duration * 1000 ? 'Start' : 'Resume', () => {
      if (!state.end && (input.valueAsNumber !== state.duration || !state.remaining)) return reset(true);
      const left = remaining();
      write('timer', {...state, remaining:left, end:state.end ? 0 : Date.now() + left});
      timer();
    });
    button('Next turn', () => reset(true));
    button('Reset', () => reset(false));
    tick = setInterval(draw, 150);
    draw();
  }
  const rows = players => [{operator:'+', applyToOpening:true, cells:players.map(() => '')}];
  function drafts() {
    screen('Score Sheets');
    const saved = read('sheets', []);
    for (const draft of saved.filter(item => !item.submitted)) {
      const row = el('div');
      row.className = 'aid-controls';
      content.append(row);
      button(draft.name, () => sheet(draft), row);
      button('Delete', () => {
        if (!confirm('Delete ' + draft.name + '?')) return;
        write('sheets', saved.filter(item => item.id !== draft.id));
        drafts();
      }, row).disabled = !!draft.pending;
    }
    if (saved.some(item => item.submitted)) button('Logged Games', loggedGames);
    button('Back to Score Sheets',scoreSheetStart);
  }
  function scoreSheetStart(){
    screen('Score Sheets',false);
    button('New Score Sheet',()=>pick(players=>{
      const draft={id:crypto.randomUUID(),name:'Sheet · '+players.map(player=>player.name).join(', '),players,rows:rows(players)};
      write('sheets',[...read('sheets',[]),draft]);
      sheet(draft);
    },[],false));
  }
  function loggedGames() {
    screen('Logged Games');
    for (const draft of read('sheets', []).filter(item => item.submitted && item.pending).reverse()) {
      const entry = draft.pending;
      button(entry.game.name + ' · ' + draft.players.map(player => player.name).join(', '),
        () => review(draft, entry, entry.scores));
    }
    button('Back to Score Sheets', drafts);
  }

  let saving = false;
  const saveSheet = draft => write('sheets', read('sheets', []).map(item => item.id === draft.id ? draft : item));
  function review(draft, entry, scores) {
    screen('Review scores');
    content.append(el('h3', entry.game.name), el('p', entry.order === 'low' ? 'Lowest score wins' : 'Highest score wins'));
          const durationLabel = el('label','Duration (minutes)');
      const duration = el('input');
      const suggested = Number(entry.game.playMinutes);
      duration.type = 'number'; duration.inputMode = 'numeric'; duration.min = '1'; duration.max = '1440'; duration.step = '1';
      duration.placeholder = 'Enter actual minutes';
      duration.value = entry.durationMinutes === undefined ? (Number.isInteger(suggested) && suggested > 0 ? String(suggested) : '') : (entry.durationMinutes ?? '');
      duration.disabled = Boolean(draft.pending || draft.submitted);
      durationLabel.append(duration);
      content.append(durationLabel);
const list = el('ul');
    const ranked = draft.players.map((player, index) => ({...player, score:scores[index]}));
    ranked.sort((a,b) => (entry.order === 'low' ? 1 : -1) * (a.score - b.score));
    let place = 1;
    ranked.forEach((player, index) => {
      if (index && player.score !== ranked[index - 1].score) place = index + 1;
      list.append(el('li', place + '. ' + player.name + ' · ' + player.score));
    });
    content.append(list);
    if (draft.submitted) {
      content.append(el('p', savedMessage));
      const teachers = draft.players.filter(player => entry.teachers?.includes(player.id));
      if (teachers.length) content.append(el('p', 'Taught by ' + teachers.map(player => player.name).join(', ')));
      button('Logged Games', loggedGames);
      return;
    }
    if (!draft.pending) {
      button('Edit sheet', () => sheet(draft));
      button('Save Scores', () => {
          if (!duration.reportValidity()) return;
          selectTeachers(draft, {...entry,durationMinutes:duration.value === '' ? null : Number(duration.value)}, scores);
        });
    } else {
      confirmSaveButton(draft, entry, scores, 'Retry Save');
    }
  }

  function selectTeachers(draft, entry, scores) {
    screen('Who taught this game?');
    const teachers = new Set(entry.teachers || []);
    const options = el('div');
    options.className = 'aid-grid';
    content.append(options);
    for (const player of draft.players.filter(player => !player.guest)) {
      const option = button(player.name, () => {
        if (teachers.has(player.id)) teachers.delete(player.id);
        else teachers.add(player.id);
        option.setAttribute('aria-pressed', String(teachers.has(player.id)));
      }, options);
      option.setAttribute('aria-pressed', String(teachers.has(player.id)));
    }
    button('Back to review', () => review(draft, {...entry, teachers:[...teachers]}, scores));
    confirmSaveButton(draft, entry, scores, 'Confirm & Save', () => [...teachers]);
    confirmSaveButton(draft, entry, scores, 'Skip & Save', () => []);
  }

  function confirmSaveButton(draft, entry, scores, label, selectedTeachers = () => []) {
    const confirmSave = button(label, async () => {
      if (saving) return;
      const pending = draft.pending || {...entry, scores, teachers:selectedTeachers(), requestID:draft.id};
      if (!saveSheet({...draft, pending})) return;
      draft.pending = pending;
      saving = true;
      confirmSave.disabled = true;
      controls.querySelectorAll('button').forEach(node => { node.disabled = true; });
      for (const node of content.querySelectorAll('button')) node.disabled = true;
      status.textContent = 'Saving scores…';
      let receipt;
      try {
        receipt = await saveResults(pending, draft.players);
        draft.submitted = true;
        if (saveSheet(draft)) {
          scoreSheetStart();
          status.textContent = savedMessage || 'Game results saved.';
        }
      } catch (error) {
        review(draft, pending, pending.scores);
        status.textContent = error.message;
      } finally { saving = false; }
      if (receipt && dialog.open) onScoresSubmitted?.(content, receipt);
    });
  }
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  async function chooseGame(draft, scores) {
    screen('Add Game');
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Search games';
    search.setAttribute('aria-label', 'Search games');
    const options = el('div');
    const order = el('select');
    order.setAttribute('aria-label', 'Winning score');
    order.add(new Option('Highest score wins', 'high'));
    order.add(new Option('Lowest score wins', 'low'));
    content.append(search, order, options);
    button('Back to sheet', () => sheet(draft));
    options.textContent = 'Loading games…';
    try {
      const titles = await games();
      if (!options.isConnected) return;
      const render = () => {
        const query = search.value.trim().toLowerCase();
        options.replaceChildren();
        const matches = titles.filter(game => game.name.toLowerCase().includes(query)).slice(0, 12);
        for (const game of matches) button(game.name, () => review(draft, {game, order:order.value}, scores), options);
        if (!matches.length) options.textContent = 'No matching games.';
      };
      search.oninput = render;
      render();
      search.focus();
    } catch (error) { options.textContent = error.message; }
  }
  function sheet(draft) {
    if (draft.pending) return review(draft, draft.pending, draft.pending.scores);
    screen('Score Sheet',false);
    dialog.classList.add('aid-sheet-full');
    content.className = 'aid-sheet-content';
    const save = () => saveSheet(draft);
    const name = el('input');
    name.value = draft.name;
    name.setAttribute('aria-label', 'Sheet name');
    name.onchange = () => { draft.name = name.value.trim() || draft.name; save(); };
    content.append(name);
    const scroller = el('div');
    scroller.className = 'aid-sheet-scroll';
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', 'Scrollable score grid');
    const table = el('table');
    const header = table.createTHead().insertRow();
    table.setAttribute('aria-label', 'Scores by player and row');
    table.style.minWidth = (100 + 64 * draft.players.length) + 'px';
    const operations = el('th', 'Add / Subtract');
    operations.scope = 'col';
    header.append(operations);
    const totals = draft.players.map(player => {
      const column = el('th');
      column.scope = 'col';
      const total = el('strong');
      total.className = 'aid-score-total';
      column.append(el('span', player.name), total);
      header.append(column);
      return total;
    });
    const body = table.createTBody();
    scroller.append(table);
    content.append(scroller);
    const inputs = [];
    const recalculate = () => {
      status.textContent = '';
      return draft.players.map((_, col) => {
        let result = null;
        let valid = true;
        for (const [index, row] of draft.rows.entries()) {
          const raw = row.cells[col].trim();
          const cell = inputs[index][col];
          cell.removeAttribute('aria-invalid');
          if (!raw) continue;
          const value = Number(raw);
          const invalid = !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || !Number.isFinite(value)
            || (result !== null && row.operator === '÷' && value === 0);
          if (invalid) {
            cell.setAttribute('aria-invalid', 'true');
            valid = false;
            continue;
          }
          if (result === null) result = row.applyToOpening && row.operator === '−' ? -value : value;
          else if (row.operator === '+') result += value;
          else if (row.operator === '−') result -= value;
          else if (row.operator === '×') result *= value;
          else result /= value;
          if (!Number.isFinite(result)) {
            cell.setAttribute('aria-invalid', 'true');
            valid = false;
          }
        }
        totals[col].textContent = valid ? (result === null ? '—' : String(Number(result.toPrecision(14)))) : '—';
        if (!valid) status.textContent = 'Check the highlighted numbers.';
        return valid && result !== null ? Number(result.toPrecision(14)) : null;
      });
    };
    const add = () => {
      draft.rows.push(rows(draft.players)[0]);
      appendRow(draft.rows.length - 1);
      save();
    };
    function appendRow(index) {
      const row = draft.rows[index];
      const line = body.insertRow();
      const actions = line.insertCell();
      const sign = el('div');
      sign.className = 'aid-sign-control';
      sign.setAttribute('role', 'group');
      sign.setAttribute('aria-label', 'Row ' + (index + 1) + ' operation');
      actions.append(sign);
      const legacy = ['×', '÷'].includes(row.operator) ? el('small', 'Saved ' + row.operator) : null;
      if (legacy) actions.append(legacy);
      for (const [symbol, label] of [['+', 'Add'], ['−', 'Subtract']]) {
        const choice = button(symbol, () => {
          row.operator = symbol;
          row.applyToOpening = true;
          legacy?.remove();
          for (const control of sign.children) control.setAttribute('aria-pressed', String(control === choice));
          recalculate();
          save();
        }, sign);
        choice.setAttribute('aria-label', label + ' row ' + (index + 1));
        choice.setAttribute('aria-pressed', String(row.operator === symbol));
      }
      const remove = button('Remove', () => {
        draft.rows.splice(index, 1);
        if (!draft.rows.length) draft.rows = rows(draft.players);
        save();
        sheet(draft);
      }, actions);
      remove.className = 'aid-delete-score-row';
      remove.setAttribute('aria-label', 'Delete row ' + (index + 1));
      inputs.push(row.cells.map((value, col) => {
        const input = el('input');
        input.inputMode = 'decimal';
        input.enterKeyHint = 'next';
        input.value = value;
        input.setAttribute('aria-label', draft.players[col].name + ', row ' + (index + 1));
        input.oninput = () => { row.cells[col] = input.value; recalculate(); save(); };
        input.onkeydown = event => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          if (inputs[index][col + 1]) return inputs[index][col + 1].focus();
          if (!inputs[index + 1]) add();
          inputs[index + 1][0].focus();
        };
        line.insertCell().append(input);
        return input;
      }));
    }
    draft.rows.forEach((_, index) => appendRow(index));
    recalculate();
    const actions = el('div');
    actions.className = 'aid-sheet-actions';
    content.append(actions);
    button('Add Row', () => { add(); inputs.at(-1)[0].focus(); }, actions);
    if (games && saveResults) button('Add Game', () => {
      const scores = recalculate();
      if (scores.some(score => score === null)) {
        if (!status.textContent) status.textContent = 'Enter a score for every player before adding a game.';
        return;
      }
      chooseGame(draft, scores);
    }, actions).className = 'aid-sheet-review';
    button('Saved sheets', drafts, actions);
  }
  dialog.append(heading, controls, content, status);
  document.body.append(dialog);
  dialog.addEventListener('close', () => { soundboard.leave(); clearInterval(tick); dialog.remove(); }, {once:true});
  if (playerSelection) pick(players => {
    dialog.close();
    playerSelection.apply(players);
  }, playerSelection.initial);
  else if (initialShelf) void shelves(initialShelf);
  else if (initialTool === 'games') void shelves();
  else if (initialTool === 'scores') scoreSheetStart();
  else home();
  dialog.showModal();
  return dialog;
}
