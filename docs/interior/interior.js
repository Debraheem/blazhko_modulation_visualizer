'use strict';
// Navigation and theme follow the other viewers. Only a whitelisted model number
// is used to construct a script URL. Opening a local copy works without a server.
const $ = id => document.getElementById(id);
const interiorModels = {};
const params = new URLSearchParams(location.search);
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const modeForStar = { V783: 221, ZCVn: 221, OGLE02456: 197, OGLE01078: 198 };
const sourceStar = params.get('star') || params.get('mode');
const startingOrder = Object.prototype.hasOwnProperty.call(modeForStar, sourceStar) ? modeForStar[sourceStar] :
  params.get('mode') === 'double' ? 194 : Number(params.get('mode')?.replace(/^g/, ''));
const ink = {};
const pi = Math.PI, deg = pi / 180;
const colors = managua;
const ramp = colors.map(c => 'rgb(' + c.join(',') + ')').join(',');
for (const v of document.querySelectorAll('.shade'))
  v.style.background = 'linear-gradient(90deg,' + ramp + ')';

function syncLinks() {
  const order = Number($('mode').value);
  const star = order === 197 ? 'OGLE02456' : order === 198 ? 'OGLE01078' :
    order === 221 && sourceStar === 'ZCVn' ? 'ZCVn' : 'V783';
  const theme = $('theme').value;
  function url(file, options) {
    const link = new URL(file, location.href);
    if (theme !== 'auto')
      link.searchParams.set('theme', theme);
    for (const [key, value] of Object.entries(options)) {
      if (value)
        link.searchParams.set(key, value);
    }
    return link;
  }
  const ref = { star: star === 'V783' ? null : star, i: params.get('i') };
  $('surfaceLink').href = url('../index.html', ref);
  $('phaseLink').href = url('../dipole.html', ref);
  $('modelLink').href = url('../2742.html', { mode: order === 221 ? null : 'g' + order });
  if (location.protocol.startsWith('http')) {
    const here = url('index.html', {
      mode: order === 221 ? null : 'g' + order,
      star: star === 'ZCVn' ? star : null,
      i: ref.i
    });
    history.replaceState(null, '', location.pathname + here.search + location.hash);
  }
}

function setTheme() {
  const theme = $('theme').value;
  const dark = theme === 'dark' || (theme === 'auto' && systemDark.matches);
  document.documentElement.toggleAttribute('data-dark', dark);
  const style = getComputedStyle(document.documentElement);
  for (const k of ['blue', 'rust', 'paper', 'muted', 'line', 'soft', 'core', 'hydrogen', 'select', 'brush', 'axis', 'guide']) {
    ink[k] = style.getPropertyValue('--' + k).trim();
  }
  ink.r = ink.blue;
  ink.h = ink.rust;
  syncLinks();
  if (!$('panels').hidden) {
    drawWhole();
    update();
  }
}
// Each model has one common radial grid and one or more growing dipoles.
// Fetch the file once on first use, then decode just the selected solution.

function loadModel(model) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'data/' + model + '.js?v=2';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}
async function choose() {
  const saved = mode ? null : viewSession.saved;
  const resume = mode ? playing : viewSession.autoplay;
  stop();
  const order = Number($('mode').value);
  const model = order === 221 ? 2720 : 2742;
  $('mode').disabled = $('restore').disabled = true;
  $('panels').hidden = $('stats').hidden = $('retry').hidden = true;
  $('message').textContent = 'Loading the displacement profiles for model ' + model + '…';
  $('status').hidden = false;
  $('pairNote').hidden = !(params.get('mode') === 'double' && order === 194);
  syncLinks();
  try {
    if (!interiorModels[model])
      await loadModel(model);
    grid = interiorModels[model].grid;
    mode = interiorModels[model].modes[order];
    decodeProfiles();
    $('panels').hidden = $('stats').hidden = false;
    $('status').hidden = true;
    if (saved && saved.order === order && saved.li >= 0 && saved.li < saved.ri && saved.ri < grid.m.length) {
      auto = saved.auto;
      requestedGain = saved.requestedGain ?? saved.gain;
      requestedThickness = saved.thickness ?? defaultThickness;
      setView(saved.map, false);
      region(saved.region, saved.li, saved.ri);
      probe = clamp(saved.probe, first, last);
      drawLocal();
      $('guide').open = saved.guide || location.hash === '#guide';
    } else {
      reset(false);
    }
    showTiming();
    if (resume) play();
    if (['#overview', '#scene', '#profile'].includes(location.hash))
      $(location.hash.slice(1)).scrollIntoView();
  }
  catch (error) {
    console.error('Unable to open the interior model', error);
    $('panels').hidden = $('stats').hidden = true;
    $('status').hidden = $('retry').hidden = false;
    $('message').textContent = 'Could not load the profiles for model ' + model + '. ';
  }
  finally {
    $('mode').disabled = $('restore').disabled = false;
  }
}

function openGuide() {
  if (location.hash === '#guide')
    $('guide').open = true;
}
// The selected shell runs from material face li to ri. The detailed plot spans first to last.

function unpack(s, wide = false) {
  const b = atob(s), t = new Uint8Array(b.length);
  for (let i = 0; i < t.length; i++)
    t[i] = b.charCodeAt(i);
  return wide ? new Float64Array(t.buffer) : new Float32Array(t.buffer);
}
let mode, grid, li, ri, first, last, lo, hi, probe, playing = false, past, frameId, turning = false, brush = null, mesh = null, frame = null;
const maxGain = 500_000;
const latitude = 35, latitudeSteps = 42, sinLatitude = Math.sin(latitude * deg);
let layers, gainLimit, requestedGain = 1;
const defaultThickness = +$('thickness').defaultValue;
let requestedThickness = defaultThickness, stretch = 1;
let limits, auto = true, gain = 1, pulseFraction, dipoleFraction, minWidth, span, place, wholeAxis, detailAxis;
const clamp = (v, l, h) => Math.min(h, Math.max(l, v)), dot = (x, y, f) => x + (y - x) * f;

function lower(x, m) {
  let i = 0, j = m.length - 1;
  while (i < j) {
    let k = (i + j) >> 1;
    if (m[k] < x)
      i = k + 1;
    else
      j = k;
  }
  return i;
}

function nearest(x, m) {
  const j = lower(x, m);
  return j > 0 && x - m[j - 1] < m[j] - x ? j - 1 : j;
}

function lengthText(x, signed = false) {
  let z = Math.abs(x), u = z >= 1000 ? 1000 : z >= .1 ? 1 : z >= .001 ? .01 : z === 0 ? 1 : .001;
  return (x < 0 ? '−' : signed && x > 0 ? '+' : '') + (z / u).toLocaleString('en-US', { maximumSignificantDigits: 3, useGrouping: false }) + (u === 1000 ? ' km' : u === 1 ? ' m' : u === .01 ? ' cm' : ' mm');
}
const multiplier = x => x.toLocaleString('en-US', { maximumSignificantDigits: 4 }) + '×', prec = w => clamp(Math.ceil(-Math.log10(w)) + 2, 4, 12);

function decodeProfiles() {
  if (typeof grid.m === 'string') {
    for (const k of ['r', 'h', 'm', 'ph', 'x', 'dr', 'peak', 'parent'])
      grid[k] = unpack(grid[k], ['m', 'ph', 'x'].includes(k));
    grid.idx = new Uint16Array(grid.m.length);
    grid.frac = new Float64Array(grid.m.length);
    for (let i = 0, j = 1; i < grid.m.length; i++) {
      if (i > grid.parent[j])
        j++;
      grid.idx[i] = j;
      const l = grid.parent[j - 1], h = grid.parent[j];
      grid.frac[i] = (grid.m[i] - grid.m[l]) / (grid.m[h] - grid.m[l]);
    }
  }
  if (typeof mode.q === 'string') {
    mode.q = unpack(mode.q, true);
    mode.h = unpack(mode.h);
    mode.r = unpack(mode.r);
    prepareMotionBounds();
  }
  $('stats').innerHTML = [
    'Peak core shift <strong>' + lengthText(mode.com) + '</strong>',
    'Peak horizontal displacement near H burning <strong>' + lengthText(mode.peak) + '</strong>',
    'Peak resolved gradient <strong>' + mode.grad.toPrecision(3) + '</strong>',
    'Dipole normalized to 0.01% peak polar temperature perturbation.'
  ].join(' &nbsp; · &nbsp; ');
}

function stop() {
  playing = false;
  cancelAnimationFrame(frameId);
  $('play').textContent = '▶ Play';
}

function reset(full = true) {
  stop();
  $('beat').value = 0;
  $('pulse').value = mode.s;
  if (full) {
    $('az').value = -18;
    $('el').value = -19;
    $('view').value = 'signed';
    $('sharedAngle').checked = false;
    $('polarAngle').value = $('polarAngle').defaultValue;
    showProfileAngle();
    $('ghost').checked = true;
    $('edges').value = 'auto';
    $('stretch').checked = true;
    requestedThickness = defaultThickness;
    $('motion').value = 'sum';
    $('timescale').value = 'linked';
    $('speed').value = '1';
    showTiming();
    setView('both', false);
  }
  auto = true;
  region('shell');
}

function setView(v, draw = true) {
  for (let name of ['both', 'onlyr', 'onlyh']) {
    $(name).classList.toggle('active', name === v);
    $(name).setAttribute('aria-pressed', String(name === v));
  }
  for (let k of ['r', 'h'])
    $('p' + k).hidden = v !== 'both' && v !== 'only' + k;
  $('views').classList.toggle('single', v !== 'both');
  if (draw)
    update();
}

function region(name, left, right) {
  if (name === 'custom') return select(left, right, true);
  const M = grid.m.at(-1), mid = (grid.m[mode.il] + grid.m[mode.ir]) / 2;
  const range = {
    all: [0, M], core: [0, grid.cc], rad: [grid.cc, .53],
    burn: [grid.l, grid.u], shell: [mid - .0016, mid + .0016],
    env: [.65, M], surf: [M - 1e-5, M]
  }[name];
  $('region').value = name;
  lo = nearest(range[0], grid.m);
  hi = nearest(range[1], grid.m);
  select(left ?? (name === 'shell' ? mode.il : lo), right ?? (name === 'shell' ? mode.ir : hi));
}

function select(l, r, manual = false) {
  li = clamp(l, 0, grid.m.length - 2);
  ri = clamp(r, li + 1, grid.m.length - 1);
  if (manual) {
    $('region').value = 'custom';
    lo = 0;
    hi = grid.m.length - 1;
  }
  span = grid.m[ri] - grid.m[li];
  place = (grid.m[li] + grid.m[ri]) / 2;
  if ($('region').value === 'shell') {
    first = lo;
    last = hi;
  }
  else {
    first = clamp(Math.min(li - 6, nearest(grid.m[li] - span * .32, grid.m)), lo, li);
    last = clamp(Math.max(ri + 6, nearest(grid.m[ri] + span * .32, grid.m)), ri, hi);
  }
  probe = nearest(place, grid.m);
  const w = grid.m[hi] - grid.m[lo], j = clamp(probe, lo + 1, hi);
  minWidth = Math.max(1e-12, Math.min(w / 50, span, (grid.m[j] - grid.m[j - 1]) * .8));
  $('pos').value = (place - grid.m[lo]) / w;
  $('width').value = clamp(Math.log(span / minWidth) / Math.log(w / minWidth), 0, 1);
  $('rows').rows[0].cells[1].textContent = grid.m[li].toFixed(prec(span));
  $('rows').rows[1].cells[1].textContent = grid.m[ri].toFixed(prec(span));
  $('posval').textContent = place.toFixed(prec(span)) + ' M☉';
  $('widthval').textContent = (+span.toPrecision(3)) + ' M☉';
  $('pos').setAttribute('aria-valuetext', $('posval').textContent);
  $('width').setAttribute('aria-valuetext', $('widthval').textContent);
  limits = { r: 0, h: 0 };
  for (let i = li; i <= ri; i++) {
    limits.r = Math.max(limits.r, mode.r[i] * sinLatitude);
    limits.h = Math.max(limits.h, mode.h[i]);
  }
  for (let k of ['r', 'h']) {
    $(k + 'min').textContent = '−' + lengthText(limits[k]);
    $(k + 'max').textContent = '+' + lengthText(limits[k]);
  }
  layers = sampleLayers();
  scaleThickness();
  drawWhole();
  update();
}

function centered(m, width, manual = false) {
  const l = manual ? 0 : lo, r = manual ? grid.m.length - 1 : hi, U = grid.m[r], w = Math.min(U - grid.m[l], width), x = clamp(m - w / 2, grid.m[l], U - w);
  let i = clamp(nearest(x, grid.m), l, r - 1);
  select(i, Math.max(i + 1, nearest(x + w, grid.m)), manual);
}

// Use the same material faces for the geometric limit and for rendering.
function sampleLayers() {
  const samp = new Set([li, ri]), outer = grid.x[ri];
  if (ri - li <= 168) {
    for (let i = li; i <= ri; i++)
      samp.add(i);
  }
  else {
    for (let i = 1; i < 84; i++) {
      samp.add(Math.round(dot(li, ri, i / 84)));
      samp.add(nearest(dot(grid.x[li], outer, i / 84), grid.x));
    }
  }
  return [...samp].sort((a, b) => a - b);
}

function meanRadius(i) {
  return grid.x[ri] - stretch * (grid.x[ri] - grid.x[i]);
}

// The pulse and the complex dipole state are interpolated linearly in phase.
// The extrema of a component and of its differences are bounded at the knots.
// Take differences before absolute values so a translation costs no strain.
function differenceBound(a, i, b, j) {
  const left = grid[a], right = grid[b];
  let bound = 0;
  for (let k = 0; k < grid.p; k++)
    bound += Math.abs(left[i * grid.p + k] - right[j * grid.p + k]) * mode.qMax[k];
  return Math.min(bound, mode[a][i] + mode[b][j]);
}

function prepareMotionBounds() {
  const n = grid.x.length;
  if (!grid.compression) {
    // Reserve the full 1× pulse before testing any dipole magnification.
    // Record inward travel in km and the fractional contraction of each gap.
    grid.inward = new Float64Array(n);
    grid.compression = new Float64Array(n);
    for (let j = 0; j < grid.ph.length; j++) {
      const volumes = pulseVolumes(j, 0, n - 1);
      let prev = pulseRadius(volumes, 0);
      for (let i = 1; i < n; i++) {
        const x = pulseRadius(volumes, i);
        const contraction = 1 - (x - prev) / (grid.x[i] - grid.x[i - 1]);
        grid.inward[i] = Math.max(grid.inward[i], grid.x[i] - x);
        grid.compression[i] = Math.max(grid.compression[i], contraction);
        prev = x;
      }
    }
  }
  // The modulus bounds every Blazhko phase, including phases between frames.
  mode.qMax = new Float64Array(grid.p);
  for (let j = 0; j < mode.q.length; j += 2) {
    const k = (j / 2) % grid.p;
    mode.qMax[k] = Math.max(mode.qMax[k], Math.hypot(mode.q[j], mode.q[j + 1]));
  }
  mode.radialSlope = new Float64Array(n);
  for (let i = 1; i < n; i++)
    mode.radialSlope[i] = differenceBound('r', i, 'r', i - 1) / (1000 * (grid.x[i] - grid.x[i - 1]));
}

function motionLimit(pulse) {
  let inward = 0, compression = 0, tilt = 0, shear = 0;
  // A dipole translates each sphere by h along the axis and changes its
  // radius by (r - h) sin(latitude). A uniform shift can cross the origin.
  for (let k = 0; k < layers.length; k++) {
    const i = layers[k], radius = 1000 * (meanRadius(i) - (pulse ? grid.inward[i] : 0));
    if (i > 0) {
      if (radius <= 0) return 1;
      const shape = differenceBound('r', i, 'h', i);
      const shift = i === li ? differenceBound('r', i, 'r', 0) : 0;
      tilt = Math.max(tilt, shape / radius);
      inward = Math.max(inward, sinLatitude * Math.max(shape, shift) / radius);
    }
    if (k > 0) {
      // Check every mass interval for crossing. Sum their minimum widths
      // to bound the shear between the two faces used in the drawing.
      const prev = layers[k - 1];
      let gap = 0;
      for (let j = prev + 1; j <= i; j++) {
        const remaining = stretch - (pulse ? grid.compression[j] : 0);
        if (remaining <= 0) return 1;
        compression = Math.max(compression, sinLatitude * mode.radialSlope[j] / remaining);
        gap += 1000 * (grid.x[j] - grid.x[j - 1]) * remaining;
      }
      shear = Math.max(shear, differenceBound('h', i, 'h', prev) / gap);
    }
  }
  // Keep the meridian triangles oriented even when layers slide sideways.
  // For gain g, require (1 - g*inward)(1 - g*closing) > g²*coupling.
  // The half step accounts for each straight chord between latitude samples.
  const halfStep = latitude * deg / latitudeSteps;
  const closing = compression + shear * Math.tan(halfStep);
  const coupling = shear * tilt / Math.cos(halfStep);
  // Leave a 5% margin below the first possible zero. Always allow 1×.
  const rate = (inward + closing + Math.hypot(inward - closing, 2 * Math.sqrt(coupling))) / 2;
  return clamp(.95 / rate, 1, maxGain);
}

function scaleMotion() {
  const kind = $('motion').value, outer = grid.x[ri] * 1000;
  const pulse = kind !== 'dip', dip = kind !== 'pulse';
  let pulsePeak = 0, dipolePeak = 0;
  for (let i = li; i <= ri; i++) {
    if (pulse) pulsePeak = Math.max(pulsePeak, grid.peak[i]);
    if (dip) dipolePeak = Math.max(dipolePeak, Math.hypot(mode.r[i] * sinLatitude, mode.h[i]));
  }
  pulseFraction = pulsePeak / outer;
  dipoleFraction = dipolePeak / outer;
  gainLimit = dip ? motionLimit(pulse) : 1;
  gain = dip ? clamp(auto ? .138 / dipoleFraction : requestedGain, 1, gainLimit) : 1;
  $('amp').disabled = gainLimit === 1;
  $('auto').disabled = $('physical').disabled = !dip;
  $('amp').value = gainLimit === 1 ? 0 : Math.log(gain) / Math.log(gainLimit);
  $('ampLimit').textContent = dip ? 'Max ' + multiplier(gainLimit) : '';
  $('scaleNote').textContent = (pulse ? 'Radial pulse at 1×. ' : 'Radial pulse off. ') +
    'Colors show the dipole displacement at 1×. Drag to rotate.';
  labelGain();
}

// Stretch only the mean separation of the material faces. Keep the requested
// depth when a broader interval temporarily requires a larger minimum.
function scaleThickness() {
  const slider = $('thickness'), expand = $('stretch');
  const km = grid.x[ri] - grid.x[li];
  const natural = 100 * km / grid.x[ri];
  const limit = 75;
  expand.disabled = natural >= limit;
  slider.disabled = expand.disabled || !expand.checked;
  slider.min = expand.disabled ? 0 : natural;
  slider.max = Math.max(limit, natural);
  const shown = slider.disabled ? natural : clamp(requestedThickness, natural, limit);
  slider.value = shown;
  stretch = shown / natural;
  const text = stretch === 1 ? 'True thickness' : Number(shown.toFixed(1)) + '% of outer radius';
  $('thicknessValue').textContent = text;
  slider.setAttribute('aria-valuetext', text);
  const length = km >= 1 ? km.toLocaleString('en-US', { maximumSignificantDigits: 4 }) + ' km' : lengthText(km * 1000);
  $('thick').textContent = 'Mean thickness ' + length + '   ·   ' +
    (stretch > 1 ? 'Thickness shown at ' + multiplier(stretch) : 'True layer proportions');
  mesh = null;
  scaleMotion();
}

function labelGain() {
  const dip = $('motion').value !== 'pulse';
  $('ampval').textContent = dip ? multiplier(gain) : 'Off';
  $('amp').setAttribute('aria-valuetext', dip ? multiplier(gain) + ', maximum ' + multiplier(gainLimit) : 'Off');
  $('auto').classList.toggle('active', dip && auto);
  $('auto').setAttribute('aria-pressed', String(dip && auto));
  $('physical').classList.toggle('active', dip && !auto && gain === 1);
  $('physical').setAttribute('aria-pressed', String(dip && !auto && gain === 1));
}
// Interpolate the mechanical solution in phase, and recover the moving
// Lagrangian radii in volume on the original parent grid at both samples.

function pulseVolumes(sample, left, right) {
  const n = grid.parent.length, volumes = new Float64Array(n);
  for (let k = grid.idx[left] - 1; k <= grid.idx[right]; k++) {
    const x = grid.x[grid.parent[k]] + .001 * grid.dr[sample * n + k];
    volumes[k] = x * x * x;
  }
  return volumes;
}

function pulseRadius(volumes, i) {
  const k = grid.idx[i];
  return Math.cbrt(dot(volumes[k - 1], volumes[k], grid.frac[i]));
}

function signed() {
  const ph = +$('pulse').value, b = +$('beat').value;
  $('pval').textContent = ph.toFixed(4);
  $('bval').textContent = b.toFixed(4);
  const q = new Float64Array(grid.p), j = Math.max(1, lower(ph, grid.ph)), f = (ph - grid.ph[j - 1]) / (grid.ph[j] - grid.ph[j - 1]);
  const cb = Math.cos(2 * pi * b), sb = Math.sin(2 * pi * b);
  for (let k = 0; k < grid.p; k++) {
    let l = 2 * ((j - 1) * grid.p + k), r = l + 2 * grid.p;
    q[k] = cb * dot(mode.q[l], mode.q[r], f) - sb * dot(mode.q[l + 1], mode.q[r + 1], f);
  }
  const z = { r: new Float64Array(last + 1), h: new Float64Array(last + 1), p: new Float64Array(last + 1) };
  const v0 = pulseVolumes(j - 1, first, last), v1 = pulseVolumes(j, first, last);
  for (let i = first; i <= last; i++) {
    let r = 0, h = 0;
    for (let k = 0, n = i * grid.p; k < grid.p; k++) {
      r += grid.r[n + k] * q[k];
      h += grid.h[n + k] * q[k];
    }
    z.r[i] = r;
    z.h[i] = h;
    const x = pulseRadius(v0, i), y = pulseRadius(v1, i);
    z.p[i] = 1000 * dot(x - grid.x[i], y - grid.x[i], f);
  }
  return z;
}

// Pick units and decimal places from each face's full excursion. They stay
// fixed through zero crossings and through both phases of the animation.
function displacement(value, peak, showSign = true) {
  const [scale, unit] = peak >= 1000 ? [1000, 'km'] :
    peak >= 1 || peak === 0 ? [1, 'm'] : peak >= .01 ? [.01, 'cm'] : [.001, 'mm'];
  const digits = clamp(3 - Math.floor(Math.log10(peak / scale || 1)), 0, 5);
  const magnitude = Math.abs(value / scale).toFixed(digits);
  const sign = !showSign || Number(magnitude) === 0 ? '' : value < 0 ? '−' : '+';
  return sign + magnitude + ' ' + unit;
}

function faces(z) {
  const rows = $('rows').rows;
  for (const [j, i] of [li, ri].entries()) {
    const cells = rows[j].cells;
    cells[2].textContent = displacement(z.p[i], grid.peak[i]);
    cells[3].textContent = displacement(z.r[i], mode.r[i]);
    cells[4].textContent = displacement(z.h[i], mode.h[i]);
  }
}

// Display the two spherical faces, the two meridians and the two latitude cuts.
// Every vertex carries a material face and the projected unit vectors er and
// e_lambda. Fit the camera to the mean wedge once, independent of phase.

function buildMesh(W, H, az, el, margin) {
  const ca = Math.cos(az * deg), sa = Math.sin(az * deg), ce = Math.cos(el * deg), se = Math.sin(el * deg);
  const pts = [], tri = [], outlines = [], outer = grid.x[ri];
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  function panel(n, m, fun, id) {
    const o = pts.length;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        let [ix, lon, lat] = fun(i, j), u = lon * deg, v = lat * deg, cv = Math.cos(v), sv = Math.sin(v);
        const rad = meanRadius(ix) / outer, U = Math.cos(u) * ca + Math.sin(u) * sa, T = Math.cos(u) * sa - Math.sin(u) * ca;
        const rx = cv * U, ry = sv * ce - cv * T * se, rz = cv * T * ce + sv * se;
        const hx = -sv * U, hy = cv * ce + sv * T * se, hz = -sv * T * ce + cv * se;
        const x = rad * rx, y = rad * ry;
        xmin = Math.min(xmin, x);
        xmax = Math.max(xmax, x);
        ymin = Math.min(ymin, y);
        ymax = Math.max(ymax, y);
        pts.push({ ix, lon, lat, sv, cv, rx, ry, rz, hx, hy, hz, x0: x, y0: y, z0: rad * rz, x: 0, y: 0, z: 0, r: 0, h: 0 });
        const k = pts.length - 1;
        if (i && j)
          tri.push(k - n - 2, k - n - 1, k, id, k - n - 2, k - 1, k, id);
      }
    // Trace each full edge in sequence so the dash pattern continues
    // across the mesh, even where the projected segments are very short.
    const stride = n + 1;
    if (id < 4) {
      outlines.push([o, 1, n], [o + m * stride, 1, n]);
      if (id < 2)
        outlines.push([o, stride, m], [o + n, stride, m]);
    }
  }
  const M = 36, N = latitudeSteps, D = layers.length - 1;
  for (let k = 0; k < 2; k++) {
    panel(M, N, (i, j) => [k ? ri : li, 60 * i / M, latitude * (2 * j / N - 1)], k);
    panel(D, N, (i, j) => [layers[i], 60 * k, latitude * (2 * j / N - 1)], 2 + k);
    panel(M, D, (i, j) => [layers[j], 60 * i / M, latitude * (2 * k - 1)], 4 + k);
  }
  const S = Math.min((W - 6) / (xmax - xmin + 2 * margin), (H - 6) / (ymax - ymin + 2 * margin));
  for (let p of pts) {
    p.x0 = (p.x0 - (xmax + xmin) / 2) * S + W / 2;
    p.y0 = H / 2 - (p.y0 - (ymax + ymin) / 2) * S;
  }
  const outline = new Path2D();
  for (const [start, stride, count] of outlines) {
    outline.moveTo(pts[start].x0, pts[start].y0);
    for (let i = 1; i <= count; i++) {
      const p = pts[start + i * stride];
      outline.lineTo(p.x0, p.y0);
    }
  }
  return { pts, tri: new Int32Array(tri), outline, S, W, H, az, el, margin,
    face: new Int8Array(W * H), depth: new Float32Array(W * H), mapR: new Float32Array(W * H), mapH: new Float32Array(W * H),
    line: new Uint8Array(W * H), image: new ImageData(W, H) };
}

function raster(z, g) {
  const { pts, tri, S, W, H, face, depth, mapR, mapH, line } = g, kind = $('motion').value;
  const gridWidth = 32 / (S * Math.max(1, g.margin));
  const outer = grid.x[ri] * 1.e3, dipoleGain = kind === 'pulse' ? 0 : gain, pulse = kind !== 'dip';
  for (let p of pts) {
    const i = p.ix, rr = z.r[i] * p.sv, hh = z.h[i] * p.cv;
    const dr = ((pulse ? z.p[i] : 0) + dipoleGain * rr) / outer, dh = dipoleGain * hh / outer;
    p.x = p.x0 + S * (p.rx * dr + p.hx * dh);
    p.y = p.y0 - S * (p.ry * dr + p.hy * dh);
    p.z = p.z0 + p.rz * dr + p.hz * dh;
    p.r = rr / limits.r;
    p.h = hh / limits.h;
  }
  depth.fill(-Infinity);
  face.fill(-1);
  line.fill(0);
  for (let t = 0; t < tri.length; t += 4) {
    const A = pts[tri[t]], B = pts[tri[t + 1]], C = pts[tri[t + 2]], id = tri[t + 3];
    const dx = B.x - A.x, dy = B.y - A.y, ex = C.x - A.x, ey = C.y - A.y, det = dx * ey - dy * ex;
    if (Math.abs(det) < 1.e-8)
      continue;
    const x0 = Math.max(0, Math.ceil(Math.min(A.x, B.x, C.x))), x1 = Math.min(W - 1, Math.floor(Math.max(A.x, B.x, C.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(A.y, B.y, C.y))), y1 = Math.min(H - 1, Math.floor(Math.max(A.y, B.y, C.y)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((x - A.x) * ey - (y - A.y) * ex) / det, v = ((y - A.y) * dx - (x - A.x) * dy) / det, w = 1 - u - v;
        if (u < -1e-7 || v < -1e-7 || w < -1e-7)
          continue;
        const dist = w * A.z + u * B.z + v * C.z, ix = y * W + x;
        if (dist <= depth[ix])
          continue;
        depth[ix] = dist;
        face[ix] = id;
        mapR[ix] = w * A.r + u * B.r + v * C.r;
        mapH[ix] = w * A.h + u * B.h + v * C.h;
        if (id < 2) {
          const lon = w * A.lon + u * B.lon + v * C.lon, lat = w * A.lat + u * B.lat + v * C.lat;
          line[ix] = (Math.abs(lon - Math.round(lon / 15) * 15) < gridWidth || Math.abs(lat - Math.round(lat / 15) * 15) < gridWidth) ? 1 : 0;
        }
        else
          line[ix] = 0;
      }
  }
  for (let i = 0; i < face.length; i++)
    if (face[i] >= 0 && (face[i] !== face[i - 1] || face[i] !== face[i + 1] || face[i] !== face[i - W] || face[i] !== face[i + W]))
      line[i] = 2;
}

// Solid face boundaries use the depth-tested mesh. The optional dashed
// outline is drawn separately behind the shell at its reference position.
const edgeStyles = {
  original: [26, 47, 69, .4],
  white: [255, 255, 255, 1],
  black: [0, 0, 0, 1]
};

function paint(key, g, sc) {
  if ($('p' + key).hidden)
    return;
  const cv = $(key), ctx = cv.getContext('2d'), { W, H, face, image, line } = g;
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const values = key === 'r' ? g.mapR : g.mapH, data = image.data;
  const contrast = document.documentElement.hasAttribute('data-dark') ? 'white' : 'black';
  const [red, green, blue, opacity] = edgeStyles[$('edges').value] ?? edgeStyles[contrast];
  for (let i = 0; i < face.length; i++) {
    const j = i * 4;
    if (face[i] < 0) {
      data[j + 3] = 0;
      continue;
    }
    const col = colors[clamp(Math.round(127.5 + 127.5 * values[i]), 0, 255)];
    const gridLine = line[i] === 1 ? .17 : 0, edge = line[i] === 2 ? opacity : 0, c = 1 - gridLine - edge;
    data[j] = c * col[0] + gridLine * 255 + edge * red;
    data[j + 1] = c * col[1] + gridLine * 255 + edge * green;
    data[j + 2] = c * col[2] + gridLine * 255 + edge * blue;
    data[j + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  // Keep the guide behind the shell, then cover all remaining transparent
  // pixels. Mobile canvas layers may be composited separately from the page.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  if ($('ghost').checked) {
    ctx.setLineDash([3.8 * sc, 3 * sc]);
    ctx.lineWidth = sc * 1.15;
    ctx.strokeStyle = ink.guide;
    ctx.stroke(g.outline);
  }
  ctx.fillStyle = ink.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawShell(z) {
  const bb = $($('pr').hidden ? 'h' : 'r').getBoundingClientRect();
  const sc = (playing || turning) ? 1.12 : Math.min(2.3, Math.max(1.8, devicePixelRatio));
  const W = Math.round(bb.width * sc), H = Math.round(bb.height * sc), az = +$('az').value, el = +$('el').value;
  if (W < 2 || H < 2)
    return;
  // The largest vector displacement bounds its projection on either axis.
  // Use the same framing for both maps and all phases, even at high gains.
  const margin = Math.max(.23, (pulseFraction + gain * dipoleFraction) * 1.01);
  if (!mesh || W !== mesh.W || H !== mesh.H || az !== mesh.az || el !== mesh.el || margin !== mesh.margin)
    mesh = buildMesh(W, H, az, el, margin);
  $('azval').textContent = az + '°';
  $('elval').textContent = el + '°';
  raster(z, mesh);
  paint('r', mesh, sc);
  paint('h', mesh, sc);
}
// Displacement profiles and interval selection.

function axes(id, i0, i1) {
  const cv = $(id), w = cv.clientWidth, h = cv.clientHeight, sc = Math.max(2, devicePixelRatio);
  if (cv.width !== Math.round(w * sc) || cv.height !== Math.round(h * sc)) {
    cv.width = Math.round(w * sc);
    cv.height = Math.round(h * sc);
  }
  const c = cv.getContext('2d'), L = w < 400 ? 46 : 50, R = w - 12, left = grid.m[i0], right = grid.m[i1], range = right - left;
  c.resetTransform();
  c.fillStyle = ink.paper;
  c.fillRect(0, 0, cv.width, cv.height);
  c.setTransform(sc, 0, 0, sc, 0, 0);
  const X = m => L + (m - left) / range * (R - L), mass = x => left + range * clamp((x - L) / (R - L), 0, 1);
  function line(x, y, x1, y1, color, width = .8) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x1, y1);
    c.stroke();
  }
  function label(s, x, y, align = 'left', color = ink.muted, bold = false) {
    c.font = (bold ? '600 ' : '') + '11px system-ui';
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  function band(y, b, one = false) {
    c.fillStyle = ink.soft;
    c.fillRect(L, y, R - L, b - y);
    for (let [u, v, col] of [[0, grid.cc, ink.core], [grid.l, grid.u, ink.hydrogen]]) {
      const x = clamp(X(u), L, R), end = clamp(X(v), L, R);
      c.fillStyle = col;
      c.fillRect(x, y, end - x, b - y);
    }
    const x = X(grid.m[li]), w = X(grid.m[ri]) - x;
    c.fillStyle = ink.brush;
    c.fillRect(Math.min(x, R - 2), y, Math.max(2, w), b - y);
    for (let i of [li, ri])
      line(X(grid.m[i]), y, X(grid.m[i]), b, ink.select, one ? 1.65 : 1);
  }
  function ticks() {
    const dec = id === 'whole' ? 2 : prec(range), n = Math.max(1, Math.min(6, Math.floor((R - L) / (dec * 7 + 34))));
    for (let j = 0; j <= n; j++) {
      let m = left + range * j / n, x = X(m);
      label(m.toFixed(dec), x, h - 5, j === 0 ? 'left' : j === n ? 'right' : 'center');
    }
  }
  function curve(list, Y, key, y, b, marks) {
    c.save();
    c.beginPath();
    c.rect(L - 2, y - 2, R - L + 4, b - y + 4);
    c.clip();
    c.strokeStyle = ink[key];
    c.lineWidth = i1 - i0 > 2500 ? .96 : 1.65;
    c.beginPath();
    for (let i = i0; i <= i1; i++)
      c.lineTo(X(grid.m[i]), Y(list[i]));
    c.stroke();
    c.restore();
    if (marks)
      for (let i of [li, ri]) {
        c.beginPath();
        c.arc(X(grid.m[i]), Y(list[i]), 3.35, 0, pi * 2);
        c.fillStyle = ink[key];
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = ink.paper;
        c.stroke();
      }
  }
  return { X, mass, L, R, w, h, c, line, label, band, ticks, curve };
}

function drawWhole() {
  const ax = wholeAxis = axes('whole', 0, grid.m.length - 1), { L, R, h, band, line, label, ticks, curve } = ax;
  const top = 10, bot = h - 23, low = -2, high = 5, Y = x => bot - (bot - top) * (clamp(Math.log10(x), low, high) - low) / (high - low);
  band(top, bot, true);
  for (let j of [-2, 0, 2, 4]) {
    const y = Y(10 ** j);
    label(['0.01', '1', '100', '10,000'][(j + 2) / 2], L - 7, y + 4, 'right');
    line(L, y, R, y, ink.line);
  }
  for (let k of ['r', 'h'])
    curve(mode[k], Y, k, top, bot, false);
  const x = ax.X(place);
  ax.c.fillStyle = ink.select;
  ax.c.beginPath();
  ax.c.moveTo(x - 5, top - 6);
  ax.c.lineTo(x + 5, top - 6);
  ax.c.lineTo(x, top + 3);
  ax.c.fill();
  if (ax.X(grid.m[ri]) - ax.X(grid.m[li]) < 4)
    line(x, top, x, bot, ink.select, 1.8);
  ticks();
}

// The cutaway uses latitude. Here the angle is measured from its positive
// pole, so the radial and northward factors are cos(theta) and sin(theta).
function profileFactors(angle, peak) {
  if (angle === null) return { r: 1, h: 1 };
  const r = angle === 90 ? 0 : Math.cos(angle * deg);
  const h = angle === 0 || angle === 180 ? 0 : Math.sin(angle * deg);
  return { r: peak ? Math.abs(r) : r, h };
}

function drawLocal() {
  const ax = detailAxis = axes('local', first, last), { L, R, h, w, line, label, band, ticks, curve, X } = ax;
  const peak = $('view').value === 'peak', data = peak ? mode : frame;
  const angle = $('sharedAngle').checked ? $('polarAngle').valueAsNumber : null;
  const factors = profileFactors(angle, peak);
  // Keep the original limits and units so the change with angle is visible.
  for (let k of ['r', 'h']) {
    const top = 26 + (k === 'r' ? 0 : (h - 19) / 2), bottom = top + (h - 19) / 2 - 32;
    let mx = 0, mn = Infinity;
    for (let i = first; i <= last; i++) {
      mx = Math.max(mx, mode[k][i]);
      mn = Math.min(mn, mode[k][i]);
    }
    const wide = mx > 80 * Math.max(.03, mn) && mx > 10, unit = mx > 1500 ? 1000 : mx < .1 ? .01 : 1;
    const transform = x => wide ? Math.asinh(x) : x, A = transform(mx * 1.08);
    const Y = x => bottom - (bottom - top) * (peak ? transform(x) / A : .5 + .5 * transform(x) / A);
    const where = angle === null ? (k === 'r' ? 'the pole' : 'the equator') : angle + '°';
    const name = (k === 'r' ? 'Radial at ' : 'Horizontal at ') + where + ' (' + (unit === 1 ? 'm' : unit === 1000 ? 'km' : 'cm') + ')';
    label(name, L, top - 9, 'left', ink[k], true);
    if (wide)
      label('asinh', R, top - 9, 'right');
    band(top, bottom);
    const m = wide ? 10 ** Math.floor(Math.log10(mx)) : Number(mx.toPrecision(2));
    const values = peak ? [0, wide ? Math.sinh(.5 * Math.asinh(m)) : m / 2, m] : [-m, 0, m];
    for (let v of values) {
      label(String(+(v / unit).toPrecision(2)), L - 6, Y(v) + 4, 'right');
      line(L, Y(v), R, Y(v), v === 0 ? ink.axis : ink.line);
    }
    const px = X(grid.m[probe]);
    line(px, top, px, bottom, ink.guide, .85);
    curve(data[k], value => Y(value * factors[k]), k, top, bottom, true);
  }
  ticks();
  $('sampleMass').textContent = grid.m[probe].toFixed(prec(grid.m[last] - grid.m[first]) + 1) + ' M☉';
  $('sampleType').textContent = peak ? 'Peak magnitudes' : 'At this phase';
  $('sampleR').textContent = displacement(data.r[probe] * factors.r, mode.r[probe], !peak);
  $('sampleH').textContent = displacement(data.h[probe] * factors.h, mode.h[probe], !peak);
}

function update() {
  frame = signed();
  faces(frame);
  drawShell(frame);
  drawLocal();
}

function registerBrush(id) {
  const cv = $(id), plot = () => id === 'whole' ? wholeAxis : detailAxis;
  const x = e => e.clientX - cv.getBoundingClientRect().left;
  cv.onpointerdown = e => {
    if (brush || e.button !== 0)
      return;
    cv.setPointerCapture(e.pointerId);
    brush = { cv, x: x(e), ax: plot(), pointer: e.pointerId };
  };
  cv.onpointermove = e => {
    if (!brush) {
      if (id === 'local') {
        probe = clamp(nearest(plot().mass(x(e)), grid.m), first, last);
        drawLocal();
      }
      else {
        drawWhole();
        const { L, R, h, c, line, mass, label } = plot(), p = clamp(x(e), L, R), b = clamp(p - 45, L, R - 90);
        line(p, 9, p, h - 23, ink.muted);
        c.fillStyle = '#14384b';
        c.fillRect(b, 10, 90, 19);
        label(mass(p).toFixed(5) + ' M☉', b + 45, 23, 'center', 'white', true);
      }
      return;
    }
    if (brush.cv !== cv || brush.pointer !== e.pointerId)
      return;
    if (id === 'whole')
      drawWhole();
    else
      drawLocal();
    const { c, L, R, h } = brush.ax, x1 = clamp(brush.x, L, R), x2 = clamp(x(e), L, R);
    c.fillStyle = ink.brush;
    c.fillRect(x1, 7, x2 - x1, h - 28);
    const left = clamp((x1 + x2) / 2 - 83, L, R - 166), dec = clamp(prec(Math.abs(brush.ax.mass(x2) - brush.ax.mass(x1))), 4, 8);
    c.fillStyle = '#14384b';
    c.fillRect(left, 7, 166, 20);
    brush.ax.label(brush.ax.mass(Math.min(x1, x2)).toFixed(dec) + ' – ' + brush.ax.mass(Math.max(x1, x2)).toFixed(dec) + ' M☉', left + 83, 21, 'center', 'white', true);
    c.strokeStyle = ink.select;
    c.lineWidth = 1.3;
    c.strokeRect(x1, 7, x2 - x1, h - 28);
  };
  cv.onpointerup = e => {
    if (!brush || brush.cv !== cv || brush.pointer !== e.pointerId)
      return;
    const { ax, x: x0 } = brush, x1 = x(e), left = ax.mass(Math.min(x0, x1)), right = ax.mass(Math.max(x0, x1));
    brush = null;
    if (Math.abs(x1 - x0) < 4) {
      const w = id === 'whole' ? ($('region').value === 'custom' ? Math.min(span, grid.m.at(-1) * .08) : grid.m.at(-1) * .013) : Math.min(span, (grid.m[last] - grid.m[first]) * .5);
      centered(ax.mass(x1), w, true);
    }
    else
      select(nearest(left, grid.m), nearest(right, grid.m), true);
  };
  cv.onpointerleave = () => { if (!brush && id === 'whole')
    drawWhole(); };
  cv.onlostpointercapture = () => {
    if (brush?.cv === cv) {
      brush = null;
      drawWhole();
      drawLocal();
    }
  };
}

function rotate(cv) {
  let anchor;
  cv.onpointerdown = e => {
    cv.setPointerCapture(e.pointerId);
    anchor = [e.clientX, e.clientY, +$('az').value, +$('el').value];
    turning = true;
  };
  cv.onpointermove = e => {
    if (!anchor)
      return;
    $('az').value = anchor[2] - .53 * (e.clientX - anchor[0]);
    $('el').value = anchor[3] + .53 * (e.clientY - anchor[1]);
    drawShell(frame);
  };
  cv.onlostpointercapture = () => {
    turning = false;
    anchor = null;
    drawShell(frame);
  };
}
for (const k of ['whole', 'local'])
  registerBrush(k);
for (const k of ['r', 'h'])
  rotate($(k));
for (let k of ['both', 'onlyr', 'onlyh'])
  $(k).onclick = () => setView(k);
function showProfileAngle() {
  $('angleControls').hidden = !$('sharedAngle').checked;
  const angle = $('polarAngle').value + '°';
  $('angleValue').textContent = angle;
  $('polarAngle').setAttribute('aria-valuetext', angle + ' from the positive pole');
}
$('sharedAngle').onchange = () => {
  showProfileAngle();
  drawLocal();
  // On wide screens the adjacent cutaway can resize with the plot panel.
  drawShell(frame);
};
$('polarAngle').oninput = () => {
  showProfileAngle();
  drawLocal();
};
$('view').onchange = drawLocal;
$('mode').onchange = choose;
$('region').onchange = () => region($('region').value);
$('restore').onclick = () => {
  const resume = playing;
  reset();
  if (resume) play();
};
$('pos').oninput = () => {
  const range = grid.m[hi] - grid.m[lo];
  centered(grid.m[lo] + range * +$('pos').value, Math.min(span, range * .94));
};
let widthAnchor;
$('width').onpointerdown = () => { widthAnchor = [place, minWidth]; };
$('width').oninput = () => {
  const [m, mw] = widthAnchor || [place, minWidth];
  centered(m, mw * ((grid.m[hi] - grid.m[lo]) / mw) ** +$('width').value);
};
$('width').onchange = $('width').onlostpointercapture = () => { widthAnchor = null; };
$('amp').oninput = () => {
  auto = false;
  requestedGain = gainLimit ** +$('amp').value;
  gain = requestedGain;
  labelGain();
  drawShell(frame);
};
$('physical').onclick = () => {
  auto = false;
  requestedGain = 1;
  scaleMotion();
  drawShell(frame);
};
$('auto').onclick = () => {
  auto = true;
  scaleMotion();
  drawShell(frame);
};
$('motion').onchange = () => {
  scaleMotion();
  drawShell(frame);
};
$('thickness').oninput = () => {
  requestedThickness = $('thickness').valueAsNumber;
  scaleThickness();
  drawShell(frame);
};
$('stretch').onchange = () => {
  scaleThickness();
  drawShell(frame);
};
$('edges').onchange = () => drawShell(frame);
for (let k of ['ghost', 'az', 'el'])
  $(k).oninput = () => drawShell(frame);
// The signed Floquet phase drift is in beat cycles per radial pulse.
const secondsPerCycle = 9;
function showTiming() {
  const seconds = secondsPerCycle / +$('speed').value;
  const label = Number(seconds.toFixed(2)) + ' s';
  const scale = $('timescale').value;
  $('timing').textContent = scale === 'beat' ? 'Pulse fixed · 1 Blazhko cycle in ' + label :
    scale === 'pulse' ? 'Blazhko phase fixed · 1 pulse in ' + label :
    '1 pulse in ' + label + ' · ' + Number((1 / Math.abs(mode.dp)).toFixed(1)) + ' pulses per beat';
  past = performance.now();
}
$('speed').onchange = $('timescale').onchange = showTiming;
for (const key of ['pulse', 'beat']) {
  $(key).oninput = () => {
    const scale = $('timescale').value;
    if (scale === 'linked' || scale === key) stop();
    update();
  };
}

function advance(elapsed) {
  const step = elapsed * +$('speed').value / (1000 * secondsPerCycle);
  const scale = $('timescale').value;
  if (scale !== 'beat')
    $('pulse').value = (+$('pulse').value + step) % 1;
  if (scale !== 'pulse') {
    const drift = scale === 'beat' ? Math.sign(mode.dp) : mode.dp;
    $('beat').value = (+$('beat').value + step * drift + 1) % 1;
  }
}

function tick(now) {
  if (!playing)
    return;
  if (now - past >= 28 && !brush) {
    advance(Math.max(0, now - past));
    past = now;
    update();
  }
  else if (brush)
    past = now;
  frameId = requestAnimationFrame(tick);
}
function play() {
  playing = true;
  $('play').textContent = 'Ⅱ Pause';
  past = performance.now();
  frameId = requestAnimationFrame(tick);
}
$('play').onclick = () => {
  if (!playing) return play();
  stop();
  update();
};
window.addEventListener('resize', () => {
  if (!$('panels').hidden) {
    drawWhole();
    update();
  }
});
$('retry').onclick = choose;
if (['light', 'dark'].includes(params.get('theme')))
  $('theme').value = params.get('theme');
if (Array.from($('mode').options).some(o => Number(o.value) === startingOrder))
  $('mode').value = String(startingOrder);
$('theme').onchange = setTheme;
systemDark.addEventListener('change', setTheme);
window.addEventListener('pageshow', event => { if (event.persisted) setTheme(); });
window.addEventListener('hashchange', openGuide);
document.querySelector('a[href="#guide"]').addEventListener('click', () => { $('guide').open = true; });
document.addEventListener('visibilitychange', () => { past = performance.now(); });
viewSession.remember(['mode', 'az', 'el', 'edges', 'ghost', 'stretch', 'motion', 'view', 'sharedAngle', 'polarAngle', 'pulse', 'beat', 'timescale', 'speed'], () => {
  if ($('panels').hidden) return null;
  return {
    order: +$('mode').value, region: $('region').value, li, ri, probe, gain, auto, playing,
    requestedGain, thickness: requestedThickness,
    map: document.querySelector('.mapSwitch .active').id, guide: $('guide').open
  };
});
openGuide();
showProfileAngle();
setTheme();
choose();
