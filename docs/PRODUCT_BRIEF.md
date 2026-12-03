# Aplicație de management al curățeniei — brief de produs

11 oct. 2026 · @Razvann

> Conversia în Markdown a brief-ului original (PDF, 14 pagini), ca să-l poată citi agenții la scoping. Ce intră din el în proiectul TIC și în ce ordine stă în `docs/ROADMAP.md`.

## Rezumat

Ideea există deja: Tody, Sweepy și Grocy acoperă nucleul (camere, task-uri recurente, casă partajată, stoc de produse). O clonă în browser nu dă nimănui un motiv să schimbe aplicația, deci produsul are nevoie de un unghi.

Unghiul recomandat: aplicația calmă pentru lucrurile uitate și pentru produsele care se termină, în română, cu plan zilnic pe bugetul de timp al fiecăruia. Primul risc de rezolvat este onboarding-ul, nu lista de funcționalități.

Cadrul: aplicație web multi-user în Vue.js, livrată ca PWA, cu mobil nativ mai târziu și autentificare cu Google. Schema de date și arhitectura nu fac obiectul acestui document.

## Concurența

Cele mai apropiate aplicații acoperă deja majoritatea funcționalităților din idee; diferența trebuie căutată în altă parte.

| Aplicație | Platformă și model | Ce acoperă deja | Ce înseamnă pentru idee |
| --- | --- | --- | --- |
| Tody | iOS și Android, gratuit cu achiziții în aplicație | Camere și task-uri cu frecvență, indicatori de nevoie în loc de termene, notificări opționale, casă partajată, FairShare pentru împărțirea responsabilităților | Cel mai apropiat de idee, inclusiv filozofia de notificări |
| Sweepy | iOS și Android; abonament de 3,99 $/lună sau 19,99 $/an | Starea fiecărei camere, prioritizare, împărțirea muncii, program zilnic generat pentru fiecare membru, efort per task, clasament | Acoperă parțial bugetul de timp; interfața iOS nu include limba română |
| Grocy | Open-source, self-hosted | Chores atribuite utilizatorilor, consum automat de produs la execuție, recurență adaptivă după frecvența medie, stoc cu listă de cumpărături | Acoperă consumabilele și adaptarea, cu UX tehnic |
| OurHome | Gratuit, pentru familii | Treburi pentru membrii familiei, listă de cumpărături și calendar comun | Segmentul familiilor cu copii |
| Home Routines | iOS, plătit | Liste pe zone de focus, frecvențe de la zilnic la sezonier, cronometru | Abordarea pe zone și pe sezon |
| Scrubio | iOS, gratuit, indie | Task-uri unice sau recurente, atribuire pe membri, invitare în casă prin cod QR | Semn că în nișă apar constant aplicații noi |

Într-o căutare rapidă nu a apărut un echivalent românesc; rezultatele locale sunt platforme care conectează clienți cu firme de curățenie ([StartupCafe](https://startupcafe.ro/?p=11253)).

## Riscuri și realități

Cel mai mare risc nu e tehnic: e un onboarding greu și o aplicație care nu aduce omul înapoi fără să-l bată la cap.

| Temă | Realitatea | Decizia recomandată |
| --- | --- | --- |
| Onboarding | Definirea casei obiect cu obiect pierde oameni. Chiar și setup-ul Sweepy e descris ca destul de copleșitor ([Common Sense Media](https://www.commonsensemedia.org/app-reviews/sweepy-home-cleaning-schedule)). | Șabloane precompletate din care userul doar șterge, plus întrebări progresive în primele zile („Ai mașină de spălat vase?”). |
| Diferențiere | O clonă de Tody în browser nu dă nimănui un motiv să schimbe aplicația. | Un unghi clar (secțiunea următoare), cu deciziile de produs aliniate la el. |
| Unde e valoarea | Nimeni nu are nevoie de o aplicație pentru vase. Oamenii uită task-urile rare: degivrare, decalcifiere, filtre, calorifere, centrala. | Granularitatea pe obiecte se pune în slujba mentenanței rare, nu a rutinei zilnice. |
| Retenție | Notificările calme cer alt motiv de revenire. | Digest zilnic scurt, plan de tip „ai 20 de minute, fă astea trei” și mod vacanță fără avalanșă de restanțe. |
| Recomandări | Nu e nevoie de ML: medie mobilă a intervalelor, rata de amânări, zilele preferate, durata reală. | Stări distincte salvate din prima (făcut, parțial, sărit, amânat) și un prag minim de igienă pe task-urile critice. |
| Lidl și Carrefour | Nu am găsit un API public. Carrefour vinde online prin [magazinul propriu](https://www.forbes.ro/?p=51622), prin [Bringo și Glovo](https://www.revistabiz.ro/carrefour-romania-integreaza-19-magazine-carrefour-market-in-glovo/) și prin [Trendyol](https://economedia.ro/carrefour-romania-a-devenit-primul-lant-major-de-retail-alimentar-disponibil-pe-trendyol.html). Pentru Lidl Plus există doar [librării neoficiale](https://github.com/Andre0512/lidl-plus), obținute prin reverse engineering, iar login-ul are reCAPTCHA Enterprise. | Fără scraping și fără credențiale Lidl: inventar cu nivel aproximativ, durată învățată din istoric, listă comună și link-uri de căutare spre magazine. |
| Catalog de produse | [Open Products Facts](https://www.data.gouv.fr/datasets/open-products-facts) are API după cod de bare și licență ODbL, care permite uz comercial cu atribuire și share-alike. Baza e însă [mai mică](https://apify.com/ninhothedev/open-products-facts-scraper) decât cele pentru alimente și cosmetice. | Catalog inițial întreținut manual; scanarea codurilor de bare rămâne pentru v3. |
| Multi-user | Clasamentele pot motiva copiii, dar pot tensiona un cuplu. Tody are deja gamificare și FairShare. | Responsabil pe zonă, inclusiv pentru produse, și o balanță de efort opțională. |
| Mobil și login | Pe iOS, web push merge doar pentru aplicația adăugată pe ecranul principal. O aplicație nativă iOS cu login Google trebuie să ofere și un login echivalent, orientat pe confidențialitate. | PWA din prima, cu pasul de instalare inclus în onboarding pe iPhone; magic link pe email; Sign in with Apple la trecerea pe nativ. |
| Monetizare | B2C e greu: concurenții au variante gratuite și abonamente mici. | Dacă e nevoie de venit, nișa B2B mică: gazde de închirieri pe termen scurt și firme mici de curățenie. |

## Unghiul de diferențiere

Diferențierea nu vine din numărul de funcționalități, ci din trei promisiuni: ce uiți, ce se termină și cât timp ai.

**Aplicația calmă pentru ce uiți și pentru produsele care se termină** (3 piloni și o fundație):

| Ce uiți | Ce se termină | Cât timp ai |
| --- | --- | --- |
| Degivrare, decalcifiere | Nivel aproximativ | Plan pe bugetul zilnic |
| Filtre: hotă, AC, apă | Durată învățată | Frecvență adaptată |
| Calorifere, centrala | Listă de cumpărături | Mod musafiri și vacanță |
| *Mentenanța rară, nu vasele* | *Fără API de magazin* | *Statistică simplă, nu ML* |

**Fundație:** notificări calme · limba română · context local · responsabil pe zonă.

Fundația se aplică tuturor pilonilor, iar modul musafiri („vin oaspeții în două ore”) e funcția cel mai ușor de povestit mai departe.

## Funcționalități

Lista acoperă tot ce a fost discutat, în 12 module; faza fiecărei funcționalități se schimbă din coloana Fază. MVP înseamnă ce trebuie să existe la primii useri, v2 vine după ce se vede cum e folosită aplicația, iar v3 doar când și dacă merită.

### Roadmap: 3 faze, 2 porți

v2 și v3 se decid din folosirea reală, nu dinainte.

1. **MVP**, ce trebuie la primii useri: casa din șabloane; recurențe fixe, elastice; plan pe bugetul de timp; digest zilnic, vacanță; gospodărie partajată.
2. Poarta 1, **lansare la primii useri**: observi cum e folosită.
3. **v2**, după ce vezi cum e folosită: frecvențe adaptate; consumabile, cumpărături; responsabil pe zonă; sezoniere, mentenanță; feed iCal, mod musafiri.
4. Poarta 2, **merită continuat?**: pe baza utilizării din v2.
5. **v3**, când și dacă merită: aplicație nativă; cod de bare, OCR bonuri; calendar, vreme, robot; copii și menajeră; AI opțional.

MVP-ul e singura fază fixată dinainte; v2 și v3 rămân ipoteze până când datele de utilizare le confirmă.

### 1. Conturi și gospodării

| Funcționalitate | Fază |
| --- | --- |
| Autentificare cu Google (OAuth 2.0 / OpenID Connect) | MVP |
| Un user poate face parte din mai multe gospodării (casa proprie, casa părinților), chiar dacă interfața pornește cu una singură | MVP |
| Invitații prin link, cod QR sau email, cu expirare și revocare | MVP |
| Roluri de bază (owner, membru), părăsirea gospodăriei, eliminarea unui membru și transferul de ownership | MVP |
| Preferințe per membru: ora digestului, zilele disponibile, limba | MVP |
| Magic link pe email pentru cine nu vrea cont Google | v2 |
| Roluri cu acces limitat: copil și menajeră sau invitat | v3 |
| Sign in with Apple, la trecerea pe aplicație nativă iOS | v3 |

### 2. Modelarea casei

| Funcționalitate | Fază |
| --- | --- |
| Onboarding din șabloane (garsonieră, apartament cu 2–3 camere, casă) cu totul precompletat; userul doar șterge ce nu are | MVP |
| Tipuri de camere cu seturi implicite de task-uri: bucătărie, baie, dormitor, living, hol, balcon, birou, cameră de copil, cămară | MVP |
| Obiecte și aparate per cameră, fiecare cu task-urile lui: frigider, congelator, cuptor, aragaz, hotă, microunde, mașină de spălat rufe sau vase, expresor, fierbător, AC, calorifere, geamuri, perdele, saltea | MVP |
| Categorii de acțiune: aspirat, mop, praf, șters suprafețe, dezinfectat, geamuri, degivrare, decalcifiere, schimbat filtre, spălat textile | MVP |
| Pauză pe cameră sau obiect (camera de oaspeți nefolosită, balconul iarna) | v2 |
| Atribute ale gospodăriei care ajustează frecvențele implicite: animale, copii mici, tipul pardoselii, numărul de persoane | v2 |
| Etaje și spații exterioare (curte, garaj, terasă) | v2 |
| Plan vizual simplu: camerele ca dale colorate de la verde la roșu, după cât de la zi sunt | v2 |
| Duplicare și editare în bloc pentru camere și obiecte | v2 |

### 3. Task-uri și recurență

| Funcționalitate | Fază |
| --- | --- |
| Două tipuri de recurență, ambele în model din prima zi: fixă pe calendar (în fiecare luni, pe 1 ale lunii) și elastică (la X zile după ultima execuție) | MVP |
| Frecvență, durată estimată și efort implicite pentru fiecare task din bibliotecă, toate editabile | MVP |
| Task-uri unice, ad-hoc („pată de vin pe canapea”) | MVP |
| Nivel de notificare per task (niciodată, doar în digest, push la termen), cu valori implicite per tip de obiect | MVP |
| Importanță și prag minim de igienă, sub care adaptarea nu coboară frecvența | v2 |
| Task-uri sezoniere: geamuri primăvara și toamna, curățenia de Paște, calorifere înainte de sezonul de încălzire, AC înainte de vară | v2 |
| Mentenanță dincolo de curățenie: filtre (hotă, AC, cană filtrantă), decalcifiere, baterii la detectorul de fum, verificarea periodică a centralei | v2 |
| Sub-pași și instrucțiuni scurte per task | v2 |
| Ordine logică într-o sesiune: praf înainte de aspirat, aspirat înainte de mop | v2 |
| Produsele și ustensilele necesare fiecărui task | v2 |

### 4. Marcare și feedback

| Funcționalitate | Fază |
| --- | --- |
| Bifare dintr-un tap și bifare în bloc („toată bucătăria e gata”) | MVP |
| Stări distincte: făcut, făcut parțial, sărit („nu era nevoie”), amânat | MVP |
| Marcare retroactivă („am făcut ieri”), undo și cine a făcut task-ul | MVP |
| Cronometru opțional pentru durata reală | v2 |
| Notă sau poză la finalizare (util pentru menajeră sau închirieri) | v3 |

### 5. Planificare și recomandări

| Funcționalitate | Fază |
| --- | --- |
| Buget de timp per zi sau săptămână, per membru (de exemplu 20 de minute în zilele lucrătoare și 90 sâmbăta) | MVP |
| Plan zilnic generat automat care încape în buget, prioritizat după întârzierea relativă înmulțită cu importanța | MVP |
| Mod vacanță: pauză și reluare fără avalanșă de restanțe | MVP |
| Mod recuperare: când s-au strâns multe restanțe, le eșalonează realist pe câteva zile | v2 |
| Sugestii de ajustare a frecvenței din intervalele reale și din skip-uri, aplicate doar cu confirmare | v2 |
| Învățarea zilelor și orelor preferate și a duratei reale per task | v2 |
| Mod sesiune: „am 30 de minute acum” → listă ordonată, cu cronometru | v2 |
| Mod musafiri: „vin oaspeții în 2 ore” → doar ce se vede, în ordinea impactului | v2 |
| Planificare care ține cont de calendarul personal (free/busy din Google Calendar) | v3 |
| Sugestii în funcție de vreme (geamuri când e senin și uscat) | v3 |

### 6. Multi-user și echitate

| Funcționalitate | Fază |
| --- | --- |
| Atribuire către o persoană sau într-un pool comun din care oricine își asumă task-ul | MVP |
| Atribuire automată: rotație, „cine a făcut cel mai puțin”, preferințe învățate | v2 |
| Responsabil pe zonă, inclusiv pentru produsele din zona respectivă | v2 |
| Balanța de efort (minute × dificultate) pe ultimele 30 de zile, afișată în procente, opțională | v2 |
| Cereri de preluare sau schimb („poți lua tu azi aspiratul?”) | v2 |
| Feed de activitate și un „mulțumesc” dintr-un tap, fără chat | v2 |
| Puncte și recompense pentru copii, cu aprobare de la părinte | v3 |
| Checklist per vizită pentru menajeră, cu confirmare | v3 |

### 7. Calendar

| Funcționalitate | Fază |
| --- | --- |
| Calendar în aplicație (zi, săptămână, lună) cu task-urile planificate | MVP |
| Feed iCal (ICS) per user, la care te abonezi din Google, Apple sau Outlook Calendar; mult mai simplu decât scrierea prin API | v2 |
| Sincronizare bidirecțională cu Google Calendar | v3 |

### 8. Notificări calme

| Funcționalitate | Fază |
| --- | --- |
| Un singur digest zilnic, la ora aleasă, prin web push sau email | MVP |
| Ore de liniște și un plafon de notificări pe zi, impus de sistem | MVP |
| Amânare direct din notificare | v2 |
| Rezumat săptămânal, duminică seara | v2 |
| Escaladare doar pentru task-urile critice depășite cu mult | v2 |
| Alertele de produse incluse în digest, nu trimise separat | v2 |
| Push nativ pe mobil | v3 |

### 9. Produse și consumabile

| Funcționalitate | Fază |
| --- | --- |
| Inventar per gospodărie: nume, brand, categorie, magazin preferat, nivel aproximativ (plin, jumătate, aproape gol) | v2 |
| Legătura dintre produse și task-urile care le folosesc | v2 |
| Predicția epuizării din istoric (cumpărat → terminat → durată medie), cu avertizare înainte să se termine | v2 |
| Listă de cumpărături comună, cu adăugare automată la nivel scăzut | v2 |
| Link de căutare per magazin, dintr-un template de URL configurabil, fără API | v2 |
| Catalog inițial cu produsele uzuale de pe piața din România, întreținut manual | v2 |
| Avertismente de incompatibilitate între produse (clor cu acizi sau cu amoniac) | v2 |
| Consum estimat per execuție de task, pentru predicții mai precise | v3 |
| Scanare de cod de bare cu lookup în Open Products Facts | v3 |
| Poză de bon fiscal → OCR → reaprovizionare automată, indiferent de magazin | v3 |
| Note de preț per magazin, introduse de user | v3 |

### 10. Istoric și statistici

| Funcționalitate | Fază |
| --- | --- |
| Istoric per task, cameră și persoană | MVP |
| Scor de „prospețime” per cameră și pentru toată casa | v2 |
| Timp investit pe săptămână și pe lună, per persoană | v2 |
| Consistență măsurată pe săptămâni, nu streak-uri zilnice care pedepsesc o zi ratată | v2 |
| Recap lunar | v3 |

### 11. Conținut

| Funcționalitate | Fază |
| --- | --- |
| Bibliotecă de task-uri implicite în română și engleză, cu frecvență, durată și efort; asta e produsul mai mult decât codul | MVP |
| Ghiduri scurte per task (decalcifiere, cuptor, mașina de spălat) | v2 |
| Checklist-uri pentru evenimente: curățenia de Paște, mutare, după renovare, predarea unei chirii | v2 |

### 12. Platformă și date

| Funcționalitate | Fază |
| --- | --- |
| PWA instalabil, mobile-first, cu i18n RO/EN din prima | MVP |
| Fus orar per gospodărie (altfel recurențele și schimbarea orei produc erori) | MVP |
| GDPR: export de date, ștergerea contului și reguli clare pentru datele comune când pleacă un membru | MVP |
| Bifare offline, cu sincronizare ulterioară | v2 |
| Dark mode și accesibilitate (contrast, butoane mari) | v2 |
| Jurnal de audit (cine a modificat ce) | v2 |
| Aplicație nativă (de exemplu Capacitor peste același cod Vue), cu widget-uri și shortcut-uri | v3 |
| Etichete NFC sau QR pe aparate, pentru bifare instantă | v3 |
| Integrare cu robotul de aspirat prin Home Assistant, pentru bifare automată | v3 |
| Creare de task-uri din text liber sau din poza unei camere, cu AI; opțional, nu nucleu | v3 |

## Ipoteze și întrebări deschise

Documentul pornește de la câteva ipoteze; fiecare se bifează când e confirmată sau înlocuită.

- [ ] Scopul proiectului: personal sau de portofoliu, ori produs cu venit; de răspuns depinde cât contează monetizarea.
- [x] ~~Publicul: toate tipurile de gospodării, adică cupluri și colegi de apartament, dar și familii cu copii.~~
- [ ] Numele aplicației; titlul documentului este un nume de lucru.
- [ ] Limbile la lansare: română și engleză (ipoteza de lucru).
- [ ] Criteriul de trecere de la MVP la v2.

## Surse

Paginile din care provin faptele despre concurență și integrări, consultate la data documentului.

- [Tody – App Store](https://apps.apple.com/us/app/-/id595339588)
- [Tody – prezentare Network1 Consulting](https://network1consulting.com/tuesday-tip-manage-household-chores-with-tody/)
- [Sweepy – App Store](https://apps.apple.com/app/id1498897320)
- [Sweepy – recenzie Apartment Therapy](https://www.apartmenttherapy.com/sweepy-cleaning-app-review-37027260)
- [Sweepy – recenzie Common Sense Media](https://www.commonsensemedia.org/app-reviews/sweepy-home-cleaning-schedule)
- [Grocy v2.5.0 – note de lansare](https://newreleases.io/project/github/grocy/grocy/release/v2.5.0)
- [Grocy v3.2.0 – note de lansare](https://newreleases.io/project/github/linuxserver/docker-grocy/release/v3.2.0-ls139)
- [OurHome și Home Routines – Molly Maid](https://mollymaid.ca/?p=7132)
- [Scrubio – App Store](https://apps.apple.com/us/app/scrubio/id6746446235)
- [Platformă românească de servicii de curățenie – StartupCafe](https://startupcafe.ro/?p=11253)
- [Lidl Plus, client neoficial – GitHub](https://github.com/Andre0512/lidl-plus)
- [iLidl, client neoficial – PyPI](https://pypi.org/project/ilidl/)
- [Magazinul online Carrefour – Forbes România](https://www.forbes.ro/?p=51622)
- [Carrefour în Glovo și Bringo – Revista Biz](https://www.revistabiz.ro/carrefour-romania-integreaza-19-magazine-carrefour-market-in-glovo/)
- [Carrefour pe Trendyol – Economedia](https://economedia.ro/carrefour-romania-a-devenit-primul-lant-major-de-retail-alimentar-disponibil-pe-trendyol.html)
- [Open Products Facts – data.gouv.fr](https://www.data.gouv.fr/datasets/open-products-facts)
- [Open Products Facts – acoperire comparată, Apify](https://apify.com/ninhothedev/open-products-facts-scraper)
