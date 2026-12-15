'use strict';
const get = id => document.getElementById(id);
const theme = get('theme');
const dark = matchMedia('(prefers-color-scheme: dark)');
const params = new URLSearchParams(location.search);
const menu = get('mode');

function syncLinks() {
  const options = new URLSearchParams();
  if (theme.value !== 'auto') options.set('theme', theme.value);
  options.set('mode', menu.value);
  get('interiorLink').href = 'interior/index.html?' + options;
  if (location.protocol.startsWith('http')) {
    const url = new URL(location.href);
    url.searchParams.set('mode', menu.value);
    if (theme.value === 'auto') url.searchParams.delete('theme');
    else url.searchParams.set('theme', theme.value);
    if (url.href !== location.href) history.replaceState(null, '', url);
  }

  options.delete('mode');
  if (menu.value.startsWith('OGLE')) {
    options.set('star', menu.value);
    options.set('i', '0');
  }
  const suffix = options.toString() ? '?' + options : '';
  get('surfaceLink').href = 'index.html' + suffix;
  get('phaseLink').href = 'dipole.html' + suffix;
}
function applyTheme() {
  syncLinks();
  document.documentElement.toggleAttribute('data-dark', theme.value === 'dark' || (theme.value === 'auto' && dark.matches));
}
if (['light', 'dark'].includes(params.get('theme'))) theme.value = params.get('theme');
dark.addEventListener('change', applyTheme);
theme.addEventListener('change', applyTheme);
applyTheme();
const player = document.querySelector('video');
const revision = new URL(player.src).search;
function turns(source) {
  return (lineSpectra.double194[source].beat / lineSpectra.double195[source].beat).toFixed(2);
}
const two = 'The dashed and dash-dotted curves separate the two contributions. Black gives their sum. The shorter modulation makes ' +
  turns('model') + ' turns per long model beat and ' + turns('fit') + ' in the OGLE reconstruction.';
function show() {
  syncLinks();
  const key = menu.value;
  const cells = get(key).cells;
  const interactive = key.startsWith('OGLE');
  const base = (interactive ? 'figures/' : '2742/') + key;
  get('gif').hidden = !interactive;
  if (interactive) get('gif').href = base + '.gif' + revision;
  const play = !player.paused && !player.ended;
  if (player.getAttribute('src') !== base + '.mp4' + revision) {
    player.pause();
    player.poster = base + '.png' + revision;
    player.src = base + '.mp4' + revision;
    player.playbackRate = +get('speed').value;
    if (play) player.play().catch(() => {});
  }
  get('movie').href = base + '.mp4' + revision;
  get('still').href = base + '.pdf' + revision;
  get('detail').textContent = 'OGLE-BLG-RRLYR-' + cells[2].textContent + '  ·  ' + cells[0].textContent + '  ·  ' + cells[3].textContent + ' d observed, ' + cells[1].textContent + ' d in the model';
  get('interpret').textContent = key === 'double' ? two : interactive ?
    'Both columns have a first Fourier semiamplitude of ' + cells[4].textContent + ' mmag at maximum light. The dipole label gives the main low-frequency component of the model. The periods advance independently.' : 'The comparison spans one model beat. The OGLE curve advances with its measured period. Replay returns both to the start.';
  document.querySelectorAll('tbody tr').forEach(row => row.classList.toggle('chosen', row.id === key));
}
if (Array.from(menu.options).some(o => o.value === params.get('mode'))) menu.value = params.get('mode');
viewSession.remember(['mode', 'speed', 'spectrumComponent', 'spectrumHarmonic'], () => ({
  time: player.currentTime, playing: !player.paused && !player.ended
}));
menu.addEventListener('change', show);
show();
const playButton = get('play');
const scrub = get('scrub');
function update() {
  const fraction = player.duration ? player.currentTime / player.duration : 0;
  scrub.value = fraction;
  const key = menu.value === 'double' ? 'double194' : menu.value;
  const days = lineSpectra[key].model.beat;
  get('elapsed').textContent = (fraction * days).toFixed(1) + ' d';
  playButton.textContent = player.ended ? 'Replay' : player.paused ? 'Play' : 'Pause';
}
player.controls = false;
document.querySelector('.transport').hidden = false;
for (const ev of ['timeupdate','loadedmetadata','play','pause','ended','emptied']) player.addEventListener(ev, update);
function toggle() {
  if (player.paused) player.play().catch(() => { player.controls = true; });
  else player.pause();
}
playButton.onclick = toggle;
player.onclick = toggle;
scrub.oninput = () => {
  if (Number.isFinite(player.duration)) player.currentTime = Number(scrub.value) * player.duration;
};
get('expand').onclick = async () => {
  if (player.requestFullscreen) {
    player.controls = true;
    try { await player.requestFullscreen(); } catch { player.controls = false; }
  } else if (player.webkitEnterFullscreen) player.webkitEnterFullscreen();
};
if (!player.requestFullscreen && !player.webkitEnterFullscreen) get('expand').hidden = true;
document.addEventListener('fullscreenchange', () => { player.controls = document.fullscreenElement === player; });
update();
function speed() {
  player.defaultPlaybackRate = player.playbackRate = +get('speed').value;
}
get('speed').onchange = speed;
get('reset').onclick = () => {
  get('speed').value = '1';
  speed();
  player.currentTime = 0;
};
speed();
if (viewSession.saved?.time) player.currentTime = viewSession.saved.time;
if (viewSession.autoplay) player.play().catch(update);
