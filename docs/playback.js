'use strict';

// Each page keeps its own snapshot within this browser tab. A direct link still
// starts from its URL, even when the same model was visited earlier.
const viewSession = (() => {
  // Set the backdrop before the larger model scripts finish loading.
  const requested = new URLSearchParams(location.search).get('theme');
  document.documentElement.toggleAttribute('data-dark', requested === 'dark' ||
    (requested !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches));

  const prefix = 'blazhko.v1.';
  const key = prefix + document.currentScript.dataset.view;
  const destination = prefix + 'destination';
  const control = id => document.getElementById(id);
  let saved = null;
  try {
    const fromTab = sessionStorage.getItem(destination) === location.href;
    sessionStorage.removeItem(destination);
    const navigation = performance.getEntriesByType('navigation')[0]?.type;
    if (fromTab || navigation === 'reload' || navigation === 'back_forward')
      saved = JSON.parse(sessionStorage.getItem(key));
  } catch { /* The viewer also works with storage disabled. */ }

  document.querySelector('.pages').addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    try { sessionStorage.setItem(destination, link.href); } catch {}
  });

  function remember(ids, snapshot) {
    const controls = ids.map(control);
    for (const input of controls) {
      const value = saved?.controls?.[input.id];
      if (value === undefined) continue;
      if (input.type === 'checkbox') input.checked = value;
      else if (!input.options || Array.from(input.options).some(o => o.value === value))
        input.value = value;
    }

    window.addEventListener('pagehide', () => {
      const data = snapshot();
      if (!data) return;
      data.controls = {};
      for (const input of controls)
        data.controls[input.id] = input.type === 'checkbox' ? input.checked : input.value;
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
    });
  }

  const speed = control('speed');
  for (const rate of [0.25, 0.5, 1, 2, 4, 8]) {
    const isDefault = rate === 1;
    speed.add(new Option(rate + '×', rate, isDefault, isDefault));
  }
  return { saved, remember, autoplay: saved?.playing ?? !matchMedia('(prefers-reduced-motion: reduce)').matches };
})();
