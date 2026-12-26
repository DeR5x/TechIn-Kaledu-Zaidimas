# 🌟 Pavogta žvaigždė

Kalėdinis 3D naršyklės žaidimas, sukurtas **TECHIN Kalėdų vibe coding 2026** iššūkiui.

### ▶️ [Žaisti dabar: der5x.github.io/TechIn-Kaledu-Zaidimas](https://der5x.github.io/TechIn-Kaledu-Zaidimas/)

Veikia kompiuteryje ir telefone, nieko diegti nereikia.

![Pagrindinis meniu](docs/ekranai/meniu.jpg)

Grinčas sudaužė kelrodę žvaigždę į dvylika šukių ir išbarstė jas po šiaurę. Tu esi mažiausias Kalėdų Senelio dirbtuvių elfas ir turi surinkti visas šukes, kol Kūčių laikrodis neišmušė vidurnakčio. Kiekviena rasta šukė parodo atsiminimą, kurį išsaugojo žvaigždė. Surinkęs visus, sužinosi, ką Kalėdų Senelis padarė prieš 50 metų ir kodėl Grinčas taip nekenčia Kalėdų.

| | |
|---|---|
| ![Pirmuoju asmeniu](docs/ekranai/pirmuoju-asmeniu.jpg) | ![Kalėdų Senelio trobelė](docs/ekranai/trobele-pirmuoju-asmeniu.jpg) |
| ![Užšalęs ežeras](docs/ekranai/ezeras-pirmuoju-asmeniu.jpg) | ![Ledo tiltai](docs/ekranai/tiltai-pirmuoju-asmeniu.jpg) |
| ![Užburtas miškas](docs/ekranai/miskas-pirmuoju-asmeniu.jpg) | ![Grinčo ola](docs/ekranai/ola-pirmuoju-asmeniu.jpg) |
| ![Įžanga](docs/ekranai/izanga.jpg) | ![Pabaiga](docs/ekranai/pabaiga.jpg) |

## ✨ Kas yra žaidime

- **Istorija su paslaptimi:** kino įžanga, kurioje žvaigždė sudūžta į 12 šukių. Toliau seka 12 atsiminimų, kurie po truputį atskleidžia Kalėdų Senelio paslaptį, ir dvi skirtingos pabaigos (spėjai arba nespėjai).
- **5 zonos su skirtingomis mechanikomis:** dirbtuvės, Užšalęs ežeras (slydimas), Užburtas eglių miškas (tamsa ir šešėliai), Griūvantys ledo tiltai (galvosūkis) ir Grinčo ola (viskas kartu).
- **Grinčo trukdžiai:** po vieną kiekvieną dieną, kiekvienas atskirame faile ir atskirame commit'e (žr. lentelę žemiau).
- **Žaidimas pirmuoju asmeniu (3D):** vaikštai elfo akimis tarp rąstų tvorų, eglių ir olos uolų. Matai savo pirštines, o tamsoje – žibintą. Viršuje rodomas minižemėlapis.
- **3D variklis (Three.js):** tikri 3D eglių ir uolų modeliai su sniegu, kuris gula tik ant viršutinių paviršių. Filmų spalvų tonavimas (ACES), švytėjimas (bloom), blizgantis sniegas, veidrodinis ledas ir vanduo, šešėliai, žvaigždėtas dangus su mėnuliu, šiaurės pašvaiste ir kalnais, kino scenos.
- **Pilnas žaidimo apvalkalas:** pagrindinis meniu, nustatymai, pauzės meniu ir automatinis išsaugojimas („Tęsti“). Sąsaja vientiso stiliaus: stiklinės plokštės, pranešimai su ikonomis, šukių lizdai ir laikrodžio žiedas viršuje, dialogai su kalbėtojo portretu, klavišų užuominos.
- **Garsai ir muzika:** viskas sugeneruota naršyklėje, be jokių atsisiųstų failų.
- **Kokybės patikra:** `tools/check-levels.js` įrodo, kad visas zonas įmanoma įveikti – kartu su Grinčo trukdžiais (plono ledo laukais, rakto dalimis, sniego seniais ir užburtomis eglėmis).

## ▶️ Kaip paleisti

- **Internete:** https://der5x.github.io/TechIn-Kaledu-Zaidimas/
- **Savo kompiuteryje:**
  1. Nusiklonuok repozitoriją:
     ```bash
     git clone https://github.com/DeR5x/TechIn-Kaledu-Zaidimas.git
     ```
  2. Atidaryk failą `index.html` naršyklėje (Chrome, Firefox, Edge arba Safari). Serverio nereikia, o žaidimas veikia ir be interneto.

## 🎮 Valdymas

| Veiksmas | Klaviatūra | Pelė / telefonas |
|---|---|---|
| Eiti | ▲ / W – pirmyn, ▼ / S – atgal | ▲ ▼ arba braukti ↑ ↓ (laikant pirštą – eina toliau) |
| Pasisukti (galima ir einant) | ◀ ▶ / A D | ◀ ▶ arba braukti ← → |
| Žingsnis į šoną | Shift + ◀ ▶ | – |
| Kalbėti / tęsti dialogą / daužyti ledą (užšalus) / padėti ar paimti dovaną | Tarpas, Enter arba E | A arba bakstelėti ekraną |
| Meniu | Rodyklės + Enter, Esc – atgal | Spausti meniu punktą |
| Pauzė (tęsti, nustatymai, išsaugoti) | P arba Esc | II |
| Praleisti įžangą | Esc | II |
| Pradėti zoną iš naujo (−10 min) | R | R |
| Garsas įjungti / išjungti | M | ♪ |

## ⚙️ Meniu, nustatymai ir išsaugojimas

- **Pagrindinis meniu** rodomas 3D scenoje: dirbtuvės su stogu, langais, kaminu ir rogėmis, žvaigždės bokštas su besisukančiomis šukėmis, šiaurės pašvaistė ir Ledinis kalnas su šviečiančiu langeliu.
- **Nustatymai:** garsai, muzika, grafikos kokybė (žema – be šešėlių, silpnesniems telefonams) ir sunkumas:

  | Sunkumas | Laikas | Bauda |
  |---|---|---|
  | Lengvas | 1 žaidimo min = 2 s | 10 min |
  | Normalus | 1 žaidimo min = 1,5 s | 15 min |
  | Sunkus | 1 žaidimo min = 1,1 s | 20 min |

- **Išsaugojimas:** žaidimas išsaugomas kiekvienos zonos pradžioje. Meniu gali spausti „Tęsti“, o pauzėje – „Išsaugoti ir išeiti į meniu“. Nustatymai įsimenami.
- **Kaip žaisti** ir **Grinčo trukdžiai** – meniu puslapiai su taisyklėmis ir visų įgyvendintų trukdžių sąrašu.

## 🗺️ Kaip žaisti

- Kelionė prasideda **Kalėdų Senelio dirbtuvėse**. Pasikalbėk su Seneliu, ir atsidarys vartai.
- Laikrodis pradeda tiksėti nuo **Kūčių 18:00**. Visas šukes reikia sunešti iki **24:00**. Kol skaitai dialogus arba esi pauzėje, laikas stovi.
- Kiekvienoje zonoje yra 3 šukės. Kol jų nesurinkai, zonos vartai lieka užrakinti.
- Įkritęs į vandenį, pagautas šešėlio ar pataikytas varveklio, grįši į zonos pradžią ir gausi baudą (pagal sunkumą). Šukės, kurias jau surinkai, lieka tavo.

| Zona | Kas ypatinga |
|---|---|
| Kalėdų Senelio dirbtuvės | Pradžia, pokalbis su Kalėdų Seneliu |
| Užšalęs ežeras | Ant ledo slysti, kol į ką nors atsitrenki. Įslydęs į properšą, įkrisi |
| Užburtas eglių miškas | Tamsu, matai tik tiek, kiek apšviečia žibintas. Šešėliai saugo takus |
| Griūvantys ledo tiltai | Tiltas lūžta, kai nuo jo nulipi. Reikia rasti vienintelį teisingą kelią |
| Grinčo ola | Viskas kartu: ledas, tiltai, tamsa ir šešėliai. Gale stovi žvaigždės altorius |

## 😈 Grinčo trukdžiai

Nuo gruodžio 2 iki 22 d. kiekvieną rytą Grinčas „įmeta“ naują trukdį. Kiekvienas trukdis yra atskiras failas aplanke `js/disruptions/` ir atskiras commit'as. Kiekvienas turi ir 2D, ir 3D vaizdą.

| Diena | Trukdis | Ką pakeitė žaidime | Būsena |
|---|---|---|---|
| 1 | Pradinė versija | Istorija, 5 zonos, 12 šukių, laikrodis, garsai | ✅ |
| 2 | Klampios pusnys | Po kiekvieną zoną išbarstytos pusnys (pavienės ir ilgesnės, bent per 2 langelius viena nuo kitos): jose elfas juda dvigubai lėčiau ir klimpsta, o šešėliai – ne | ✅ |
| 3 | Varvekliai | Priartėjus varveklis sudreba, ant žemės atsiranda šešėlis, ir po sekundės jis nukrenta. Pataikius: bauda ir grįžimas į zonos pradžią | ✅ |
| 4 | Anglių lietus | Kas 10–15 s netoli elfo nukrenta žėruojanti anglis (iš anksto matyti jos šešėlis). Ji sudūžta, ir juodi dūmai ~3 s užtemdo ekraną, o šešėliai ir varvekliai tuo metu veikia toliau | ✅ |
| 5 | Apversti ženklai | Ant kelių stovi apsukti ženklai. Palietus ženklą, 5 s kairė tampa dešine, o dešinė – kaire (rodomas laikmatis) | ✅ |
| 6 | Užrakinti vartai | Grinčas užkabino žalią spyną su grandinėmis ant visų vartų. Kiekvienoje zonoje reikia surasti 3 auksines rakto dalis (galvutę, liemenį, barzdelę), ir tik tada vartai atsidaro. Dalys padėtos ant įrodyto sprendimo kelio, rodomos minižemėlapyje ir lizduose po šukių juosta | ✅ |
| 7 | Lūžtantis ledas | Grinčas palieka pėdsakus ant ledo. Dirbtuvių kieme, ežere, miške ir ant tiltų salos atsirado plono, įtrūkinėjusio ledo laukai: saugu eiti tik žaliais švytinčiais Grinčo pėdsakais, o kitur ledas su traškesiu lūžta ir elfas įkrenta į vandenį. Ant ežero pėdsakai dar ir sustabdo slydimą | ✅ |
| 8 | Netikros šukės | Grinčas sumaišė šukes: kiekvienoje zonoje padėta po vieną netikrą (ir minižemėlapyje ji mirksi kaip tikra). Akylas elfas pastebės, kad ji sukasi į kitą pusę ir viduje blyksi žalia šviesa. Paimta netikra šukė su dūmais pavirsta anglimi (−5 min), o šalia pasirodo Grinčo raštelis su užuomina apie tai, kas nutiko prieš 50 metų (iš viso 5 rašteliai) | ✅ |
| 9 | Pūga | Lauko zonose kas 16–24 s užeina pūga: 2 s įspėjimas (iš kur pučia – rodyklė elfo atžvilgiu), tada 4 s viskas pabąla, o vėjas stumia elfą pavėjui. Prieš vėją eiti lėčiau. Už sienos, eglės ar pusnyje – užuovėja. Vėjas niekada nestumia ant ledo, tiltų ar į vandenį | ✅ |
| 10 | Žalias rūkas | Po zonas lėtai plaukioja Grinčo rūko debesys (iš toli matyti kaip žalsvi kamuoliai, praeina ir pro sienas). Patekus į rūką matyti tik pora langelių, viskas nusidažo žaliai, o minižemėlapis rodo tik triukšmą. Rūke kartais sukikena Grinčas | ✅ |
| 11 | Šikšnosparniai | Miške ir oloje ant šakų bei uolų kabo miegantys šikšnosparniai (žibinto šviesoje matyti violetinis švytėjimas). Priėjus visai arti, jie spygaudami apspinta elfą ir 5 s uždengia žibintą: matyti tik kelis žingsnius, o šešėliai juda toliau. Į savo vietą pulkas grįžta po 25 s | ✅ |
| 12 | Ledo kerai | Ant sniego švyti mėlyni Grinčo kerų ženklai (matyti ir minižemėlapyje). Užlipus ant ženklo, elfas 3,5 s užšąla ledo luite: negali nei eiti, nei pasisukti. Kiekvienas Enter / A paspaudimas įskelia ledą ir sutrumpina laiką, o šešėliai tuo metu juda toliau. Panaudotas ženklas 12 s ilsisi | ✅ |
| 13 | Sniego seniai sargai | Prie svarbių takų stovi sniego seniai su žaliais šalikais. Jie dairosi į skirtingas puses ir kartais užsimerkia, o kur žiūri, ant sniego šviečia oranžinis matymo takas (iki 5 langelių, matyti ir minižemėlapyje). Pastebėjęs elfą, senis sušunka „!“ ir sviedžia gniūžtę: spėjai pasitraukti – prašovė, pataikė – sniegas aplimpa ekraną, elfas atstumiamas ir praranda 3 min | ✅ |
| 14 | Pikti pingvinai | Ežere ir oloje pingvinai greitai čiuožia pilvu savo juostomis pirmyn ir atgal, o dirbtuvių kieme krypuoja lėčiau (matyti minižemėlapyje). Juostos gale jie trumpam sustoja ir apsisuka – tada geriausia proga perbėgti. Atsitrenkęs pingvinas partrenkia elfą: −3 min ir 1,5 s svaigsta galva (žvaigždutės, judėti negalima) | ✅ |
| 15 | Grinčo juokas | Kas 22–32 s danguje iškyla didelis žalias Grinčo veidas ir kvatoja 3,5 s. Prieš tai 1,6 s girdėti kikenimas ir rodoma „Ššš…“. Kol jis juokiasi – nejudėk: žengęs bent žingsnį, prarasi 3 min (dirbtuvėse – be baudos). Pasisukti vietoje galima, o slydimas ledu ir vėjo ar gniūžtės pastūmimai nesiskaito | ✅ |
| 16 | Užburtos eglės | Dirbtuvėse ir miške tarp eglių stovi užburtos – su švytinčiomis violetinėmis akimis. Kol į jas žiūri, jos sustingsta, bet vos nusisuki – girgždėdamos slenka artyn (ne toliau kaip per 2 langelius nuo savo vietos). Greta esanti ir nematoma eglė sugriebia šakomis: bauda ir grįžimas į zonos pradžią. Ilgai žiūrima eglė atsitraukia, todėl kelio neužtveria | ✅ |
| 17 | Sugadintos dovanos | Kiekvienos zonos pradžioje Grinčas įbruka elfui dovaną, kurią reikia nunešti iki vartų (oloje – iki altoriaus). Kas 6 s į ją prisirenka anglių: dovana sunkėja (iki 6 lygių), o kiekvienas žingsnis lėtėja iki beveik dvigubai (juosta viršuje). Enter padeda dovaną ant sniego – be jos eini greitai, o padėta ji nebesunkėja. Bet be dovanos vartai neatsidaro, todėl prieš išeinant ją reikia pasiimti | ✅ |
| 18 | Lavina | Nuo kalno (žemėlapio viršaus) kartu su sniegu rieda dideli stikliniai eglutės žaisliukai. Prieš pasirodant žaisliukui girdėti dundesys. Atsitrenkę į sieną ar eglę, jie atšoka į šonus, o įriedėję į vandenį – nuskęsta. Elfas turi 3 gyvybes (širdelės viršuje): pataikęs žaisliukas sudūžta ir atima vieną, o netekus visų – bauda ir grįžimas į zonos pradžią | ✅ |
| 19 | Grinčo šuo | Šuo su žaliu antkakliu seka elfo pėdsakais. Kol eini, jis lieka per 5 langelius iš paskos, o stovint vietoje – artėja ir urzgia. Priėjęs pagriebia batą ir nubėga į netolimą (tikrai pasiekiamą) vietą: ten numeta batą ir sėdi šalia vizgindamas uodegą. Be bato kiekvienas žingsnis 1,6 karto lėtesnis, kol neužlipi ant bato | ✅ |
| 20 | Pagreitintas laikrodis | Grinčas užbūrė laikrodį, todėl zonose Kūčių laikas bėga dvigubai greičiau. Kiekvienoje zonoje kažkur stovi drebantis žadintuvas (vieta visada pasiekiama), o jo tiksėjimas girdisi vis garsiau artėjant. Priėjus ir paspaudus Enter atsidaro jo langelis: laikrodis pataisomas visam žaidimui, o viduje – 1976 m. nuotrauka, kurioje Kalėdų Senelis ir Grinčas dar draugai | ✅ |
| 21 | Pavogta šukė | Kiekvienoje zonoje pirmą rastą šukę pagriebia gobtuvu apsigaubęs šešėlis ir bėga tolyn (tik ten, kur elfas gali nueiti). Kol šukė pas jį, vartai ir altorius užrakinti. Šešėlis šiek tiek lėtesnis už elfą ir po kelių sekundžių pavargsta. Pasivijus gobtuvas nukrenta – tai elfas, kuris šnabžda: „Kalėdų Senelis liepė jos neatiduoti.“ Po pokalbio jis grąžina šukę | ✅ |
| 22 | Finalinė kova | Oloje pats Grinčas saugo paskutinę šukę žaliame narve. Priartėjus jis puola ankstesniais triukais: krečia varveklius (raudonas ratas rodo, kur kris), mėto anglis, paleidžia žalią rūką ir siunčia savo šunį. Pataikymas kainuoja 5 min ir atstumia elfą. Grinčo nugalėti neįmanoma: reikia prieiti ir Enter paduoti jam seną nuotrauką iš 20 dienos laikrodžio. Tada Grinčas nuleidžia rankas, šalia šukės atsiveria dėžutė su jo laišku Kalėdų Seneliui, o šukę galima paimti | ✅ |
| 23 | – | – | ⏳ |

## 🧊 3D variklis

- **Pirmuoju asmeniu** kamera yra elfo akių aukštyje. Posūkiai valdomi spyruokle (greiti, bet be trūkčiojimo) su lengvu pasvirimu, žingsniai siūbuoja, atsitrenkus į sieną kamera „stuktelėja“, slystant vaizdas praplatėja, o pusnyje kamera nusileidžia (elfas klimpsta).
- **Judėjimas:** pasisukti galima ir einant. Trumpi paspaudimai judant neprapuola (įvykdomi iškart po žingsnio). Shift + ◀ ▶ – žingsnis į šoną. Telefone valdoma braukimais. Žingsnių garsas priklauso nuo paviršiaus: sniegas girgžda, ledas skamba, tiltų lentos dunda, olos akmuo – tylus. Sienos aukštesnės už akis, todėl miškas ir ola tampa tikru labirintu. Minižemėlapis tamsiose zonose rodo tik tai, ką jau ištyrinėjai.
- Danguje matyti žvaigždės, mėnulis ir šiaurės pašvaistė, horizonte – kalnai, o tarp jų – Ledinis kalnas su šviečiančiu langeliu.
- Kiekvienas langelis turi savo 3D modelį: sniegas, blizgus ledas su įtrūkimais, banguojantis vanduo, tiltai su virvėmis, eglės su sniegu ir žaisliukais, rąstų tvoros, akmenys, samanotos uolos, olos kolonos su šviečiančiais kristalais.
- Elfas turi rankas, dryžuotas kojines, riestanosius batus, veidą ir ilgą kepurę su varpeliu. Einant jis mosuoja rankomis ir kojomis, o tamsiose zonose neša žibintą.
- Kalėdų Senelis su akiniais, barzda ir dovanų maišu mojuoja, kol su juo pasikalbi. Grinčo šešėliai turi žalias akis, nagus ir dūmų uodegą.
- Šukės yra kristalų sankaupos su šviesos stulpu. Vartai – akmeninė arka su girlianda ir užrakintomis durimis. Altorių juosia 12 kristalų, kurie užsidega pagal surinktas šukes.
- Kino scenos (`js/cinematic3d.js`):
  - įžangoje žvaigždė užgęsta ir sudūžta, atsiranda žali pėdsakai ir raštelis ant durų;
  - pabaigoje šukės sugrįžta, Senelis ateina su neatplėštu laišku, spindulys pasiekia Ledinio kalno langelį ir pasipila fejerverkai.
- **Optimizacija:**
  - pasikartojantys daiktai piešiami per InstancedMesh, todėl šimtai detalių – vos kelios dešimtys piešimo komandų;
  - automatinė raiška: jei kadrų mažiau nei 40/s, raiška sumažinama, o kai vėl sklandu – grąžinama;
  - žemos kokybės režimas išjungia šešėlius ir sumažina snaigių kiekį;
  - vanduo animuojamas tik zonose, kur jis yra.
- Žaidimo logika (langelių tinklelis) atskirta nuo piešimo. Jei naršyklė nepalaiko WebGL, žaidimas automatiškai rodomas paprastu 2D vaizdu.

## 🧱 Projekto struktūra

```
index.html               puslapis ir skriptų sąrašas
css/style.css            išvaizda ir lietimo mygtukai
js/story.js              visi tekstai: įžanga, dialogai, atsiminimai, pabaigos
js/levels.js             zonų žemėlapiai (simbolių paaiškinimas – failo viršuje)
js/audio.js              sintezuoti garsai ir muzika (Web Audio API)
js/disruptions.js        Grinčo trukdžių sistema (kabliukai)
js/disruptions/          po vieną failą kiekvienam trukdžiui (_sablonas.js – pavyzdys)
js/game.js               žaidimo variklis: judėjimas, zonos, meniu, išsaugojimas, 2D piešimas
js/models3d.js           3D modeliai: elfas, Senelis, šešėliai, eglės, sienos, vartai, altorius...
js/assets3d.js           įdėti tikri 3D modeliai (eglės, uolos) ir jų tekstūros – sugeneruota
js/render3d.js           3D variklis (Three.js): scena, kamera, šviesos, zonų statyba
js/cinematic3d.js        3D kino scenos: meniu fonas, įžanga, pabaigos
js/vendor/three.min.js   Three.js r128 biblioteka (MIT licencija)
js/vendor/postprocessing/  Three.js vaizdo efektai: bloom, tonavimas (MIT licencija)
tools/check-levels.js    patikra, ar visas zonas įmanoma įveikti
tools/build-assets.py    glTF modelius paverčia js/assets3d.js failu
docs/ekranai/            ekrano nuotraukos šiam README
```

### Kaip pridėti naują trukdį

1. Nukopijuok `js/disruptions/_sablonas.js`, pavyzdžiui į `js/disruptions/diena06-pavadinimas.js`.
2. Užpildyk `day`, `id`, `name`, `description` ir įrašyk logiką. Gali naudoti funkcijas `init`, `levelStart`, `update`, `modifyInput`, `stepTime`, `drawWorld`, `drawScreen`, `drawOverlay`, `onShard`, `onFall`, `onCaught` ir `onWin`. 3D vaizdui skirtos `scene3d`, `tile3d` ir `fog3d` (žr. `js/disruptions.js`). Būsenos juostą ekrano viršuje dėk per `game.ui.slot(aukštis)`, kad ji neužliptų ant kitų, o elfą saugiai pastumti gali `game.api.nudge(dx, dy)`.
3. Pridėk `<script>` eilutę į `index.html` po komentaru „Grinčo trukdžiai“.
4. Patikrink, ar nieko nesugadinai (žr. žemiau), ir padaryk commit'ą, pvz. `git commit -m "Diena 6: Pavadinimas"`.

## ✅ Patikra

Jei kompiuteryje yra [Node.js](https://nodejs.org), gali patikrinti, ar visas zonas vis dar įmanoma įveikti:

```bash
node tools/check-levels.js
```

Skriptas kiekvienai zonai suranda sprendimą (pagal tas pačias ledo, vandens ir tiltų taisykles kaip žaidime) ir patikrina, ar iš viso yra 12 šukių. Trukdžiai, kurie keičia žemėlapį (`transformRows`) ar turi savo neperžengiamų langelių (`solid`), tikrinami kartu.

## 🎨 Turinys ir autorių teisės

2D grafika sukurta kodu (Canvas 2D). 3D veikėjai ir daiktai (elfas, Senelis, Grinčas, sniego seniai, dovanos...) sudėlioti iš Three.js primityvų. Garsai ir muzika sugeneruoti naršyklėje (Web Audio API).

Trečiųjų šalių dalys:

- **Eglių ir uolų 3D modeliai su tekstūromis:** [Quaternius](https://quaternius.com) „Stylized Nature MegaKit“, licencija [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (laisvai naudojama, be apribojimų). Modeliai suspausti ir įdėti į `js/assets3d.js`, todėl žaidimas veikia ir atidarius `index.html` tiesiai iš disko. Failą perkurti galima taip: `python3 tools/build-assets.py <kelias>/glTF` (reikia Pillow).
- **[Three.js](https://github.com/mrdoob/three.js)** biblioteka ir jos vaizdo efektų failai (`js/vendor/postprocessing/`), MIT licencija (`js/vendor/THREE-LICENSE.txt`).

Viskas įdėta į repozitoriją, todėl žaidimas veikia ir be interneto. Istorija ir atsiminimai sukurti šiam žaidimui pagal iššūkio pradinį siužetą.

## 👤 Autorius

**DeR5x** – žaidimas sukurtas su DI įrankiais (vibe coding).
