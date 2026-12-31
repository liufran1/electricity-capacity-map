// A small runtime for app.js: loads the data, computes derived values, and redraws when the country or width changes.
window.dash = (() => {
  const files = {us_capacity_2025: 'data/capacity.json'};
  const loaded = {}, calcs = {}, draws = [], listeners = [];
  let params = {country: decodeURIComponent(location.hash.slice(1)) || 'USA'}, queued = false;

  const data = (id) => {
    const c = calcs[id];
    if (!c) return loaded[id] || {status: 'loading', data: []};
    const inputs = c.inputs.map(data), waiting = inputs.find((d) => d.status !== 'ok');
    return waiting ? {status: waiting.status, data: null} : {status: 'ok', data: c.fn(...inputs.map((d) => d.data))};
  };
  const run = () => {
    queued = false;
    listeners.forEach((fn) => fn());
    draws.forEach(([name, fn]) => document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => fn(el)));
  };
  const schedule = () => { if (!queued) { queued = true; queueMicrotask(run); } };

  for (const [id, url] of Object.entries(files)) {
    fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((j) => {
        loaded[id] = {status: 'ok', data: j.rows};
        if (!j.rows.some((r) => r.iso3 === params.country)) params = {country: 'USA'};
      })
      .catch(() => { loaded[id] = {status: 'error', data: []}; })
      .finally(schedule);
  }
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; schedule(); } });
  return {
    data,
    calc: (id, c) => { calcs[id] = c; },
    draw: (name, fn) => { draws.push([name, fn]); schedule(); },
    onData: (fn) => { listeners.push(fn); schedule(); },
    params: () => params,
    setParams: (p) => { params = {...params, ...p}; history.replaceState(null, '', '#' + params.country); schedule(); }
  };
})();
