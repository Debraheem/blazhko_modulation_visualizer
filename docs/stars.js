'use strict';

// Order pairs identify model components, never an identification from photometry.
const starKeys = Object.keys(series);
const starOptions = new URLSearchParams(location.search);
const requestedStar = viewSession.saved?.star ?? starOptions.get('star');
const initialStar = starKeys.includes(requestedStar) ? requestedStar : 'V783';
let selectedStar = initialStar;
function referenceInfo(key) {
  const d = series[key];
  const ogle = Boolean(d.ng);
  const name = ogle ? 'OGLE-' + key.slice(4) : key === 'ZCVn' ? 'Z CVn' : 'V783 Cyg';
  const band = ogle ? 'I' : key === 'ZCVn' ? 'V' : 'Kepler';
  return {
    name, band, ogle, model: ogle ? 2742 : 2720, cycle: ogle ? 317 : 489,
    orders: '(0, ' + (d.ng || 221) + ')',
    partner: ogle ? '(0, ' + d.companion + ')' : '(1, 202)'
  };
}

function initSettings() {
  if (['light', 'dark'].includes(starOptions.get('theme'))) $('theme').value = starOptions.get('theme');
  const angle = Number(starOptions.get('i'));
  if (starOptions.has('i') && Number.isFinite(angle) && angle >= 0 && angle <= 180) $('inc').value = angle;
}

function syncLinks() {
  const options = new URLSearchParams();
  if (selectedStar !== 'V783') options.set('star', selectedStar);
  if (+$('inc').value !== 60) options.set('i', $('inc').value);
  if ($('theme').value !== 'auto') options.set('theme', $('theme').value);
  const suffix = options.toString() ? '?' + options : '';
  $('interiorLink').href = 'interior/index.html' + suffix;
  if ($('dipolePlots')) $('dipolePlots').href = 'dipole.html' + suffix;
  if ($('back')) $('back').href = 'index.html' + suffix;
  if ($('spectraLink')) $('spectraLink').href = 'index.html' + suffix + '#spectra';
  if ($('equations')) $('equations').href = 'index.html' + suffix + '#physics';
  const modelOptions = new URLSearchParams();
  if (series[selectedStar].ng) modelOptions.set('mode', selectedStar);
  if (options.has('theme')) modelOptions.set('theme', options.get('theme'));
  $('allModes').href = '2742.html' + (modelOptions.toString() ? '?' + modelOptions : '');
  if (location.protocol.startsWith('http') && location.search !== suffix)
    history.replaceState(null, '', location.pathname + suffix + location.hash);
}

function setReference(key) {
  selectedStar = key;
  const info = referenceInfo(key);
  for (const id of starKeys) $(id).setAttribute('aria-pressed', String(id === key));
  $('modelInfo').textContent = 'Model ' + info.model + ', cycle ' + info.cycle;
  $('orders').textContent = info.orders;
  syncLinks();
  return info;
}
