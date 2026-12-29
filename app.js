'use strict';
// Data jsou v games.json (popis polí je v README.md).
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const bez = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DEMO = new URLSearchParams(location.search).has('ukazka');
const FARBY = [['#d8322a', '#fff'], ['#1f5fa8', '#fff'], ['#f2b01e', '#2b1220'], ['#2c7a5b', '#fff'], ['#6b2f7d', '#fff'],
  ['#ef7f3a', '#2b1220'], ['#177e89', '#fff'], ['#f4ead9', '#2b1220'], ['#33354f', '#fff'], ['#e58fb0', '#2b1220']];
const MOTIVY = [
  '<path d="M50 8a16 16 0 0 1 14 24c16 3 30 10 30 18 0 6-9 8-18 8 5 12 14 22 14 32H58L50 74 42 90H10c0-10 9-20 14-32-9 0-18-2-18-8 0-8 14-15 30-18A16 16 0 0 1 50 8Z"/>',
  '<path fill-rule="evenodd" d="M20 8h60a12 12 0 0 1 12 12v60a12 12 0 0 1-12 12H20A12 12 0 0 1 8 80V20A12 12 0 0 1 20 8Zm10 14a8 8 0 1 0 .1 0Zm40 0a8 8 0 1 0 .1 0ZM50 42a8 8 0 1 0 .1 0ZM30 62a8 8 0 1 0 .1 0Zm40 0a8 8 0 1 0 .1 0Z"/>',
  '<path fill-rule="evenodd" d="M50 4 90 27v46L50 96 10 73V27Zm0 16L24 35v30l26 15 26-15V35Z"/>',
  '<path d="M50 6a19 19 0 0 1 11 34h9v9H61c1 16 8 27 17 35v10H22V84c9-8 16-19 17-35H30v-9h9A19 19 0 0 1 50 6Z"/>',
  '<path d="m14 24 34-12 26 70-34 12Z"/><path d="M58 10h30a5 5 0 0 1 5 5v62a5 5 0 0 1-5 5h-6Z"/>'];
const VEL = {mala: [172, 34], stredni: [206, 42], velka: [240, 54]};   // výška a nejmenší šířka krabice na polici
const CASY = [['Do 15 minut', 15], ['Do půl hodiny', 30], ['Do hodiny', 60], ['Na celý večer', Infinity]];
const NAROKY = [['Úplná pohoda', 1, 1], ['Lehká', 2, 2], ['Chce to přemýšlet', 3, 3], ['Pořádná výzva', 4, 5]];
const pref = {get(k) { try { return localStorage.getItem('deskovky.' + k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem('deskovky.' + k) : localStorage.setItem('deskovky.' + k, v); } catch {} }};

let hry = [], vyber = [], videt = [], chyba = '';   // všechny záznamy, sbírka nebo přání podle pohledu, po filtrech
let pohled = ['police', 'mapa', 'karty', 'seznam', 'prani'].includes(pref.get('pohled')) ? pref.get('pohled') : 'police';
const nahledy = {};   // čerstvě nahrané fotky, než je GitHub Pages zveřejní

const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);
const barva = h => FARBY[h.barva ? (h.barva - 1) % FARBY.length : hash(h.id) % FARBY.length] || FARBY[0];
const styl = h => { const [c, f] = barva(h); return `--c:${c};--f:${f}`; };
const rozsah = (a, b) => !a && !b ? '' : !b || a === b ? `${a || b}` : !a ? `do ${b}` : `${a}–${b}`;
const hraci = h => h.hraciDo >= 99 ? `${h.hraciOd || 1}+` : rozsah(h.hraciOd, h.hraciDo);   // 99 = bez horní hranice
const cas = h => rozsah(h.casOd, h.casDo);
const her = n => `${n} ${n === 1 ? 'hra' : n > 1 && n < 5 ? 'hry' : 'her'}`;
const lidi = h => { const t = hraci(h), n = h.hraciDo || h.hraciOd; return t && `${t} ${n === 1 ? 'hráč' : n < 5 ? 'hráči' : 'hráčů'}`; };
const pipy = n => n ? `<span class="pips" role="img" aria-label="${+n} z 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>` : '';
const web = u => /^https:\/\//.test(u || '') ? u : '';

function obal(h) {
  const f = nahledy[h.foto] || (h.foto && /^fotky\/[\w.-]+$/.test(h.foto) ? h.foto : '');
  return `<span class="cover" style="${styl(h)}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">`
    : `<svg viewBox="0 0 100 100" aria-hidden="true">${MOTIVY[hash(h.id + 'm') % MOTIVY.length]}</svg><b>${esc(h.nazev)}</b>`}</span>`;
}

const RAZENI = {
  nazev: () => 0, hodnoceni: (a, b) => (b.hodnoceni || 0) - (a.hodnoceni || 0),
  cas: (a, b) => (a.casDo || a.casOd || 999) - (b.casDo || b.casOd || 999),
  narocnost: (a, b) => (a.narocnost || 9) - (b.narocnost || 9),
  hraci: (a, b) => (b.hraciDo || 0) - (a.hraciDo || 0),
  pridano: (a, b) => String(b.pridano || '').localeCompare(String(a.pridano || ''))};

function filtruj() {
  const slova = bez($('f-text').value).split(/\s+/).filter(Boolean), n = +$('f-hraci').value, t = +$('f-cas').value,
    v = +$('f-vek').value, k = $('f-kat').value, r = RAZENI[$('f-razeni').value] || RAZENI.nazev;
  videt = vyber.filter(h => {
    const text = bez([h.nazev, h.original, h.autor, h.vydavatel, ...(h.kategorie || []), ...(h.rozsireni || [])].join(' '));
    const od = h.hraciOd || h.hraciDo, dO = h.hraciDo || h.hraciOd;
    return slova.every(s => text.includes(s)) && (!n || (od && (n === 8 ? dO >= 8 : od <= n && dO >= n)))
      && (!t || (h.casDo || h.casOd || Infinity) <= t) && (!v || (h.vek || 0) <= v) && (!k || (h.kategorie || []).includes(k));
  }).sort((a, b) => r(a, b) || a.nazev.localeCompare(b.nazev, 'cs'));
  $('zrus').hidden = !(slova.length || n || t || v || k);
}

const kdo = h => h.pujceno ? 'půjčeno' : esc(hraci(h));
const police = () => `<div class="shelf">${videt.map(h => {
  const [v, s] = VEL[h.velikost] || VEL.stredni;
  return `<button class="${h.pujceno ? 'off' : ''}" data-id="${esc(h.id)}" style="${styl(h)};--v:${v}px;--s:${s}px"><b>${esc(h.nazev)}</b><span>${kdo(h)}</span></button>`;
}).join('')}</div>`;
function mapa() {
  const cas = h => h.casDo || h.casOd, stitky = r => r.map(h => `<button data-id="${esc(h.id)}" style="${styl(h)}"><b>${esc(h.nazev)}</b><span>${kdo(h)}</span></button>`).join('');
  const radky = NAROKY.map(([nazev, od, dO]) => {
    const r = videt.filter(h => cas(h) && h.narocnost >= od && h.narocnost <= dO);
    return r.length ? `<h3>${nazev}</h3>` + CASY.map(([t, m], i) => `<div class="pole"><h4>${t}</h4>${stitky(r.filter(h => cas(h) <= m && (!i || cas(h) > CASY[i - 1][1])))}</div>`).join('') : '';
  }).join('');
  const zbytek = videt.filter(h => !cas(h) || !h.narocnost);   // bez času nebo náročnosti je nejde zařadit
  return `<div class="mapa"><span></span>${CASY.map(c => `<h2>${c[0]}</h2>`).join('')}${radky}${zbytek.length ? `<h3>Chybí čas nebo náročnost</h3><div class="pole bez">${stitky(zbytek)}</div>` : ''}</div>`;
}
const karty = () => `<div class="cards">${videt.map(h => `<button class="card" data-id="${esc(h.id)}">${obal(h)}<h3>${esc(h.nazev)}</h3>
  <p>${[lidi(h), cas(h) && cas(h) + ' min', h.vek && `od ${+h.vek} let`].filter(Boolean).map(esc).join(', ')}</p>${h.pujceno ? '<span class="tag">Půjčeno</span>' : ''}</button>`).join('')}</div>`;
const seznam = () => `<table><thead><tr><th>Hra</th><th>Hráči</th><th>Minut</th><th class="opt">Věk</th><th class="opt">Náročnost</th><th class="opt">Kategorie</th><th class="opt kde">Kde je</th></tr></thead>
  <tbody>${videt.map(h => `<tr data-id="${esc(h.id)}"><td><button data-id="${esc(h.id)}">${esc(h.nazev)}</button>${h.pujceno ? ' <span class="tag">Půjčeno</span>' : ''}</td><td class="num">${esc(hraci(h))}</td><td class="num">${esc(cas(h))}</td>
  <td class="opt">${h.vek ? +h.vek + '+' : ''}</td><td class="opt">${pipy(h.narocnost)}</td><td class="opt">${esc((h.kategorie || []).join(', '))}</td><td class="opt kde">${esc(h.misto)}</td></tr>`).join('')}</tbody></table>`;

// Přání: odkaz a poznámka jsou vidět rovnou, ať se podle seznamu dá vybírat dárek.
const prani = () => `<div class="prani">${videt.map(h => `<article data-id="${esc(h.id)}">${obal(h)}<div><button data-id="${esc(h.id)}"><h3>${esc(h.nazev)}</h3></button>
  <p>${[lidi(h), cas(h) && cas(h) + ' min', h.vek && `od ${+h.vek} let`].filter(Boolean).map(esc).join(', ')}</p>${h.poznamka || h.popis ? `<p class="pre">${esc(h.poznamka || h.popis)}</p>` : ''}
  ${web(h.odkaz) ? `<a href="${esc(web(h.odkaz))}" target="_blank" rel="noopener">Odkaz na hru</a>` : ''}</div></article>`).join('')}</div>`;

function kategorie() {
  const s = $('f-kat'), byla = s.value, kat = [...new Set(vyber.flatMap(h => h.kategorie || []))].sort((a, b) => a.localeCompare(b, 'cs'));
  s.innerHTML = '<option value="">Všechny</option>' + kat.map(k => `<option>${esc(k)}</option>`).join('');
  s.value = kat.includes(byla) ? byla : '';
}
function kresli() {
  const jePrani = pohled === 'prani';
  vyber = hry.filter(h => !!h.prani === jePrani);
  kategorie(); filtruj();
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === pohled));
  $('pocet').textContent = chyba ? '' : videt.length !== vyber.length ? `${videt.length} z ${vyber.length}` : jePrani ? `${vyber.length} přání` : her(vyber.length);
  $('losuj').disabled = !videt.length; $('losuj').hidden = jePrani;
  $('nova').textContent = jePrani ? 'Přidat přání' : 'Přidat hru';
  $('obsah').innerHTML = chyba ? `<div class="empty"><h2>Katalog se nenačetl</h2><p>${esc(chyba)}</p></div>`
    : !vyber.length && jePrani ? `<div class="empty"><h2>Zatím si nic nepřejeme</h2><p>Až nás nějaká hra zaujme, objeví se tady.${window.sprava?.zapnuta ? ' Přidáš ji tlačítkem Přidat přání dole na stránce.' : ''}</p></div>`
    : !vyber.length ? `<div class="empty"><h2>Police zatím čeká na první hru</h2><p>Hry se přidávají ve Správě katalogu dole na stránce. Jak bude katalog vypadat plný, ukazuje <a href="?ukazka">ukázka s vymyšlenou sbírkou</a>.</p></div>`
    : !videt.length ? `<div class="empty"><h2>Tomuhle nic neodpovídá</h2><p>Zkus uvolnit počet hráčů nebo čas, případně zrušit filtry.</p></div>`
    : {police, mapa, karty, seznam, prani}[pohled]();
}
function nastavHry(data) {
  hry = data.filter(h => h && h.id && h.nazev); chyba = '';
  kresli();
}

function detail(id) {
  const d = $('detail'), h = hry.find(x => x.id === id);
  if (!h) { if (d.open) d.close(); return; }
  const max = h.hraciDo >= 99 ? 8 : Math.max(6, Math.min(12, h.hraciDo || 0)), i = videt.indexOf(h);
  const radky = [['Délka hry', cas(h) && cas(h) + ' minut'], ['Věk', h.vek && `od ${h.vek} let`], ['Kde je', h.misto], ['Naše hodnocení', h.hodnoceni && `${h.hodnoceni} z 10`],
    ['Autor', h.autor], ['Vydavatel', h.vydavatel], ['Rok vydání', h.rok], ['Jazyk', h.jazyk], ['Kategorie', (h.kategorie || []).join(', ')]].filter(r => r[1]);
  const odkazy = [['Pravidla', web(h.pravidla)], ['Víc o hře', web(h.odkaz)]].filter(o => o[1]);
  d.innerHTML = `<div class="bar"><button data-jdi="${esc(videt[i - 1]?.id)}" ${i > 0 ? '' : 'disabled'}>Předchozí</button><button data-jdi="${esc(videt[i + 1]?.id)}" ${i >= 0 && i < videt.length - 1 ? '' : 'disabled'}>Další</button>
    ${window.sprava?.zapnuta ? `${h.prani ? `<button class="main" data-mame="${esc(h.id)}">Už ji máme</button>` : ''}<button data-uprav="${esc(h.id)}">Upravit</button>` : ''}<button class="end" data-zavri>Zavřít</button></div>
  <div class="det"><div>${obal(h)}</div><div>
    <div><h2 id="d-nazev">${esc(h.nazev)}</h2>${h.original && h.original !== h.nazev ? `<p class="sub">${esc(h.original)}</p>` : ''}${h.prani ? '<p class="sub"><span class="tag">Na seznamu přání</span></p>' : h.pujceno ? '<p class="sub"><span class="tag">Teď je půjčená</span></p>' : ''}</div>
    ${h.popis ? `<p class="pre">${esc(h.popis)}</p>` : ''}
    ${h.hraciOd || h.hraciDo ? `<div><h3>Počet hráčů</h3><div class="players">${Array.from({length: max}, (_, k) => k + 1).map(k => `<i class="${(h.nejlepsi || []).includes(k) ? 'best' : k >= (h.hraciOd || h.hraciDo) && k <= (h.hraciDo || h.hraciOd) ? 'on' : ''}">${k}</i>`).join('')}</div>${h.hraciDo >= 99 ? '<p class="sub">I ve větším počtu</p>' : ''}${(h.nejlepsi || []).length ? `<p class="sub">Nejlepší v ${esc(h.nejlepsi.join(', '))}</p>` : ''}</div>` : ''}
    ${h.narocnost ? `<div><h3>Náročnost</h3>${pipy(h.narocnost)}</div>` : ''}
    <dl>${radky.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    ${(h.rozsireni || []).length ? `<div><h3>Rozšíření</h3><ul>${h.rozsireni.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
    ${h.poznamka ? `<div><h3>Poznámka</h3><p class="pre">${esc(h.poznamka)}</p></div>` : ''}
    ${odkazy.length ? `<p>${odkazy.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`).join(' &nbsp; ')}</p>` : ''}
  </div></div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const zHashe = () => {
  if (location.hash === '#prani') { pohled = 'prani'; kresli(); }   // odkaz přímo na seznam přání
  detail(decodeURIComponent(location.hash.slice(1)));
};
const jdi = id => { location.hash = id; };

document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { pohled = b.dataset.view; pref.set('pohled', pohled); if (location.hash) history.replaceState(null, '', location.pathname + location.search); kresli(); });
$('filtry').addEventListener('input', kresli);
$('filtry').addEventListener('reset', () => setTimeout(kresli));
$('filtry').addEventListener('submit', e => e.preventDefault());
$('obsah').addEventListener('click', e => { if (e.target.closest('a')) return; const x = e.target.closest('[data-id]'); if (x) jdi(x.dataset.id); });
$('losuj').onclick = () => { const v = videt.filter(h => !h.pujceno), z = v.length ? v : videt; jdi(z[Math.floor(Math.random() * z.length)].id); };
$('detail').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.target === $('detail') || b?.hasAttribute('data-zavri')) $('detail').close();
  else if (b?.dataset.jdi) jdi(b.dataset.jdi);
  else if (b?.dataset.mame) { const id = b.dataset.mame; $('detail').close(); window.sprava.mame(id); }
  else if (b?.dataset.uprav) { const id = b.dataset.uprav; $('detail').close(); window.sprava.formular(id); }
});
$('detail').addEventListener('close', () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
$('detail').addEventListener('keydown', e => { const k = {ArrowLeft: 0, ArrowRight: 1}[e.key]; if (k !== undefined) $('detail').querySelectorAll('[data-jdi]')[k].click(); });
addEventListener('hashchange', zHashe);
$('kopie').onclick = async () => {
  const t = videt.map(h => `${h.nazev}${hraci(h) ? ` (${lidi(h)}${cas(h) ? `, ${cas(h)} min` : ''})` : ''}`).join('\n');
  try { await navigator.clipboard.writeText(t); $('stav').textContent = `Zkopírováno: ${her(videt.length)}`; }
  catch { $('stav').textContent = 'Kopírování prohlížeč nepovolil.'; }
};

$('ukazka').hidden = !DEMO; $('sprava').hidden = DEMO;
const nacteno = fetch(DEMO ? 'ukazka.json' : 'games.json', {cache: 'no-cache'})
  .then(r => { if (!r.ok) throw new Error(`Server odpověděl ${r.status}.`); return r.json(); })
  .then(d => { nastavHry(d); if (location.hash) zHashe(); })
  .catch(e => { chyba = `Zkus stránku načíst znovu. ${e.message}`; kresli(); });
