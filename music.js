// Музыка «Черепашьего города» на Walzer (09.12.2026): по теме на каждое море и Берег.
// Только встроенные синтезаторы Walzer, без сэмплов: ничего не качается из сети во время игры.
// Интенсивность (0…1) задаёт игра: спокойно ~0.3, беда моря +0.35, полный разгон +0.3.
// Группы 0.5 и 0.75 входят, когда интенсивность до них доросла.
import { note, chord, sound, song } from './vendor/walzer/dist-lib/index.js';

// 0. Тёплая Лагуна: светлый ре мажор, мягкий щипок
const laguna = song({ title: 'Laguna', bpm: 84, bars: 8 }, {
  pad: chord('<Dmaj7 Bm7 Gmaj7 A7>').voicing().sound('pad').gain(0.05).room(0.5),
  bass: note('<d2 b1 g1 a1>').sound('bass').gain(0.15),
  pluck: note('<[d4 f#4 a4 ~ b4 ~ a4 ~] [b3 d4 f#4 ~ a4 ~ ~ ~] [g4 ~ f#4 ~ d4 ~ b3 ~] [a3 c#4 e4 ~ ~ ~ ~ ~]>').sound('pluck').gain(0.1).room(0.4),
  shaker: sound('~ hatSynth ~ hatSynth ~ hatSynth ~ [hatSynth hatSynth]').gain(0.02),
  0.5: { bell: note('<~ [f#5 ~ ~ ~ e5 ~ ~ ~] ~ [a5 ~ ~ ~ ~ ~ ~ ~]>').sound('bell').gain(0.04).room(0.6) },
  0.75: { kick: sound('kickSynth ~ ~ ~ kickSynth ~ ~ ~').gain(0.22), keys: note('<[~ ~ a4 ~ ~ ~ f#4 ~] [~ ~ d5 ~ ~ ~ b4 ~]>').sound('keys').gain(0.04).room(0.4) },
});

// 1. Рифы: бодро и коротко, как маримба
const rify = song({ title: 'Rify', bpm: 112, bars: 8 }, {
  mar: note('<[e4 g#4 b4 e5 c#5 b4 g#4 b4] [f#4 a4 c#5 f#5 e5 c#5 a4 c#5] [c#4 e4 g#4 c#5 b4 g#4 e4 g#4] [b3 d#4 f#4 b4 a4 f#4 d#4 f#4]>').sound('pluck').gain(0.07).room(0.25),
  bass: note('<[e2 ~ e2 ~ b1 ~ e2 ~] [f#2 ~ f#2 ~ c#2 ~ f#2 ~] [c#2 ~ c#2 ~ g#1 ~ c#2 ~] [b1 ~ b1 ~ f#1 ~ b1 ~]>').sound('sub').gain(0.16),
  hat: sound('hatSynth*8').gain(0.02),
  0.5: { kick: sound('kickSynth ~ ~ kickSynth ~ ~ kickSynth ~').gain(0.25), clap: sound('~ ~ clap ~ ~ ~ clap ~').gain(0.08) },
  0.75: { bell: note('<[e5 ~ ~ g#5 ~ ~ b5 ~] [c#6 ~ ~ ~ b5 ~ ~ ~]>').sound('bell').gain(0.035).room(0.4) },
});

// 2. Туманное: ля минор, медленно, всё тонет в эхе
const tuman = song({ title: 'Tuman', bpm: 66, bars: 8 }, {
  pad: chord('<Am Fmaj7 Dm7 Em>').voicing().sound('pad').gain(0.06).room(0.8).lpf(1400),
  keys: note('<[a4 ~ ~ ~ c5 ~ ~ ~] [e5 ~ ~ ~ ~ ~ d5 ~] [c5 ~ ~ ~ a4 ~ ~ ~] [b4 ~ ~ ~ ~ ~ ~ ~]>').sound('keys').gain(0.05).room(0.85),
  bass: note('<a1 f1 d2 e1>').sound('sub').gain(0.14),
  0.5: { pulse: note('a2 ~ ~ ~ a2 ~ ~ ~').sound('sine').gain(0.06).room(0.5) },
  0.75: { bell: note('<[~ ~ e6 ~ ~ ~ ~ ~] [~ ~ ~ ~ c6 ~ ~ ~]>').sound('bell').gain(0.03).room(0.9) },
});

// 3. Ледяное: высоко, пустые квинты, звон
const led = song({ title: 'Led', bpm: 76, bars: 8 }, {
  bell: note('<[e5 ~ b5 ~ ~ ~ e6 ~] [d5 ~ a5 ~ ~ ~ d6 ~] [c5 ~ g5 ~ ~ ~ c6 ~] [b4 ~ f#5 ~ ~ ~ b5 ~]>').sound('bell').gain(0.045).room(0.7),
  pad: chord('<E5 D5 C5 B5>').voicing().sound('pad').gain(0.04).room(0.7).lpf(2400),
  bass: note('<e2 d2 c2 b1>').sound('sub').gain(0.12),
  0.5: { tick: sound('hatSynth ~ hatSynth ~ hatSynth ~ hatSynth hatSynth').gain(0.025) },
  0.75: { lead: note('<[b5 ~ ~ ~ a5 ~ g5 ~] [f#5 ~ ~ ~ ~ ~ ~ ~]>').sound('lead').gain(0.03).room(0.5), kick: sound('kickSynth ~ ~ ~ ~ ~ ~ ~').gain(0.2) },
});

// 4. Штормовое: ре минор, быстро, удары
const shtorm = song({ title: 'Shtorm', bpm: 128, bars: 8 }, {
  kick: sound('kickSynth ~ ~ kickSynth ~ ~ kickSynth ~').gain(0.45),
  hats: sound('hatSynth*8').gain(0.035),
  bass: note('<[d2 d2 d2 d2 d2 d2 d2 d2] [bb1 bb1 bb1 bb1 bb1 bb1 bb1 bb1] [f1 f1 f1 f1 f1 f1 f1 f1] [c2 c2 c2 c2 c2 c2 a1 a1]>').sound('bass').gain(0.14).duck(0.5),
  pad: chord('<Dm Bb F C>').voicing().sound('supersaw').lpf(1200).gain(0.03).room(0.4).duck(0.4),
  0.5: { snare: sound('~ ~ snareSynth ~ ~ ~ snareSynth ~').gain(0.25).room(0.3) },
  0.75: { lead: note('<[d5 ~ f5 a5 ~ g5 f5 e5] [d5 ~ ~ ~ bb4 ~ c5 ~] [f5 ~ a5 c6 ~ bb5 a5 g5] [a5 ~ ~ ~ ~ ~ ~ ~]>').sound('lead').gain(0.045).room(0.3) },
});

// 5. Ночное: редкие долгие ноты над аккордом
const noch = song({ title: 'Noch', bpm: 64, bars: 8 }, {
  pad: chord('<G#m E C#m D#m>').voicing().sound('pad').gain(0.055).room(0.75),
  bell: note('<[g#5 ~ ~ ~ ~ ~ ~ ~] [~ ~ ~ ~ b5 ~ ~ ~] [c#6 ~ ~ ~ ~ ~ ~ ~] [~ ~ d#6 ~ ~ ~ ~ ~]>').sound('bell').gain(0.035).room(0.8),
  bass: note('<g#1 e1 c#2 d#2>').sound('sub').gain(0.13),
  0.5: { keys: note('<[~ ~ d#5 ~ ~ ~ b4 ~] [~ ~ g#4 ~ ~ ~ ~ ~]>').sound('keys').gain(0.04).room(0.6) },
  0.75: { hat: sound('~ ~ hatSynth ~ ~ ~ hatSynth ~').gain(0.02), kick: sound('kickSynth ~ ~ ~ ~ ~ ~ ~').gain(0.18) },
});

// 6. Берег: тёплый до мажор, черепаха дома
const bereg = song({ title: 'Bereg', bpm: 90, bars: 8 }, {
  keys: chord('<C Am F G>').voicing().sound('keys').gain(0.05).room(0.4),
  bass: note('<c2 a1 f1 g1>').sound('bass').gain(0.14),
  pluck: note('<[e4 g4 c5 ~ g4 ~ e4 ~] [c4 e4 a4 ~ e4 ~ ~ ~] [f4 a4 c5 ~ a4 ~ f4 ~] [g4 b4 d5 ~ ~ ~ ~ ~]>').sound('pluck').gain(0.09).room(0.4),
  bell: note('<~ [g5 ~ ~ ~ e5 ~ ~ ~] ~ [d5 ~ ~ ~ ~ ~ ~ ~]>').sound('bell').gain(0.035).room(0.6),
});

export const SONGS = [laguna, rify, tuman, led, shtorm, noch, bereg];
export { Player } from './vendor/walzer/dist-lib/index.js';
