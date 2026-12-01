/*
 * Zonų žemėlapiai. Kiekvienas žemėlapis – 20 stulpelių x 14 eilučių.
 *
 * Simboliai:
 *   #  siena / uola          T  eglė (neperžengiama)
 *   .  sniegas               g  žali Grinčo pėdsakai (galima eiti)
 *   i  ledas (slysti, kol atsitrenki)
 *   ~  vanduo / properša (įeiti negalima, bet įslydus – įkrenti)
 *   b  ledo tiltas (lūžta, kai nuo jo nulipi)
 *   *  žvaigždės šukė        E  išėjimas (atsidaro surinkus zonos šukes)
 *   A  žvaigždės altorius (paskutinė zona)
 *   S  Kalėdų Senelis        P  elfo starto vieta
 *   h  šešėlis, judantis horizontaliai
 *   v  šešėlis, judantis vertikaliai
 */
window.G = window.G || {};

G.levels = [
  {
    id: 'dirbtuves',
    name: 'Kalėdų Senelio dirbtuvės',
    theme: 'hub',
    clock: false,
    dark: 0,
    map: [
      '####################',
      '#..................#',
      '#..TT..........TT..#',
      '#..TT...####...TT..#',
      '#.......#..#.......#',
      '#.......#S.#.......#',
      '#.......##.#.......#',
      '#..................#',
      '#.....gggg.........#',
      '#..T......g.....T..#',
      '#..........g.......#',
      '#.P.........g....E.#',
      '#..................#',
      '####################',
    ],
  },
  {
    id: 'ezeras',
    name: 'Užšalęs ežeras',
    theme: 'lake',
    clock: true,
    dark: 0,
    hint: 'Ant ledo slysti, kol į ką nors atsitrenki. Saugokis properšų!',
    map: [
      '####################',
      '#P.iiiiiiii#iiiiii.#',
      '#..iiiiiiiiiiiiiii.#',
      '#iiiiii#iiiiiiii~ii#',
      '#iiiiiiiiiiii#iiiii#',
      '#i~iiiiiiiiiiiiiiii#',
      '#iiiiiiiii*iiii#iii#',
      '#iiii#iiiiiiiiiiiii#',
      '#iiiiiiiiiiiiiiiii*#',
      '#*iiiiiiiiiiii#iiii#',
      '#iiiiiii~iiiiiiiiii#',
      '#ii#iiiiiiiiiiiiiii#',
      '#iiiiiiiiiiii#iiiE.#',
      '####################',
    ],
  },
  {
    id: 'miskas',
    name: 'Užburtas eglių miškas',
    theme: 'forest',
    clock: true,
    dark: 3.6,
    hint: 'Miške tamsu. Šešėliai saugo kelią – jei pagaus, prarasi laiko.',
    map: [
      '####################',
      '#P..T....T.....T..*#',
      '#.T.T.TT.T.TTT.T.TT#',
      '#.T...T....T.....T.#',
      '#.TTT.T.TTTT.TTT.T.#',
      '#...T.T....T...T...#',
      '#TT.T.TTTT.TTT.TTT.#',
      '#*T.T....h.....T...#',
      '#.T.TTTTTTTT.T.T.TT#',
      '#.T........T.T.....#',
      '#.TTTTTT.T.TvTTTTT.#',
      '#......T.T...T..*T.#',
      '#.TTTT...TTT.....T.E',
      '####################',
    ],
  },
  {
    id: 'tiltai',
    name: 'Griūvantys ledo tiltai',
    theme: 'bridges',
    clock: true,
    dark: 0,
    hint: 'Tiltai lūžta, kai nuo jų nulipi. Gerai pagalvok, kuriuo keliu eisi. (R – pradėti zoną iš naujo)',
    map: [
      '####################',
      '#P..bbbbb..bbbbbb*.#',
      '#...~~~~~..~~~~~~..#',
      '#b~~~~~~~~b~~~~~~~b#',
      '#b~~~~~~~~b~~~~~~~b#',
      '#b~~~~~~~~b~~~~~~~b#',
      '#b~~~~~~~...~~~~~~b#',
      '#b~~~~~~~...bbbbbbb#',
      '#..bbbbbb...~~~~~~~#',
      '#*.~~~~~~~~b~~~~~~~#',
      '#..~~~~~~~~bb.*~~~~#',
      '#~~~~~~~~~~~~~b~~~~#',
      '#~~~~~~~~~~~~~bb..E#',
      '####################',
    ],
  },
  {
    id: 'ola',
    name: 'Grinčo ola',
    theme: 'cave',
    clock: true,
    dark: 4.2,
    hint: 'Grinčo ola. Čia viskas kartu: ledas, tiltai ir šešėliai. Altorius laukia giliausioje vietoje.',
    map: [
      '####################',
      '#P..#iiiiiiiiii#..*#',
      '#...#iiiii#iiiii...#',
      '#...iiiiiiiiiiii#..#',
      '#..#iiiiiiiii~iiii.#',
      '#.....h......#.....#',
      '####.#####bbbb###..#',
      '#*...#~~~~~~~~b~~#.#',
      '#.#..#~~~bbbbbb~~#.#',
      '#.#.....b~~~~~~~~#.#',
      '#.####.##~~~~~~~~#.#',
      '#.....v........#...#',
      '#.##########.*##.A.#',
      '####################',
    ],
  },
];
