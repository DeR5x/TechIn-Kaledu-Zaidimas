# 🌟 Pavogta žvaigždė

Kalėdinis naršyklės žaidimas, sukurtas **TECHIN Kalėdų vibe coding 2026** iššūkiui.

Grinčas sudaužė kelrodę žvaigždę į dvylika šukių ir išbarstė jas po šiaurę. Tu esi mažiausias Kalėdų Senelio dirbtuvių elfas ir turi surinkti visas šukes, kol Kūčių laikrodis neišmušė vidurnakčio. Kiekviena rasta šukė parodo atsiminimą, kurį išsaugojo žvaigždė. Surinkęs visus, sužinosi, ką Kalėdų Senelis padarė prieš 50 metų.

## ▶️ Kaip paleisti

Nieko diegti nereikia.

1. Atsisiųsk arba nusiklonuok repozitoriją:
   ```bash
   git clone https://github.com/DeR5x/TechIn-Kaledu-Zaidimas.git
   ```
2. Atidaryk failą `index.html` naršyklėje (Chrome, Firefox, Edge arba Safari).

Žaisti galima ir internete per **GitHub Pages**: repozitorijoje *Settings → Pages → Branch: `main`, folder `/ (root)`*. Po minutės žaidimas veiks adresu https://der5x.github.io/TechIn-Kaledu-Zaidimas/.

## 🎮 Valdymas

| Veiksmas | Klaviatūra | Telefonas |
|---|---|---|
| Eiti | Rodyklės arba W A S D | ▲ ◀ ▶ ▼ |
| Kalbėti / tęsti dialogą | Tarpas, Enter arba E | A |
| Pradėti zoną iš naujo (−10 min) | R | R |
| Garsas įjungti / išjungti | M | ♪ |
| Pauzė | P arba Esc | II |
| 3D / 2D vaizdas | V | 3D |

## 🧊 3D variklis

Nuo gruodžio 5 d. žaidimas rodomas **3D** su [Three.js](https://threejs.org):

- kamera sklandžiai seka elfą iš viršaus, kad sienos ir eglės neuždengtų kelio;
- kiekvienas langelis turi savo 3D modelį: sniegas, blizgus ledas, banguojantis vanduo, tiltų lentos, eglės su sniego kepurėmis, vartai, žvaigždės altorius;
- elfas turi rankas, dryžuotas kojines, riestanosius batus, veidą ir ilgą kepurę su varpeliu, o einant mosuoja rankomis ir kojomis. Tamsiose zonose jis neša žibintą;
- Kalėdų Senelis su akiniais, barzda ir dovanų maišu mojuoja, kol su juo pasikalbi;
- Grinčo šešėliai turi žalias akis, nagus ir dūmų uodegą;
- eglės su sniegu ir žaisliukais, rąstų tvoros, akmenys, samanotos uolos, olos kolonos su šviečiančiais kristalais;
- šukės yra kristalų sankaupos su šviesos stulpu, vartai – akmeninė arka su girlianda ir užrakintomis durimis, o altorių juosia 12 kristalų, kurie užsidega pagal surinktas šukes;
- aplink zonas: žibintai, dovanos, saldainių lazdelės, besmegeniai, švytintys grybai, ledkalniai, stalagmitai ir krūvelė neatplėštų laiškų prie altoriaus;
- pasikartojantys daiktai piešiami per InstancedMesh, todėl šimtai detalių veikia sklandžiai;
- saulė meta tikrus šešėlius, o tamsiame miške ir oloje matai tik tiek, kiek apšviečia elfo žibintas;
- visi Grinčo trukdžiai turi savo 3D vaizdą: pusnys, varvekliai ant uolų atplaišų, krentančios anglys, besisukantys ženklai.

Žaidimo taisyklės ir lygiai nepasikeitė: 3D variklis piešia tą pačią būseną kaip 2D. Su **V** gali grįžti į 2D vaizdą, o jei naršyklė nepalaiko WebGL, žaidimas pats lieka 2D.

## 🗺️ Kaip žaisti

- Kelionė prasideda **Kalėdų Senelio dirbtuvėse**. Pasikalbėk su Seneliu, ir atsidarys vartai.
- Laikrodis pradeda tiksėti nuo **Kūčių 18:00**. Visas šukes reikia sunešti iki **24:00**. Kol skaitai dialogus, laikas stovi.
- Kiekvienoje zonoje yra 3 šukės. Kol jų nesurinkai, zonos vartai lieka užrakinti.
- Įkritęs į vandenį arba pagautas šešėlio, grįši į zonos pradžią ir prarasi **15 min**. Šukės, kurias jau surinkai, lieka tavo.

| Zona | Kas ypatinga |
|---|---|
| Kalėdų Senelio dirbtuvės | Pradžia, pokalbis su Kalėdų Seneliu |
| Užšalęs ežeras | Ant ledo slysti, kol į ką nors atsitrenki. Įslydęs į properšą, įkrisi |
| Užburtas eglių miškas | Tamsu, matai tik aplink save. Šešėliai saugo takus |
| Griūvantys ledo tiltai | Tiltas lūžta, kai nuo jo nulipi. Reikia rasti teisingą kelią |
| Grinčo ola | Viskas kartu: ledas, tiltai, tamsa ir šešėliai. Gale stovi žvaigždės altorius |

## 😈 Grinčo trukdžiai

Nuo gruodžio 2 iki 22 d. kiekvieną rytą Grinčas „įmes“ naują trukdį. Kiekvienas trukdis yra atskiras failas aplanke `js/disruptions/` ir atskiras commit'as.

| Diena | Trukdis | Ką pakeitė žaidime | Būsena |
|---|---|---|---|
| 1 | Pradinė versija | Istorija, 5 zonos, 12 šukių, laikrodis, garsai | ✅ |
| 2 | Klampios pusnys | Kiekvienoje zonoje supustytos pusnys: jose elfas juda dvigubai lėčiau, o šešėliai – ne. Pusnys ir ant šešėlių takų | ✅ |
| 3 | Varvekliai | Priartėjus varveklis sudreba, ant žemės atsiranda šešėlis, ir po sekundės jis nukrenta. Pataikius: −15 min ir grįžimas į zonos pradžią | ✅ |
| 4 | Anglių lietus | Kas 10–15 s netoli elfo nukrenta anglis (iš anksto matyti jos šešėlis). Ji sudūžta, ir juodi dūmai ~3 s užtemdo ekraną, o šešėliai ir varvekliai tuo metu veikia toliau | ✅ |
| 5 | Apversti ženklai | Ant kelių stovi apsukti ženklai. Palietus ženklą, 5 s kairė tampa dešine, o dešinė – kaire (virš elfo rodomas laikmatis) | ✅ |
| 6 | – | – | ⏳ |

## 🧱 Projekto struktūra

```
index.html               puslapis ir skriptų sąrašas
css/style.css            išvaizda ir lietimo mygtukai
js/story.js              visi tekstai: įžanga, dialogai, atsiminimai, pabaigos
js/levels.js             zonų žemėlapiai (simbolių paaiškinimas – failo viršuje)
js/audio.js              sintezuoti garsai ir muzika (Web Audio API)
js/disruptions.js        Grinčo trukdžių sistema
js/disruptions/          po vieną failą kiekvienam trukdžiui (_sablonas.js – pavyzdys)
js/game.js               žaidimo variklis: judėjimas, zonos, 2D piešimas, sąsaja
js/models3d.js           3D modeliai: elfas, Senelis, šešėliai, eglės, sienos, vartai, altorius...
js/render3d.js           3D variklis (Three.js): scena, kamera, šviesos, zonų statyba
js/vendor/three.min.js   Three.js r128 biblioteka (MIT licencija)
tools/check-levels.js    patikra, ar visas zonas įmanoma įveikti
```

### Kaip pridėti naują trukdį

1. Nukopijuok `js/disruptions/_sablonas.js`, pavyzdžiui į `js/disruptions/diena02-sniego-audra.js`.
2. Užpildyk `day`, `id`, `name`, `description` ir įrašyk logiką. Gali naudoti funkcijas `init`, `levelStart`, `update`, `modifyInput`, `stepTime`, `drawWorld`, `drawScreen`, `drawOverlay`, `onShard`, `onFall`, `onCaught` ir `onWin`. 3D vaizdui skirtos `scene3d` ir `tile3d` (žr. `js/disruptions.js`).
3. Pridėk `<script>` eilutę į `index.html` po komentaru „Grinčo trukdžiai“.
4. Patikrink, ar nieko nesugadinai (žr. žemiau), ir padaryk commit'ą: `git commit -m "Diena 2: Sniego audra"`.

## ✅ Patikra

Jei kompiuteryje yra [Node.js](https://nodejs.org), gali patikrinti, ar visas zonas vis dar įmanoma įveikti:

```bash
node tools/check-levels.js
```

Skriptas kiekvienai zonai suranda sprendimą (pagal tas pačias ledo, vandens ir tiltų taisykles kaip žaidime) ir patikrina, ar iš viso yra 12 šukių.

## 🎨 Turinys ir autorių teisės

Visa grafika sukurta kodu: 2D – Canvas 2D, 3D – iš Three.js primityvų (kūgių, sferų, dėžių). Garsai ir muzika sugeneruoti naršyklėje (Web Audio API). Jokių svetimų paveikslėlių, modelių, garsų ar šriftų žaidime nėra. Vienintelė trečiųjų šalių dalis yra [Three.js](https://github.com/mrdoob/three.js) biblioteka (MIT licencija, `js/vendor/THREE-LICENSE.txt`). Ji įdėta į repozitoriją, todėl žaidimas veikia ir be interneto. Istorija ir atsiminimai sukurti šiam žaidimui pagal iššūkio pradinį siužetą.

## 👤 Autorius

**DeR5x** – žaidimas sukurtas su DI įrankiais (vibe coding).
