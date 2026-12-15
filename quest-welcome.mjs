const assets = new URL('./quest-welcome-art/', import.meta.url);
const welcomeTrack = new URL('welcome.mp3', assets).href;
const backgroundTrack = new URL('clockwork-village.mp3', assets).href;
const song = new Audio(welcomeTrack);

export function attachQuestBackground(dialog, header) {
  const play = document.createElement('button');
  play.type = 'button';
  play.textContent = 'Play background music';
  play.hidden = true;
  header.append(play);

  function startBackground() {
    if (!dialog.isConnected) return;
    song.src = backgroundTrack;
    song.loop = true;
    song.play().then(() => { play.hidden = true; }, () => { play.hidden = false; });
  }

  play.onclick = startBackground;
  if (song.ended || song.paused) startBackground();
  else song.addEventListener('ended', startBackground, {once: true});

  dialog.addEventListener('close', () => {
    song.removeEventListener('ended', startBackground);
    if (song.src === backgroundTrack) song.pause();
  }, {once: true});
}
let context;
let active;

function tap() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  context ??= new AudioEngine();
  if (context.state === 'suspended') void context.resume().catch(() => {});
  const time = context.currentTime;
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.setValueAtTime(650, time);
  tone.frequency.exponentialRampToValueAtTime(330, time + 0.045);
  volume.gain.setValueAtTime(0.045, time);
  volume.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
  tone.connect(volume).connect(context.destination);
  tone.start(time);
  tone.stop(time + 0.06);
}

export function playQuestRewardSound() {
  if (context?.state !== 'running') return;
  for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
    const start = context.currentTime + index * 0.065;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.045, start + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.16);
  }
}

document.addEventListener('click', event => {
  if (event.target.closest('button, a[href]')?.closest('.quest-inbox, .quest-welcome')) tap();
});

export function openQuestWelcome(enterQuest, host, exitQuest) {
  if (active?.isConnected) return;
  const dialog = document.createElement('section');
  active = dialog;
  dialog.className = 'quest-welcome';
  dialog.setAttribute('aria-label', 'Welcome to RDU Quest');
  dialog.innerHTML = `
    <style>
      .quest-welcome {width:100%;min-height:100%;padding:0;background:#190f18;color:#fff3d1;border:1px solid #bd9252;border-radius:14px}
      .quest-welcome::backdrop {background:#100912d9}
      .quest-welcome .quest-film {position:relative;display:grid;place-items:center;background:#160f19}
      .quest-welcome video {display:block;width:100%;height:min(73dvh,52rem);object-fit:contain}
      .quest-welcome img {position:absolute;inset:0;margin:auto;width:100%;height:100%;object-fit:contain;pointer-events:none}
      .quest-welcome img[hidden] {display:none}
      .quest-welcome .quest-controls {display:flex;justify-content:center;gap:.5rem;flex-wrap:wrap;padding:.55rem}
    </style>
    <div class="quest-film"><video playsinline muted></video><img alt="Welcome to RDU Quest"></div>
    <div class="quest-controls">
      <button type="button" data-sound hidden>Play music</button>
      <button type="button" data-film hidden>Play video</button>
      <button type="button" data-enter>Enter Quest</button><button type="button" data-exit>Back to RDU</button>
    </div>`;
  const video = dialog.querySelector('video');
  const title = dialog.querySelector('img');
  const sound = dialog.querySelector('[data-sound]');
  const film = dialog.querySelector('[data-film]');
  const next = dialog.querySelector('[data-enter]');
  video.src = new URL('opening.mp4', assets);
  title.src = new URL('title.png', assets);
  video.muted = true;

  function playSong() {
    song.play().then(() => { sound.hidden = true; }, () => { sound.hidden = false; });
  }
  function playFilm() {
    video.play().then(() => { film.hidden = true; }, () => { film.hidden = false; });
  }
  if (song.src !== welcomeTrack) song.src = welcomeTrack;
  song.loop = false;
  if (song.ended) song.currentTime = 0;
  sound.onclick = playSong;
  film.onclick = playFilm;
  video.addEventListener('playing', () => { title.hidden = true; });
  video.addEventListener('ended', () => { title.hidden = false; });
  next.onclick = () => {
    dialog.dispatchEvent(new Event('close'));
    enterQuest();
  };
  dialog.querySelector('[data-exit]').onclick = exitQuest;
  dialog.addEventListener('close', () => {
    video.pause();
    dialog.remove();
    if (active === dialog) active = undefined;
  }, {once: true});
  host.append(dialog);
  next.focus({preventScroll:true});
  playSong();
  playFilm();
}
