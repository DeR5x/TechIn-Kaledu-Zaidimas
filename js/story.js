/*
 * Visi žaidimo tekstai vienoje vietoje.
 * Dialogo puslapis: { who: 'Kalbėtojas', text: 'Tekstas' }  (who gali būti tuščias)
 */
window.G = window.G || {};

G.story = {
  title: 'Pavogta žvaigždė',
  subtitle: 'Kalėdinis nuotykis prieš vidurnaktį',

  intro: [
    { who: '', text: 'Gruodžio 23-iosios naktį šiaurėje nebeliko šviesos. Kelrodė žvaigždė, šimtus metų degusi virš Kalėdų Senelio dirbtuvių, užgeso.' },
    { who: '', text: 'Ryte sniege elfai rado pėdsakus: ilgus, žalius, su aštriais nagais. Sniegas aplink juos buvo pajuodęs.' },
    { who: '', text: 'Ant dirbtuvių durų kabojo raštelis: „Jūsų žvaigždė sudaužyta į dvylika šukių. Surinkite jas iki Kūčių vidurnakčio. – G.“' },
    { who: '', text: 'Tu – mažiausias dirbtuvių elfas. Ir vienintelis, kuris nebijo eiti ten, kur niekas nedrįsta.' },
  ],

  santa: [
    { who: 'Kalėdų Senelis', text: 'Elfe... Žvaigždė sudaužyta. Be jos elniai pasiklys jau pirmame posūkyje.' },
    { who: 'Kalėdų Senelis', text: 'Šukės išbarstytos po Užšalusį ežerą, Užburtą mišką, Ledo tiltus ir... Grinčo olą.' },
    { who: 'Elfas', text: 'Raštelyje dar parašyta: „Paklauskit Kalėdų Senelio, ką jis padarė prieš 50 metų.“ Ką tai reiškia?' },
    { who: '', text: 'Kalėdų Senelis tyli ir nusuka akis.' },
    { who: 'Kalėdų Senelis', text: 'Eik. Laikrodis jau tiksi. Vartai į ežerą – rytinėje kiemo pusėje.' },
  ],

  santaAgain: [
    { who: 'Kalėdų Senelis', text: 'Skubėk, elfe. Vartai – rytinėje kiemo pusėje.' },
  ],

  exitLockedHub: 'Pirma pasikalbėk su Kalėdų Seneliu (jo trobelė – kiemo viduryje).',
  exitLocked: 'Vartai užrakinti. Surink visas šios zonos šukes.',
  altarLocked: 'Altorius laukia visų dvylikos šukių.',

  // Kiekviena rasta šukė parodo vieną atsiminimą (eilės tvarka).
  memories: [
    'Šukė šilta. Joje matai vaizdą: snieguotas kalnas, mažas langelis ir žiburys jame. Metai – 1976-ieji.',
    'Prie lango sėdi mažas žalias padarėlis ir rašo laišką. Raidės kreivos, bet labai stropios.',
    '„Mielas Kalėdų Seneli, man nereikia dovanų. Tik ateik nors kartą. Užkursiu žiburį, kad rastum kelią.“',
    'Dirbtuvėse Kalėdų Senelis skaito laišką ir susiraukia. Ledinis kalnas – už maršruto ribų. Per toli, per šalta, per mažai vaikų.',
    'Senelis liepia elfams pasukti žvaigždę taip, kad jos šviesa niekada nekristų ant Ledinio kalno. „Sutaupysime visą valandą“, – sako jis.',
    'Kūčių naktį žiburys lange dega iki paryčių. Rogių varpeliai skamba visai netoli... ir nutolsta.',
    'Kitais metais – vėl laiškas. Ir dar vienas. Kasmet vis trumpesnis.',
    'Dešimtasis laiškas turi tik vieną žodį: „Kodėl?“ Jis taip ir liko neatplėštas dirbtuvių stalčiuje.',
    'Po to laiškai liovėsi. Žiburys lange užgeso. Kalno šlaitu į urvą nusidriekė pirmieji žali pėdsakai.',
    'Penkiasdešimt metų jis žiūrėjo, kaip žvaigždė šviečia visiems, išskyrus jį.',
    'Šiemet jis nusprendė: tegul visas pasaulis vieną naktį pajunta, kaip tai yra – laukti šviesos, kuri neateina.',
    'Paskutinėje šukėje – senas, neatplėštas vokas. Ant jo užrašyta: „Kalėdų Seneliui. Iš Ledinio kalno.“',
  ],

  zoneDone: 'Visos zonos šukės surinktos! Vartai atsidarė.',

  winEnding: [
    { who: '', text: 'Dvylika šukių susilieja į vieną. Žvaigždė vėl užsidega, ir oloje pasidaro šviesu kaip dieną.' },
    { who: '', text: 'Už nugaros pasigirsta sunkūs žingsniai. Tai Kalėdų Senelis. Rankoje jis laiko seną, neatplėštą voką.' },
    { who: 'Kalėdų Senelis', text: 'Prieš penkiasdešimt metų pasirinkau patogesnį kelią. Ir paprašiau žvaigždės tavęs nematyti. Atleisk man.' },
    { who: '', text: 'Iš tamsos kampo kažkas ilgai tyli. Paskui lėtai išeina į šviesą.' },
    { who: 'Kalėdų Senelis', text: 'Šiais metais pirmasis sustojimas – Ledinis kalnas. Ir kiekvienais metais po to.' },
    { who: '', text: 'Tą naktį žvaigždė pirmą kartą per penkiasdešimt metų nušvietė ir Ledinį kalną. Kalėdos įvyko. Visiems.' },
  ],

  loseEnding: [
    { who: '', text: 'Laikrodis muša dvylika. Žvaigždė lieka sudaužyta, o elniai nepakyla.' },
    { who: '', text: 'Bet tolumoje, ant Ledinio kalno, mažame lange vis dar dega žiburys. Gal dar ne viskas prarasta?' },
  ],

  caught: 'Šešėlis tave pagavo! Grįžti į zonos pradžią.',
  fell: 'Pliumpt! Įkritai į ledinį vandenį. Grįžti į zonos pradžią.',
  restarted: 'Zona pradėta iš naujo.',
};
