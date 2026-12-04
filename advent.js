// Adventskalender: number check, date-driven doors, sponsor list.
// The number is kept only in this browser's localStorage, and only after the visitor asks for it.
(() => {
  const DATA = window.GEWINNE || [];
  const YEAR = 2026;
  const ORDER = [17, 20, 12, 7, 14, 9, 3, 18, 23, 4, 22, 10, 1, 16, 2, 21, 6, 11, 13, 5, 19, 8, 15, 24]; // printed calendar layout
  const KEY = 'lcp-advent-nummer';
  const KEEP_MS = 24 * 24 * 60 * 60 * 1000;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ?heute=10 previews another date (demo only)
  const q = Number(new URLSearchParams(location.search).get('heute'));
  const now = new Date();
  const today = q >= 1 && q <= 31 ? q
    : now.getFullYear() > YEAR || (now.getFullYear() === YEAR && now.getMonth() === 11 && now.getDate() > 24) ? 24
    : now.getFullYear() === YEAR && now.getMonth() === 11 ? now.getDate() : 0;
  const lastPublished = DATA.reduce((m, r) => Math.max(m, r[0]), 0);
  const byDay = (d) => DATA.filter((r) => r[0] === d);
  const OFFICIAL = 'https://www.lions-club-pulheim.de/adventskalender_gewinne.php';
  const stale = today > lastPublished; // dates have passed that this file has no numbers for yet
  const officialLink = `<a class="linkish" href="${OFFICIAL}" rel="noopener">Neuere Tage auf der offiziellen Gewinnliste prüfen</a>`;

  // ---- storage (wrapped: private mode or blocked storage must not break the page)
  const load = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && /^\d{4}$/.test(v.n) && Date.now() - v.t < KEEP_MS) return v.n;
      localStorage.removeItem(KEY);
    } catch (e) { /* storage unavailable */ }
    return null;
  };
  const save = (n) => { try { localStorage.setItem(KEY, JSON.stringify({ n, t: Date.now() })); return true; } catch (e) { return false; } };
  const forget = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };

  let mine = load();

  // ---- number check
  const pad = (v) => {
    const d = String(v).replace(/\D/g, '');
    return d.length >= 1 && d.length <= 4 ? d.padStart(4, '0') : null;
  };

  const renderResult = (n, remembered) => {
    const box = $('result');
    if (!n) { box.innerHTML = ''; return; }
    const wins = DATA.filter((r) => r[1] === n);
    const until = lastPublished ? `bis einschließlich Tür ${lastPublished}` : 'bisher';
    let html = wins.length
      ? `<div class="result-win"><p class="result-kicker">Ihre Nummer ${n} hat gewonnen</p>${wins.map((w) =>
          `<p class="result-prize">${esc(w[2])}</p><p class="result-by">Tür ${w[0]} · ${esc(w[3])}</p>`).join('')}</div>`
      : `<p class="result-none"><strong>Nummer ${n}:</strong> ${until} nicht dabei.${!stale && today < 24 ? ` Morgen öffnet Tür ${today + 1}.` : ''}</p>`
        + (stale ? `<p class="result-keep">${officialLink}</p>` : '');
    html += remembered
      ? `<p class="result-keep">Auf diesem Gerät gemerkt. <button type="button" class="linkish" data-act="forget">Nummer vergessen</button></p>`
      : `<p class="result-keep"><button type="button" class="linkish" data-act="keep">Nummer 24 Tage auf diesem Gerät merken</button></p>`;
    box.innerHTML = html;
    markDoors();
  };

  $('check').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = pad($('nummer').value);
    if (!n) { $('result').innerHTML = '<p class="result-none">Bitte geben Sie eine Nummer mit bis zu vier Ziffern ein.</p>'; return; }
    $('nummer').value = n;
    mine = n;
    const stored = load();
    renderResult(n, stored === n);
  });

  $('result').addEventListener('click', (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'keep' && mine) renderResult(mine, save(mine));
    if (act === 'forget') { forget(); renderResult(mine, false); }
  });

  // ---- doors
  const doors = $('doors');
  doors.innerHTML = ORDER.map((d) => {
    const open = d <= today;
    const n = byDay(d).length;
    const label = `Tür ${d}${open ? '' : ', noch geschlossen'}`;
    const inside = n ? `<span class="inside-num">${n}</span><span class="inside-word">${n === 1 ? 'Preis' : 'Preise'}</span>`
      : '<span class="inside-word">folgt</span>';
    return `<li><button type="button" class="door${open ? ' is-open' : ''}${d === 12 || d === 24 ? ' is-main' : ''}"
      data-day="${d}" aria-label="${label}" aria-expanded="false"${open ? '' : ' aria-disabled="true"'}>
      <span class="door-inside" aria-hidden="true">${open ? inside : ''}</span>
      <span class="door-leaf" aria-hidden="true"><span class="door-num">${d}</span></span></button></li>`;
  }).join('');

  const panel = $('panel');
  const showDay = (d, btn) => {
    doors.querySelectorAll('.door').forEach((b) => b.setAttribute('aria-expanded', String(b === btn)));
    const rows = byDay(d);
    const head = `<h3>Hinter Tür ${d}</h3>`;
    // group like the printed card: "10 × Gutschein 25 € – Sponsor"
    const groups = new Map();
    rows.forEach((r) => { const k = r[2] + '\u0000' + r[3]; groups.set(k, (groups.get(k) || 0) + 1); });
    const prizes = rows.length ? `<ul class="prizes">${[...groups].map(([k, c]) => {
      const [prize, by] = k.split('\u0000');
      return `<li><span class="prize-count">${c} ×</span><span class="prize-name">${esc(prize)}</span><span class="prize-by">${esc(by)}</span></li>`;
    }).join('')}</ul><h4 class="wins-h">Gewinnnummern</h4>` : '';
    const body = rows.length
      ? prizes + `<table class="wins"><caption class="sr">Gewinnnummern für den ${d}. Dezember</caption>
          <thead><tr><th scope="col">Nummer</th><th scope="col">Preis</th><th scope="col">Sponsor</th></tr></thead>
          <tbody>${rows.map((r) => `<tr${r[1] === mine ? ' class="is-mine"' : ''}><td>${r[1]}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table>`
      : `<p class="prose">Die Gewinnnummern dieses Tages sind hier noch nicht eingetragen.</p><p class="result-keep">${officialLink}</p>`;
    panel.innerHTML = head + body;
    panel.hidden = false;
  };

  doors.addEventListener('click', (e) => {
    const btn = e.target.closest('.door');
    if (!btn) return;
    const d = Number(btn.dataset.day);
    if (d > today) {
      panel.hidden = false;
      panel.innerHTML = `<p class="prose">Tür ${d} öffnet am ${d}. Dezember. Noch ${d - today} ${d - today === 1 ? 'Tag' : 'Tage'}.</p>`;
      return;
    }
    btn.classList.add('is-opened'); // stays open, like a real calendar
    showDay(d, btn);
  });

  function markDoors() {
    doors.querySelectorAll('.door').forEach((b) => {
      b.classList.toggle('is-won', !!mine && byDay(Number(b.dataset.day)).some((r) => r[1] === mine));
    });
  }

  // ---- countdowns and today line
  if (today > 0 && today < 24) $('today-line').textContent = `Heute ist Tür ${today} dran. Tippen Sie auf eine hervorgehobene Tür, um sie zu öffnen.`;

  // ---- sponsors revealed so far
  const names = [...new Set(DATA.filter((r) => r[0] <= today).map((r) => r[3]))];
  $('sponsors').innerHTML = names.map((s) => `<li>${esc(s)}</li>`).join('') || '<li>Die Sponsoren erscheinen mit den Türen.</li>';

  // ---- restore remembered number
  if (mine) { $('nummer').value = mine; renderResult(mine, true); }
})();
