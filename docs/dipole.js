'use strict';

// Use the same periodic surface fields and pole-on light curves as the surface viewer.
// Phase zero is maximum light in each band. Include the shared endpoint only once.
function coefficients(model) {
  const rows = model.fields.slice(0, -1).map(row => {
    const phase = row[0] - model.phase0;
    return [phase < -.2 ? phase + 1 : phase >= .8 ? phase - 1 : phase, row];
  }).sort((a, b) => a[0] - b[0]);
  const surface = (k, scale) => [k, k + 1].map(j => rows.map(([, r]) => r[j] * scale));
  const temperature = surface(3, 100);
  const amplitude = rows.map((_, i) => Math.hypot(temperature[0][i], temperature[1][i]));
  const j = amplitude.indexOf(Math.max(...amplitude));
  const b = (1 - Math.atan2(temperature[1][j], temperature[0][j]) / (2 * Math.PI)) % 1;
  // Measure the positive temperature peak at its own modulation phase.
  // Interpolate between the adjacent saved samples at each half-height crossing.
  const angle = 2 * Math.PI * b;
  const peak = temperature[0].map((v, i) => v * Math.cos(angle) - temperature[1][i] * Math.sin(angle));
  function crossing(step) {
    const half = peak[j] / 2;
    let i = j;
    while (peak[i] > half) i += step;
    const k = i - step;
    if (!rows[i]) return NaN;
    return rows[k][0] + (rows[i][0] - rows[k][0]) * (half - peak[k]) / (peak[i] - peak[k]);
  }
  return {
    width: (crossing(1) - crossing(-1)) * 1440 * model.period,
    x: rows.map(r => r[0]), peak: rows[j][0], b,
    minutes: 1440 * model.period, radius: model.meanRadius,
    series: [temperature, surface(5, 100 / model.meanRadius), surface(7, 695700),
      [1, 2].map(k => model.light.map(row => -1000 * row[k]))]
  };
}
const data = Object.fromEntries(starKeys.map(k => [k, coefficients(series[k])]));
const $ = s => document.getElementById(s), plots = [...document.querySelectorAll('canvas')];
const sg = (y, d) => Math.abs(y) < 0.5 * Math.pow(10, -d) ? (0).toFixed(d) : (y < 0 ? '−' : '+') + Math.abs(y).toFixed(d);
let D, b, x, lo, hi, zoom, ranges, playing = false, last, fields = [];

// The light curve is uniform in phase. The mechanical and temperature fields
// use a nonuniform grid, including the interval that crosses the phase boundary.
function value(f, x) {
  let n = f.a.length, u, v, r;
  if (f.light) {
    let j = (x - Math.floor(x)) * n;
    u = Math.floor(j) % n;
    v = (u + 1) % n;
    r = j - Math.floor(j);
  }
  else {
    let a = -1, z = n;
    while (z - a > 1) {
      let j = (a + z) >> 1;
      if (D.x[j] <= x)
        a = j;
      else
        z = j;
    }
    u = (a + n) % n;
    v = z % n;
    let x0 = D.x[u] - (a < 0 ? 1 : 0), x1 = D.x[v] + (z === n ? 1 : 0);
    r = (x - x0) / (x1 - x0);
  }
  return [f.a[u] * (1 - r) + f.a[v] * r, f.c[u] * (1 - r) + f.c[v] * r];
}

function projection(angle) { return angle === 90 ? 0 : Math.cos(Math.PI * angle / 180); }

function setup() {
  zoom = $('view').value === 'zoom';
  lo = zoom ? -80 / D.minutes : -.2;
  hi = zoom ? 40 / D.minutes : .8;
  if (x < lo || x > hi)
    x = D.peak;
  $('x').min = Math.ceil(lo * 1e5) / 1e5;
  $('x').max = Math.floor(hi * 1e5) / 1e5;
  $('xlabel').textContent = (zoom ? 'Minutes' : 'Pulsation phase') + ' from mean maximum light';
  const info = referenceInfo(selectedStar);
  let isZ = D === data.ZCVn, ang = +$('inc').value;
  $('angle').textContent = ang.toFixed(1) + '°';
  const proj = projection(ang);
  // Use fixed axes as the inclination varies, so the visible amplitude scales with cos(i).
  ranges = isZ ? [[13, 5], [zoom ? .83 : 1.33, zoom ? .4 : .5], [zoom ? 2200 : 8700, zoom ? 1000 : 4000], [344, 160]] :
    [[5.15, 2], [zoom ? .33 : .545, zoom ? .15 : .2], [zoom ? 890 : 3450, zoom ? 400 : 1500], [100, 40]];
  $('band').textContent = info.band;
  const minutes = -D.peak * D.minutes;
  $('peakNote').textContent = 'At Blazhko phase ' + D.b.toFixed(4) + ', the temperature change at the positive pole peaks ' + Math.abs(minutes).toFixed(1) + ' minutes ' + (minutes<0?'after':'before') + ' mean maximum light. ' + (info.ogle ? 'The dipole brightening uses ' + series[selectedStar].modelOrder + ' harmonics. ' : 'The peak spans ' + D.width.toFixed(1) + ' minutes at half height. ') + 'Select “−80 to +40 min” to see individual surface samples.';
  fields = D.series.map(([a, c], i) => {
    let f = { a, c, light: i === 3, scale: i === 3 ? proj : 1 };
    let xs = i === 3 ? a.map((_, j) => j / a.length >= .8 ? j / a.length - 1 : j / a.length).sort((a, b) => a - b) : D.x;
    f.points = [lo, ...xs.filter(q => q > lo && q < hi), hi].map(q => { let [v, w] = value(f, q); return [q, v, w, Math.hypot(v, w)]; });
    return f;
  });
  if (info.ogle) {
    ranges = fields.map(f => {
      const peak = Math.max(...f.points.map(p => p[3]));
      const order = 10 ** Math.floor(Math.log10(peak / 2.5));
      const step = [1, 2, 2.5, 5, 10].find(s => s * order >= peak / 2.5) * order;
      return [peak * 1.10, step];
    });
  }
  draw();
}

// At fixed pulsation phase x, the plotted value is the real part of the
// complex dipole coefficient times exp(2π i b). The gray limits are ±its modulus.
function draw() {
  let sty = getComputedStyle(document.documentElement), css = s => sty.getPropertyValue('--' + s).trim();
  let A = Math.cos(2 * Math.PI * b), B = Math.sin(2 * Math.PI * b), vals = [];
  $('b').value = b;
  $('x').value = x;
  $('bv').textContent = b.toFixed(4);
  $('xv').textContent = x.toFixed(5).replace('-', '−');
  $('minutes').textContent = sg(x * D.minutes, 2) + ' min';
  plots.forEach((can, i) => {
    let f = fields[i], c = can.getContext('2d'), dpr = window.devicePixelRatio || 1;
    let w = can.clientWidth, h = can.clientHeight;
    if (can.width !== Math.round(w * dpr) || can.height !== Math.round(h * dpr)) {
      can.width = Math.round(w * dpr);
      can.height = Math.round(h * dpr);
    }
    c.resetTransform();
    c.fillStyle = css('paper');
    c.fillRect(0, 0, can.width, can.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let L = w < 600 ? 48 : 62, R = w - 15, T = 8, H = h - (i === 3 ? 24 : 9), [lim, dy] = ranges[i];
    let X = t => L + (R - L) * (t - lo) / (hi - lo), Y = y => T + (H - T) * (.5 - .5 * y / lim), color = css(i === 1 || i === 2 ? 'rust' : 'blue');
    can.bounds = [L, R];
    let s = f.scale;
    c.beginPath();
    for (let p of f.points)
      c.lineTo(X(p[0]), Y(p[3] * Math.abs(s)));
    for (let j = f.points.length - 1; j >= 0; j--) {
      let p = f.points[j];
      c.lineTo(X(p[0]), Y(-p[3] * Math.abs(s)));
    }
    c.closePath();
    c.fillStyle = css('fill');
    c.fill();
    function line(x0, y0, x1, y1, col, dash = []) { c.beginPath(); c.setLineDash(dash); c.strokeStyle = col; c.lineWidth = 1; c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); }
    line(L, Y(0), R, Y(0), css('line'));
    line(X(0), T, X(0), H, css('muted'), [4, 4]);
    c.font = (w < 600 ? '12' : '14') + 'px "Times New Roman", serif';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillStyle = css('ink');
    let count = Math.floor(lim / dy + 1e-6);
    for (let k = -count; k <= count; k++) {
      let v = k * dy, y = Y(v);
      c.fillText(Number(v.toFixed(3)).toString().replace('-', '−'), L - 6, y);
      line(L, y, L + 5, y, css('ink'));
      line(R, y, R - 5, y, css('ink'));
    }
    c.textAlign = 'center';
    c.textBaseline = 'top';
    let ticks = zoom ? 24 : 50, step = zoom ? 4 : w < 600 ? 10 : 5;
    for (let k = 0; k <= ticks; k++) {
      let pos = L + (R - L) * k / ticks, sz = k % step ? 2.5 : 5;
      line(pos, T, pos, T + sz, css('ink'));
      line(pos, H, pos, H - sz, css('ink'));
      if (i === 3 && k % step === 0)
        c.fillText((zoom ? String(-80 + 5 * k) : (-.2 + k * .02).toFixed(1)).replace('-', '−'), pos, H + 5);
    }
    c.strokeStyle = css('ink');
    c.strokeRect(L, T, R - L, H - T);
    c.strokeStyle = color;
    c.lineWidth = 2.1;
    c.beginPath();
    c.lineJoin = 'round';
    for (let p of f.points)
      c.lineTo(X(p[0]), Y(s * (A * p[1] - B * p[2])));
    c.stroke();
    function dot(xx, yy, r) { c.fillStyle = color; c.beginPath(); c.arc(xx, yy, r, 0, 2 * Math.PI); c.fill(); }
    if (zoom && !f.light)
      for (let p of f.points.slice(1, -1))
        dot(X(p[0]), Y(s * (A * p[1] - B * p[2])), 1.75);
    let [v, z] = value(f, x), y = s * (v * A - z * B);
    vals.push(y);
    line(X(x), T, X(x), H, css('muted'), [2, 3]);
    dot(X(x), Y(y), 4.5);
    c.strokeStyle = css('paper');
    c.lineWidth = 1.2;
    c.stroke();
  });
  $('t').textContent = sg(vals[0], 3) + '%';
  $('radialPercent').textContent = sg(vals[1], 4) + '%';
  $('radialSolar').textContent = sg(vals[1] * D.radius / 100, 5) + ' R☉';
  $('h').textContent = sg(vals[2], 1) + ' km';
  $('l').textContent = sg(vals[3], 2) + ' mmag';
}

function choose(key) {
  D = data[key];
  const info = setReference(key);
  const model = series[key];
  $('periods').textContent = 'P₀ = ' + model.period.toFixed(6) + ' d  ·  Beat = ' + model.beat.toFixed(3) + ' d  ·  ⟨R⟩ = ' + D.radius.toFixed(3) + ' R☉';
  x = D.peak;
  b = D.b;
  setup();
}

function pause() { playing = false; $('play').textContent = 'Play'; cancelAnimationFrame(last); }
let time;

function tick(now) {
  if (!playing) return;
  b = (b + Math.max(0, now - time) * +$('speed').value / 15000) % 1;
  time = now;
  draw();
  last = requestAnimationFrame(tick);
}
function play() {
  time = performance.now();
  playing = true;
  $('play').textContent = 'Pause';
  last = requestAnimationFrame(tick);
}
$('play').onclick = () => playing ? pause() : play();
$('b').oninput = () => { pause(); b = +$('b').value; draw(); };
$('x').oninput = () => { x = +$('x').value; draw(); };
$('peak').onclick = () => { pause(); x = D.peak; b = D.b; draw(); };
for (const key of starKeys)
  $(key).onclick = () => choose(key);
$('inc').oninput = () => {
  const angle = +$('inc').value;
  $('angle').textContent = angle.toFixed(1) + '°';
  fields[3].scale = projection(angle);
  syncLinks();
  draw();
};
$('view').onchange = setup;
for (let p of plots) {
  function track(e) { let [L, R] = p.bounds; x = lo + (hi - lo) * Math.max(0, Math.min(1, (e.clientX - p.getBoundingClientRect().left - L) / (R - L))); draw(); }
  p.onpointerdown = e => { p.setPointerCapture(e.pointerId); track(e); };
  p.onpointermove = e => { if (p.hasPointerCapture(e.pointerId))
    track(e); };
}
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && !/^(INPUT|SELECT|BUTTON|A)$/.test(e.target.tagName)) {
    e.preventDefault();
    $('play').click();
  }
});
document.addEventListener('visibilitychange', () => { time = performance.now(); });
const dark = matchMedia('(prefers-color-scheme: dark)');

function setTheme() {
  syncLinks();
  const mode = $('theme').value;
  document.documentElement.toggleAttribute('data-dark', mode === 'dark' || (mode === 'auto' && dark.matches));
  if (D)
    draw();
}
window.addEventListener('resize', draw);
dark.addEventListener('change', setTheme);
window.addEventListener('pageshow', event => { if (event.persisted) setTheme(); });
$('theme').onchange = setTheme;
$('reset').onclick = () => {
  $('speed').value = '1';
  $('view').value = 'wide';
  $('inc').value = 60;
  choose(selectedStar);
};
initSettings();
viewSession.remember(['view', 'inc', 'speed'], () => ({star: selectedStar, b, x, playing}));
setTheme();
choose(initialStar);
if (viewSession.saved) {
  ({x, b} = viewSession.saved);
  setup();
}
if (viewSession.autoplay) play();
