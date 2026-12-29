'use strict';
// Úpravy přímo na stránce: ukládají se jako commit do repozitáře přes GitHub API.
// Klíč zadává správce ve svém prohlížeči, v kódu ani v repozitáři není.
{
  const REPO = 'dominikzaoral/deskovky', API = `https://api.github.com/repos/${REPO}/contents/`;
  // Bez tohoto by GitHub k úpravě veřejně připsal skutečný e-mail z účtu.
  const KDO = {name: 'dominikzaoral', email: '277665516+dominikzaoral@users.noreply.github.com'}, PODPIS = {author: KDO, committer: KDO};
  let klic = pref.get('klic') || '', docasny = '';
  const u = $('uprava');
  const s = window.sprava = {zapnuta: false, formular};

  async function api(cesta, volby = {}) {
    let r;
    try { r = await fetch(API + cesta, {cache: 'no-store', ...volby, headers: {Accept: 'application/vnd.github+json', Authorization: `Bearer ${docasny || klic}`}}); }
    catch { throw new Error('Nejde se spojit s GitHubem. Zkontroluj připojení.'); }
    if (r.ok) return r.json();
    const e = new Error({401: 'Klíč neplatí nebo vypršel.', 403: 'Klíč nemá právo zapisovat do repozitáře.', 404: 'Klíč nevidí repozitář s katalogem.'}[r.status] || `GitHub odpověděl chybou ${r.status}.`);
    e.status = r.status; throw e;
  }
  const doB64 = t => { let x = ''; for (const c of new TextEncoder().encode(t)) x += String.fromCharCode(c); return btoa(x); };
  const zB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));
  async function cti() { const f = await api('games.json?ref=main'); return {sha: f.sha, data: JSON.parse(zB64(f.content))}; }

  // Změna se vždy aplikuje na čerstvý stav, aby nepřepsala úpravu z jiného zařízení.
  async function uloz(zmena, zprava) {
    for (let pokus = 0; ; pokus++) {
      const {sha, data} = await cti(), nova = zmena(data);
      try {
        await api('games.json', {method: 'PUT', body: JSON.stringify({message: zprava, sha, branch: 'main', ...PODPIS, content: doB64(JSON.stringify(nova, null, 1) + '\n')})});
        return nastavHry(nova);
      } catch (e) { if (e.status !== 409 || pokus) throw e; }
    }
  }

  function zapni(data) { s.zapnuta = true; $('nova').hidden = false; $('sprava').textContent = 'Ukončit správu'; if (data) nastavHry(data); }
  function vypni() { s.zapnuta = false; klic = docasny = ''; pref.set('klic', null); $('nova').hidden = true; $('sprava').textContent = 'Správa katalogu'; $('stav').textContent = 'Klíč je z prohlížeče smazaný.'; }

  function prihlaseni(chyba = '') {
    u.innerHTML = `<form class="form" id="p-form"><h2 id="u-nadpis">Správa katalogu</h2>
      <p>Upravovat může jen ten, kdo má klíč k repozitáři na GitHubu.</p>
      <ol><li>Na GitHubu otevři <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">nový fine-grained token</a>.</li>
      <li>Repository access: Only select repositories, vyber ${REPO.split('/')[1]}.</li><li>Permissions: Contents, Read and write.</li><li>Token zkopíruj sem.</li></ol>
      <label>Klíč (token)<input id="p-klic" type="password" autocomplete="off" required></label>
      <label class="check"><input id="p-pamatuj" type="checkbox"> Zapamatovat na tomto zařízení</label>
      <p class="err" role="alert">${esc(chyba)}</p>
      <div class="foot"><button class="main">Zapnout správu</button><button type="button" data-zrus>Zrušit</button></div></form>`;
    if (!u.open) u.showModal();
    $('p-form').onsubmit = async e => {
      e.preventDefault();
      const b = e.submitter || u.querySelector('.main'), pamatuj = $('p-pamatuj').checked;
      docasny = $('p-klic').value.trim(); b.disabled = true;
      try { const {data} = await cti(); klic = docasny; docasny = ''; pref.set('klic', pamatuj ? klic : null); u.close(); zapni(data); $('stav').textContent = 'Správa je zapnutá.'; }
      catch (x) { docasny = ''; u.querySelector('.err').textContent = x.message; b.disabled = false; }
    };
  }

  const pole = (id, popis, h, typ = 'text', dalsi = '') => `<label>${popis}<input id="u-${id}" type="${typ}" value="${esc(Array.isArray(h[id]) ? h[id].join(', ') : h[id])}" ${dalsi}></label>`;
  const cislo = (id, popis, h, min, max) => pole(id, popis, h, 'number', `min="${min}" max="${max}" inputmode="numeric"`);
  const slug = t => bez(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hra';
  const dnes = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

  function formular(id) {
    const h = hry.find(x => x.id === id) || {}, nova = !h.id;
    u.innerHTML = `<form class="form" id="u-form"><h2 id="u-nadpis">${nova ? 'Nová hra' : esc(h.nazev)}</h2>
      <div class="grid">${pole('nazev', 'Název', h, 'text', 'required')}${pole('original', 'Původní název', h)}</div>
      <div class="grid">${cislo('hraciOd', 'Hráčů od', h, 1, 99)}${cislo('hraciDo', 'Hráčů do (99 = a víc)', h, 1, 99)}${pole('nejlepsi', 'Nejlepší v (např. 3, 4)', h)}${cislo('casOd', 'Minut od', h, 1, 9999)}${cislo('casDo', 'Minut do', h, 1, 9999)}${cislo('vek', 'Věk od', h, 1, 99)}</div>
      <div class="grid"><label>Náročnost<select id="u-narocnost"><option value="">Neuvedeno</option>${['Velmi snadná', 'Snadná', 'Střední', 'Náročná', 'Velmi náročná'].map((t, i) => `<option value="${i + 1}" ${h.narocnost === i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${cislo('hodnoceni', 'Hodnocení 1–10', h, 1, 10)}<label>Velikost krabice<select id="u-velikost">${[['mala', 'Malá'], ['stredni', 'Střední'], ['velka', 'Velká']].map(([v, t]) => `<option value="${v}" ${(h.velikost || 'stredni') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${cislo('rok', 'Rok vydání', h, 0, 2100)}</div>
      <div class="grid">${pole('kategorie', 'Kategorie (oddělené čárkou)', h)}${pole('autor', 'Autor', h)}${pole('vydavatel', 'Vydavatel', h)}${pole('jazyk', 'Jazyk', h)}${pole('misto', 'Kde je (police, sloupec)', h)}</div>
      <label>Popis<textarea id="u-popis" rows="4">${esc(h.popis)}</textarea></label>
      <label>Rozšíření (každé na řádek)<textarea id="u-rozsireni" rows="2">${esc((h.rozsireni || []).join('\n'))}</textarea></label>
      <label>Poznámka (uvidí ji každý)<textarea id="u-poznamka" rows="2">${esc(h.poznamka)}</textarea></label>
      <div class="grid">${pole('pravidla', 'Odkaz na pravidla', h, 'url', 'placeholder="https://" pattern="https://.*"')}${pole('odkaz', 'Odkaz na stránku hry', h, 'url', 'placeholder="https://" pattern="https://.*"')}<label>Fotka krabice<input id="u-soubor" type="file" accept="image/*"></label></div>
      <label class="check"><input id="u-prani" type="checkbox" ${(nova ? pohled === 'prani' : h.prani) ? 'checked' : ''}> Je na seznamu přání, zatím ji nemáme</label>
      <label class="check"><input id="u-pujceno" type="checkbox" ${h.pujceno ? 'checked' : ''}> Hra je teď půjčená</label>
      <p class="err" role="alert"></p>
      <div class="foot"><button class="main">Uložit</button><button type="button" data-zrus>Zrušit</button>${nova ? '' : '<button type="button" class="del" id="u-smaz">Smazat hru</button>'}</div></form>`;
    if (!u.open) u.showModal();
    u.scrollTop = 0;
    const tlacitka = v => u.querySelectorAll('button').forEach(b => { b.disabled = v; });
    const proved = async akce => {
      const err = u.querySelector('.err'); err.textContent = ''; tlacitka(true); $('stav').textContent = 'Ukládám…';
      try { await akce(); u.close(); $('stav').textContent = 'Uloženo. Ostatním se změna ukáže asi za minutu.'; }
      catch (x) { err.textContent = `Neuloženo. ${x.message}`; $('stav').textContent = ''; tlacitka(false); }
    };
    $('u-form').onsubmit = e => { e.preventDefault(); proved(async () => {
      const v = i => $('u-' + i).value.trim(), z = {};
      for (const i of ['nazev', 'original', 'velikost', 'autor', 'vydavatel', 'jazyk', 'misto', 'popis', 'poznamka', 'pravidla', 'odkaz']) z[i] = v(i);
      for (const i of ['hraciOd', 'hraciDo', 'casOd', 'casDo', 'vek', 'narocnost', 'hodnoceni', 'rok']) z[i] = v(i) ? +v(i) : '';
      if (z.hraciOd && z.hraciDo && z.hraciOd > z.hraciDo) throw new Error('Hráčů od je víc než hráčů do.');
      if (z.casOd && z.casDo && z.casOd > z.casDo) throw new Error('Minut od je víc než minut do.');
      z.nejlepsi = (v('nejlepsi').match(/\d+/g) || []).map(Number);
      z.kategorie = v('kategorie').split(',').map(x => x.trim()).filter(Boolean);
      z.rozsireni = v('rozsireni').split('\n').map(x => x.trim()).filter(Boolean);
      z.prani = $('u-prani').checked;
      z.pujceno = !z.prani && $('u-pujceno').checked;
      const soubor = $('u-soubor').files[0];
      if (soubor) z.foto = await nahrajFotku(soubor, slug(z.nazev));
      await uloz(data => {
        const i = nova ? -1 : data.findIndex(x => x.id === h.id);
        if (!nova && i < 0) throw new Error('Hru mezitím někdo smazal.');
        let cil = nova ? {id: slug(z.nazev), pridano: dnes()} : {...data[i]};
        for (let n = 2; nova && data.some(x => x.id === cil.id); n++) cil.id = `${slug(z.nazev)}-${n}`;
        if (cil.prani && !z.prani) cil.pridano = dnes();
        Object.assign(cil, z);
        for (const k in cil) if (cil[k] === '' || cil[k] === false || (Array.isArray(cil[k]) && !cil[k].length)) delete cil[k];
        return nova ? [...data, cil] : data.map((x, j) => j === i ? cil : x);
      }, `${nova ? 'Přidána' : 'Upravena'} hra: ${z.nazev}`);
      if (nova && z.prani !== (pohled === 'prani')) { pohled = z.prani ? 'prani' : 'police'; kresli(); }
    }); };
    if (!nova) $('u-smaz').onclick = e => {
      if (!e.target.dataset.jiste) { e.target.dataset.jiste = 1; e.target.textContent = 'Opravdu smazat?'; return; }
      proved(() => uloz(data => data.filter(x => x.id !== h.id), `Smazána hra: ${h.nazev}`));
    };
  }

  // Z přání do sbírky na jedno kliknutí.
  s.mame = async id => {
    const nazev = hry.find(h => h.id === id)?.nazev; $('stav').textContent = 'Ukládám…';
    try {
      await uloz(data => data.map(h => { if (h.id !== id) return h; const {prani, ...x} = h; return {...x, pridano: dnes()}; }), `Do sbírky: ${nazev}`);
      $('stav').textContent = `${nazev} je ve sbírce. Ostatním se změna ukáže asi za minutu.`;
    } catch (x) { $('stav').textContent = `Neuloženo. ${x.message}`; }
  };

  // Zmenšení přes canvas zároveň odstraní údaje o místě a přístroji z fotky.
  async function nahrajFotku(soubor, jmeno) {
    let o;
    try { o = await createImageBitmap(soubor); } catch { throw new Error('Fotku nejde přečíst, zkus JPG nebo PNG.'); }
    const m = Math.min(1, 900 / Math.max(o.width, o.height)), c = document.createElement('canvas');
    c.width = Math.round(o.width * m); c.height = Math.round(o.height * m);
    c.getContext('2d').drawImage(o, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', .82), cesta = `fotky/${jmeno}-${Date.now().toString(36)}.jpg`;
    await api(cesta, {method: 'PUT', body: JSON.stringify({message: `Fotka: ${jmeno}`, branch: 'main', ...PODPIS, content: data.split(',')[1]})});
    nahledy[cesta] = data;
    return cesta;
  }

  u.addEventListener('click', e => { if (e.target.closest('[data-zrus]')) u.close(); });
  $('sprava').onclick = () => s.zapnuta ? vypni() : prihlaseni();
  $('nova').onclick = () => formular();
  if (klic && !DEMO) nacteno.then(cti).then(({data}) => zapni(data)).catch(e => { if (e.status === 401) { klic = ''; pref.set('klic', null); } $('stav').textContent = `Správa se nezapnula. ${e.message}`; });
}
