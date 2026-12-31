const EMOJI = {Gas:'🔥', Coal:'🪨', 'Other fossil':'🛢️', Solar:'☀️', Wind:'💨', Nuclear:'⚛️', Hydro:'💧', Bioenergy:'🌱', 'Other renewables':'🌋'};
const NOTE = {'Other fossil':'Mainly oil', 'Other renewables':'Such as geothermal'};
const SOURCES = ['Gas', 'Coal', 'Other fossil', 'Solar', 'Wind', 'Nuclear', 'Hydro', 'Bioenergy', 'Other renewables'];
const S = 40, P = 6;
// The smallest of these sizes, in GW, that keeps the whole country to about 150 emoji. Ember reports to 0.01 GW, so none is smaller.
const UNITS = [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 50, 100];
const sumGw = (rows) => d3.sum(rows, (r) => r.capacity_gw);
const unitOf = (rows) => { const t = sumGw(rows); return UNITS.find((u) => t / u <= 150) || 100; };
const icons = (r, unit) => Math.round(r.capacity_gw / unit + 1e-9);
const gw = (v, t) => d3.format(t < 10 ? ',.2f' : ',.1f')(v);

dash.calc('selected', {
  title: 'Capacity in the chosen country',
  description: 'The rows for the country picked in the menu, with each source as a share of the total.',
  inputs: ['us_capacity_2025'],
  fn: (capacity) => {
    const rows = capacity.filter((r) => r.iso3 === (dash.params().country || 'USA'));
    const total = rows.reduce((a, r) => a + r.capacity_gw, 0);
    return rows.map((r) => ({...r, share_pct: total ? 100 * r.capacity_gw / total : 0}));
  }
});
dash.calc('totals', {
  title: 'Fossil and clean totals',
  description: 'Capacity in the chosen country summed by group, and each group as a share of the total.',
  inputs: ['selected'],
  fn: (selected) => {
    const sum = (g) => selected.filter((r) => r.group === g).reduce((a, r) => a + r.capacity_gw, 0);
    const fossil = sum('Fossil'), clean = sum('Clean'), total = fossil + clean;
    return [{fossil_gw: fossil, clean_gw: clean, total_gw: total, fossil_pct: 100 * fossil / total, clean_pct: 100 * clean / total}];
  }
});
const picked = () => { const d = dash.data('selected'); return d.status === 'ok' && d.data ? d.data : []; };

dash.draw('country', (sel) => {
  const d = dash.data('us_capacity_2025');
  const names = d.status === 'ok' ? [...new Map(d.data.map((r) => [r.iso3, r.country]))].sort((a, b) => a[1].localeCompare(b[1])) : [];
  sel.replaceChildren(...names.map(([iso, name]) => new Option(name, iso)));
  sel.value = dash.params().country || 'USA';
  sel.onchange = () => dash.setParams({country: sel.value});
});
dash.draw('unit', (el) => {
  const rows = picked(), u = unitOf(rows);
  el.textContent = rows.length ? (u < 1 ? Math.round(u * 1000) + ' MW' : u + ' GW') : '—';
});
dash.draw('year', (el) => { el.textContent = picked()[0]?.year ?? '—'; });
const missing = () => { const have = new Set(picked().map((r) => r.source)); return have.size ? SOURCES.filter((s) => !have.has(s)) : []; };
dash.draw('gaps', (el) => { el.textContent = missing().join(', ').toLowerCase() || '—'; });
dash.onData(() => {
  document.querySelectorAll('[data-gaps]').forEach((p) => { p.hidden = !missing().length; });
  document.querySelectorAll('[data-usa]').forEach((p) => { p.hidden = (dash.params().country || 'USA') !== 'USA'; });
});

const total = (name, field, fmt) => dash.draw(name, (el) => {
  const t = dash.data('totals'), row = t.status === 'ok' && t.data && t.data[0];
  el.textContent = row && row.total_gw > 0 ? fmt(row[field], row.total_gw) : '—';
});
const THE = /^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Dominican Republic|Central African Republic)|Islands/;
dash.draw('place', (el) => {
  const name = picked()[0]?.country;
  el.textContent = name ? (THE.test(name) ? 'the ' : '') + name : '—';
});
total('cleanPct', 'clean_pct', (v) => v > 0 && v < 1 ? 'under 1%' : v > 99 && v < 100 ? 'over 99%' : d3.format('.0f')(v) + '%');
total('fossilGw', 'fossil_gw', (v, t) => t < 100 ? gw(v, t) : d3.format(',.0f')(v));
total('cleanGw', 'clean_gw', (v, t) => t < 100 ? gw(v, t) : d3.format(',.0f')(v));

const key = (name, group) => dash.draw(name, (el) => {
  const all = picked(), unit = unitOf(all), t = sumGw(all);
  const rows = all.filter((r) => r.group === group && r.capacity_gw > 0);
  el.replaceChildren(...rows.map((r) => {
    const li = document.createElement('li');
    const e = document.createElement('span'); e.textContent = EMOJI[r.source] || '⚡'; e.setAttribute('aria-hidden', 'true');
    const n = document.createElement('span'); n.textContent = r.source;
    const extra = [NOTE[r.source], icons(r, unit) ? '' : 'too small for an emoji'].filter(Boolean).join(', ');
    if (extra) { const s = document.createElement('small'); s.textContent = extra; n.append(s); }
    const v = document.createElement('span'); v.className = 'n';
    const b = document.createElement('span'); b.textContent = gw(r.capacity_gw, t);
    b.dataset.source = 'us_capacity_2025'; b.dataset.field = 'capacity_gw'; b.dataset.where = `iso3=${encodeURIComponent(r.iso3)}&source=${encodeURIComponent(r.source)}`;
    v.append(b, ' GW'); li.append(e, n, v); return li;
  }));
  if (all.length && !rows.length) { const li = document.createElement('li'); li.append(document.createElement('span'), 'None listed'); el.append(li); }
});
key('keyFossil', 'Fossil');
key('keyClean', 'Clean');

dash.draw('map', (el) => {
  const d = dash.data('selected');
  if (d.status !== 'loading') el.classList.remove('dash-skeleton');
  if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'The capacity figures could not be loaded.' : ''; return; }
  if (!d.data.length) { el.textContent = 'No capacity figures for this country.'; return; }
  const all = sumGw(d.data), unit = unitOf(d.data), GRID = (window.CAP_SHAPES[d.data[0].iso3] || '').split('|');
  const queue = d.data.flatMap((r) => Array(icons(r, unit)).fill(r));
  const cells = [], at = new Map(), H = GRID.length, W = GRID[0].length;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (GRID[y][x] === '#') {
    const c = {x, y, r: queue[cells.length]}; cells.push(c); at.set(x + ',' + y, c);
  }
  el.replaceChildren();
  const vw = W * S + 2 * P, vh = H * S + 2 * P, box = el.clientWidth || 720;
  const wide = Math.min(box, W * 52, Math.max(620, H * 20) * vw / vh);
  const svg = d3.select(el).append('svg').attr('viewBox', `${-P} ${-P} ${vw} ${vh}`).attr('width', wide).attr('role', 'img')
    .attr('aria-label', `Blocky map of ${d.data[0].country} filled west to east with emoji. Number of emoji: ` + d.data.map((r) => `${r.source} ${icons(r, unit)}`).join(', ') + '.');
  const g = svg.selectAll('g').data(cells).join('g')
    .attr('class', (c) => 'cap-cell ' + (c.r ? (c.r.group === 'Fossil' ? 'f' : 'c') : ''))
    .attr('transform', (c) => `translate(${c.x * S},${c.y * S})`);
  g.append('rect').attr('x', 1).attr('y', 1).attr('width', S - 2).attr('height', S - 2).attr('fill', 'transparent');
  g.append('text').attr('x', S / 2).attr('y', S / 2 + 1).text((c) => c.r ? EMOJI[c.r.source] || '⚡' : '');
  let edge = '', split = '';
  const grp = (c) => c && c.r && c.r.group;
  for (const c of cells) {
    const X = c.x * S, Y = c.y * S, nb = (dx, dy) => at.get((c.x + dx) + ',' + (c.y + dy));
    const right = `M${X + S},${Y}v${S}`, down = `M${X},${Y + S}h${S}`;
    if (!nb(-1, 0)) edge += `M${X},${Y}v${S}`;
    if (!nb(0, -1)) edge += `M${X},${Y}h${S}`;
    if (!nb(1, 0)) edge += right; else if (grp(nb(1, 0)) !== grp(c)) split += right;
    if (!nb(0, 1)) edge += down; else if (grp(nb(0, 1)) !== grp(c)) split += down;
  }
  svg.append('path').attr('class', 'cap-split').attr('d', split);
  svg.append('path').attr('class', 'cap-edge').attr('d', edge);
  const tip = d3.select(el).append('div').attr('class', 'cap-tip').attr('hidden', '');
  g.on('pointerenter pointerdown', (ev, c) => {
    if (!c.r) return;
    g.classed('dim', (o) => o.r !== c.r);
    tip.attr('hidden', null).text('');
    tip.append('b').text(`${EMOJI[c.r.source] || '⚡'} ${c.r.source}`);
    tip.append('span').text(`${gw(c.r.capacity_gw, all)} GW, ${d3.format('.1f')(c.r.share_pct)}% of capacity`);
    const k = wide / vw, off = (el.clientWidth - wide) / 2, n = tip.node();
    const left = off + ((c.x + .5) * S + P) * k - n.offsetWidth / 2, top = (c.y * S + P) * k - n.offsetHeight - 6;
    tip.style('left', Math.max(0, Math.min(el.clientWidth - n.offsetWidth, left)) + 'px')
      .style('top', (top < 0 ? ((c.y + 1) * S + P) * k + 6 : top) + 'px');
  });
  svg.on('pointerleave', () => { g.classed('dim', false); tip.attr('hidden', ''); });
});
