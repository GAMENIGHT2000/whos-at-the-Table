const defaults = [
  ['jeopardy', 'Jeopardy', '⏳'],
  ['champion', 'Champion', '🏆'],
  ['loser', 'Loser', '🎺'],
  ['laugh-track', 'Laugh Track', '😄'],
].map(([id, label, icon]) => ({id, label, icon, source:new URL('soundboard-audio/'+id+'.mp3',import.meta.url).href}));

async function boardStorage() {
  const request = indexedDB.open('rdu-soundboard', 1);
  return new Promise((resolve, reject) => {
    request.onupgradeneeded = () => request.result.createObjectStore('settings');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function boardSettings(owner, clips) {
  const db = await boardStorage();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('settings', clips ? 'readwrite' : 'readonly');
      const store = tx.objectStore('settings');
      const request = clips ? store.put(clips, owner) : store.get(owner);
      tx.oncomplete = () => resolve(clips ?? request.result ?? defaults);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function createSoundboard({owner, editor, el, button, content, status}) {
  let current, sourceURL, viewCount = 0, volume = .65;
  const stop = () => {
    if (current) {
      current.pause();
      current.removeAttribute('src');
      current.load();
      current = undefined;
    }
    if (sourceURL) URL.revokeObjectURL(sourceURL);
    sourceURL = undefined;
  };

  async function show() {
    const view = ++viewCount;
    const grid = el('div');
    grid.className = 'aid-grid aid-tool-grid';
    const tools = el('div');
    tools.className = 'aid-controls';
    const management = el('div');
    management.className = 'soundboard-editor';
    content.append(grid, tools, management);
    let clips;
    try { clips = await boardSettings(owner); }
    catch { clips = defaults; }
    if (view !== viewCount) return;

    button('Stop', () => { stop(); status.textContent = 'Playback stopped.'; }, tools);
    const volumeLabel = el('label', 'Volume ');
    const slider = el('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(Math.round(volume * 100));
    slider.oninput = () => {
      volume = Number(slider.value) / 100;
      if (current) current.volume = volume;
    };
    volumeLabel.append(slider);
    tools.append(volumeLabel);

    function draw() {
      grid.replaceChildren();
      for (const clip of clips) {
        const tile = button(clip.label, () => {
          stop();
          const audio = new Audio();
          current = audio;
          audio.volume = volume;
          if (clip.file) sourceURL = URL.createObjectURL(clip.file);
          audio.src = sourceURL ?? clip.source;
          audio.onended = () => {
            if (current !== audio) return;
            stop();
            status.textContent = clip.label + ' finished.';
          };
          status.textContent = 'Loading ' + clip.label + '…';
          audio.play().then(() => {
            if (current === audio) status.textContent = 'Playing ' + clip.label + '.';
          }).catch(() => {
            if (current !== audio) return;
            stop();
            status.textContent = clip.label + ' could not play. Try another sound.';
          });
        }, grid);
        const icon = el('span', clip.icon || '♪');
        icon.className = 'aid-tool-icon';
        icon.setAttribute('aria-hidden', 'true');
        tile.prepend(icon);
      }
    }

    if (editor) {
      const panel = el('details');
      panel.append(el('summary', 'Manage Sounds on This Device'));
      management.append(panel);
      const renderEditor = () => {
        panel.querySelectorAll('form').forEach(form => form.remove());
        const form = el('form');
        const selected = el('select');
        selected.setAttribute('aria-label', 'Sound to manage');
        selected.add(new Option('Add sound', ''));
        for (const clip of clips) selected.add(new Option(clip.label, clip.id));
        const name = el('input');
        name.required = true;
        name.maxLength = 48;
        name.setAttribute('aria-label', 'Sound name');
        name.placeholder = 'Sound name';
        const file = el('input');
        file.type = 'file';
        file.accept = '.mp3,audio/mpeg';
        file.setAttribute('aria-label', 'MP3 file');
        selected.onchange = () => {
          name.value = clips.find(clip => clip.id === selected.value)?.label ?? '';
          file.value = '';
        };
        async function save(next, keep) {
          try {
            await boardSettings(owner, next);
            if (view !== viewCount) return;
            clips = next;
            draw();
            renderEditor();
            const select = panel.querySelector('select');
            select.value = keep;
            select.onchange();
            status.textContent = 'Soundboard saved on this browser.';
          } catch {
            status.textContent = 'Could not save the soundboard on this browser.';
          }
        }
        form.append(selected, name, file);
        const submit = el('button', 'Save sound');
        form.append(submit);
        form.onsubmit = event => {
          event.preventDefault();
          const label = name.value.trim();
          const previous = clips.find(clip => clip.id === selected.value);
          const replacement = file.files[0];
          if (!label || (!previous && !replacement) || (replacement && (!/\.mp3$/i.test(replacement.name) || replacement.size > 15_000_000))) {
            status.textContent = 'Enter a name and choose an MP3 under 15 MB for a new or replacement sound.';
            return;
          }
          const updated = {...previous, id:previous?.id ?? crypto.randomUUID(), label};
          if (replacement) updated.file = replacement;
          save(previous ? clips.map(clip => clip.id === updated.id ? updated : clip) : [...clips, updated], updated.id);
        };
        for (const [label, offset] of [['Move earlier', -1], ['Move later', 1]]) {
          button(label, () => {
            const index = clips.findIndex(clip => clip.id === selected.value);
            const destination = index + offset;
            if (index < 0 || destination < 0 || destination >= clips.length) return;
            const next = [...clips];
            [next[index], next[destination]] = [next[destination], next[index]];
            save(next, selected.value);
          }, form);
        }
        panel.append(form);
      };
      renderEditor();
    }
    draw();
  }

  return {show, leave:() => { viewCount++; stop(); }};
}
