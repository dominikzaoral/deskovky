# Naše deskovky

**Přesunuto do [Knihovny](https://github.com/dominikzaoral/knihovna).** Tenhle repozitář už jen přesměrovává staré odkazy, data ani kód tady neupravovat.

Online katalog deskových her: police, mapa večera (čas × náročnost), karty, seznam, přání, podrobnosti ke hře, filtry a losování.
Statická stránka na GitHub Pages, bez serveru a bez sestavování.

## Soubory
- `games.json` – data katalogu, jediný soubor, který se běžně mění
- `fotky/` – fotky krabic
- `ukazka.json` – vymyšlená sbírka pro `?ukazka`
- `app.js` zobrazení, `sprava.js` úpravy na stránce, `style.css` vzhled

Po změně `app.js`, `sprava.js` nebo `style.css` zvýšit `?v=` v `index.html`.

## Pole hry
Povinné: `id` (malá písmena, číslice, pomlčky, neměnit – je v odkazech), `nazev`.

Nepovinné: `original`, `hraciOd`, `hraciDo` (99 = bez horní hranice), `nejlepsi` [čísla], `casOd`, `casDo` (minuty), `vek`,
`narocnost` 1–5, `hodnoceni` 1–10, `velikost` (`mala`, `stredni`, `velka`), `kategorie` [texty], `autor`,
`vydavatel`, `rok`, `jazyk`, `misto` (kde hra leží, např. „Velká police, 2. sloupec zleva, 1. odspodu“), `popis`, `rozsireni` [texty], `poznamka`, `pravidla` a `odkaz` (https),
`foto` (`fotky/…jpg`), `barva` 1–10 (krabice bez fotky), `pujceno` true,
`prani` true (hra na seznamu přání, zatím ji nemáme, nepočítá se do sbírky), `pridano` RRRR-MM-DD.

Všechno v repozitáři je veřejné: nepsat, komu je hra půjčená ani kde bydlí.

## Úpravy
- **Na stránce:** Správa katalogu a klíč z GitHubu (fine-grained token, jen tento repozitář, Contents: Read and write).
- **Seznam přání:** odkaz přímo na něj je `#prani` za adresou katalogu.
- **V souboru:** upravit `games.json`, commit, push. Před úpravou `git pull`, stránka mohla mezitím něco uložit.
