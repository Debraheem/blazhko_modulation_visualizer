'use strict';

(() => {
  const star = document.getElementById('spectrumStar');
  const mode = document.getElementById('mode');
  const component = document.getElementById('spectrumComponent');
  const harmonic = document.getElementById('spectrumHarmonic');
  const plots = ['fit', 'model'];
  const format = p => p < .01 ? p.toPrecision(2) : p.toFixed(2);
  const svgNS = 'http://www.w3.org/2000/svg';

  function draw(source, data, order, step, height, limit) {
    const fit = source === 'fit';
    const line = data[source];
    const name = fit ? data.name + ' · ' + data.band :
      'Model ' + data.number + ' · (0, ' + data.ng + ')';
    const svg = document.getElementById(source + 'Spectrum');
    const width = svg.parentElement.clientWidth;
    if (!width) return;
    const power = line.power[order-1];
    const title = document.getElementById(source + 'Title');
    title.textContent = name;
    const sub = document.createElement('sub');
    sub.textContent = 'B';
    document.getElementById(source + 'Periods').replaceChildren(
      'P₀ = ' + line.period.toFixed(4) + ' d,  P', sub, ' = ' + line.beat.toFixed(2) + ' d');
    const h = Math.min(330, Math.max(240, width*.52));
    const left = width < 390 ? 64 : 73, right = width - 12;
    const bottom = h - 57, top = 11, mid = (left + right)/2;
    const x = f => mid + (right-left)*f/(2*limit);
    const y = p => bottom - (bottom-top)*p/height;
    svg.replaceChildren();
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + h);
    svg.setAttribute('aria-label', name + ', harmonic ' + order + ', lower peak ' +
      format(power[0]) + ', upper peak ' + format(power[1]) + ' mmag squared.');
    function add(tag, attrs, content) {
      const el = document.createElementNS(svgNS, tag);
      for (const [attr,val] of Object.entries(attrs)) el.setAttribute(attr,val);
      if (content !== undefined) el.textContent = content;
      svg.append(el);
    }
    function label(px,py,txt,extra={}) {
      add('text',{x:px,y:py,'text-anchor':'middle',...extra},txt);
    }
    add('line',{x1:mid,y1:top,x2:mid,y2:bottom,class:'origin'});
    add('rect',{x:left,y:top,width:right-left,height:bottom-top,class:'axis'});
    for (let i=0; i*step<=height+step*1e-6; i++) {
      const value = i*step, py = y(value);
      label(left-7,py+5,Number(value.toPrecision(3)),{'text-anchor':'end'});
      if (i>0) add('path',{d:'M'+left+' '+py+'h6 M'+right+' '+py+'h-6',class:'axis'});
    }
    for (let i=-2; i<=2; i++) {
      const f = i*limit/2.5, px = x(f);
      add('path',{d:'M'+px+' '+bottom+'v-6 M'+px+' '+top+'v6',class:'axis'});
      if (width>(limit<.025?415:370) || i%2===0) label(px,bottom+21,i===0 ? '0' : f.toFixed(limit<.025?3:2).replace('-','−'));
    }
    label(16,(top+bottom)/2,'Power (mmag²)',{transform:'rotate(-90 16 '+(top+bottom)/2+')'});
    const center = (order===1?'':order)+'f₀';
    label(mid,h-6,'Frequency relative to '+center+' (d⁻¹)');
    power.forEach((value,i) => {
      const sign = i ? 1 : -1, px = x(sign/line.beat), py = y(value);
      add('line',{x1:px,x2:px,y1:bottom,y2:py,class:'peak'});
      if (fit) add('circle',{cx:px,cy:py,r:5,fill:'var(--paper)',class:'peak'});
      else add('path',{d:'M'+px+' '+(py-6)+'l6 10h-12Z',fill:'currentColor'});
      // Keep closely spaced long-period peaks and their numbers separate.
      const gap = Math.max(6,format(value).length*4.5);
      const tx = Math.min(right-gap,Math.max(left+gap,mid+sign*Math.max(gap+4,Math.abs(px-mid))));
      label(tx,py-12,format(value),{class:'powerLabel'});
    });
  }

  function render() {
    const key = mode ? mode.value + (mode.value === 'double' ? component.value : '') : star.value;
    const data = lineSpectra[key];
    const count = data.fit.power.length;
    for (const opt of harmonic.options) opt.disabled = +opt.value > count;
    if (+harmonic.value > count) harmonic.value = '1';
    const order = +harmonic.value;
    const max = Math.max(...plots.flatMap(source => data[source].power[order-1]));
    const unit = 10**Math.floor(Math.log10(max/3));
    const step = unit * [1,2,2.5,5,10].find(t => t*unit >= max/3);
    // Use the same scale for both panels, including small offsets in long beats.
    const span = 1.23/Math.min(data.fit.beat, data.model.beat);
    const limit = [.00625,.015,.025,.05,.1].find(v => v>=span) ?? span;
    for (const source of plots) draw(source,data,order,step,1.26*max,limit);
    function stronger(line) {
      const [low,high] = line.power[order-1];
      return high>low ? 'higher' : 'lower';
    }
    const fit = stronger(data.fit), model = stronger(data.model);
    document.getElementById('sideResult').textContent = fit === model ?
      'The peak at the ' + fit + ' frequency is stronger in both ' + data.name + ' and the model.' :
      'The stronger peak lies at the ' + fit + ' frequency in ' + data.name + ' and at the ' + model + ' frequency in the model.';
  }

  function followViewer() {
    star.value = selectedStar;
    render();
  }
  if (mode) {
    function followMode() {
      component.closest('label').hidden = mode.value !== 'double';
      render();
    }
    component.addEventListener('change',render);
    mode.addEventListener('change',followMode);
    followMode();
  } else {
    for (const key of starKeys) document.getElementById(key).addEventListener('click',followViewer);
    star.addEventListener('change',() => {
      if (starKeys.includes(star.value)) document.getElementById(star.value).click();
      else render();
    });
    if (viewSession.saved?.controls.spectrumStar) render();
    else followViewer();
  }
  harmonic.addEventListener('change',render);
  new ResizeObserver(render).observe(document.querySelector('.spectrumPlots'));
})();
