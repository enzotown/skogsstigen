# Skogsstigen

Kotten går längs en sidoscrollande skogsväg. Barnet trycker var som helst (eller på den stora
runda HOPPA-knappen) för att hoppa: **fyra pinnar och tre stenar** ska samlas, och i gläntan
längst fram byggs en koja av dem. Räknaren uppe till vänster visar hur många som fattas.

- Ålder: 4–7 år. Nästan ingen text, en enda knapp, pekhjälp om barnet tvekar.
- Tränar: **tajming** (trycka i rätt ögonblick), **rumsuppfattning** (hur högt saken hänger),
  **orsak–verkan** (tryck → hopp → pinne → koja) och **antal i handling** (4 pinnar + 3 stenar).
- Ingen förlust: missas en pinne flyttas samma pinne fram längre bort på stigen, så det går inte
  att köra fast. Inga minuspoäng, ingen tidspress, ingen \"game over\".
- Teknik: `index.html` + `app.js`, allt ritat i canvas, ljud via WebAudio, röst via
  inspelade mp3-filer (Shipholm TTS), service worker för offline. Inga beroenden, inget byggsteg.
- Live: https://skogsstigen.shipholm.dev/

## Filer

| Fil | Innehåll |
| --- | --- |
| `index.html` | skalet, manifest, service worker |
| `app.js` | spelet (stigen, fysiken, kojbygget, ljud, testkrok `window.__st`) |
| `kotten.js` | maskoten Kotten, kopierad från `verktyg/kotten/` |
| `larare.html` | lärarsida med Lgr22-koppling |
| `sw.js` | cache-first, offline efter första besöket |

## Mekaniken

| Del | Regel |
| --- | --- |
| Gången | Kotten går själv, 172 px/s (något snabbare ju fler saker hon bär). Kameran följer vid 34 % av bredden. |
| Hoppet | Ett tryck startar ett hopp: gravitation och starthastighet räknas ur skärmhöjden så att hopphöjden alltid är 20 % av höjden (0,80 s i luften). |
| Saker på marken | `alt = 0` — plockas upp när hon går förbi, ingen knapp behövs. |
| Saker i luften | `alt = 0,55 / 0,8 / 0,95` av hopphöjden — kräver ett hopp i rätt ögonblick. |
| Missade saker | Flyttas fram till stigens framkant och får ny typ (den typ som fortfarande fattas). Inget går förlorat. |
| Typval | Slumpas viktat mot det som fattas (4 pinnar, 3 stenar), så kojan alltid blir klar. |
| Belöning | Kojan byggs med en animation (pinnar och stenar flyger in från Kotten), konfetti, en stjärna sparas i `localStorage` (`skogsstigen-kojor`). |

## Testkrok

```js
__st.state()      // läge: screen, x, jy, inv, items, layout, errs
__st.play()       // hoppa över introt
__st.hoppa()      // ett hopp
__st.step(ms)     // spola tiden
__st.auto()       // spela igenom hela stigen automatiskt
__st.full()       // framkalla kojbygget direkt
__st.tapBtn() / __st.tapPlay() / __st.tapAgain()   // riktiga PointerEvent
```

## Researchen bakom

Pok Pok och Sago Mini visar samma sak: **omedelbart svar på varje grepp** håller barnet kvar,
och fysiken är belöningen. Ett sidoscrollande lopp med en enda knapp är den billigaste varianten
av det — och målet (4 + 3) gör att en längre stund har ett synligt mål. Se
`ideer/research-2026-11-24.md`, runda 3.
