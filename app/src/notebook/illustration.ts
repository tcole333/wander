import { svg } from '../story/ui/dom';

const paper = '#e6d2ad';
const ink = 'currentColor';
type Point = [number, number];

function point(x: number, y: number) {
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

/** Small pen studies. Keep the hatching in a handful of compound paths and
 * seed the pen strokes so turning back to a page always reveals the same print. */
export function illustration(id: string): SVGSVGElement {
  const plate = svg('svg', {
    viewBox: '0 0 300 98',
    fill: 'none',
    stroke: ink,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  let seed = 1243;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  function path(d: string, width = 0.8, opacity = 1, fill = 'none') {
    plate.append(svg('path', { d, 'stroke-width': width, opacity, fill }));
  }

  function ridge(points: Point[], dark = false) {
    let contour = '';
    let hatching = '';
    let shadow = '';
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1]!;
      const [u, v] = points[i]!;
      for (let k = x; k < u; k += 1.45) {
        const h = y + ((v - y) * (k - x)) / (u - x) + random() * 3.4;
        contour += (contour ? 'L' : 'M') + point(k, h);
        const length = 77 + random() * 2 - h;
        if (length < 1 || random() > 0.65) continue;
        // Taper the strokes at the margins so the vignette has no cut edge.
        const slant = (k - 150) * 0.33 * Math.min(1, (150 - Math.abs(k - 150)) / 90);
        const end = point(slant * (0.46 + random()), length * (0.18 + 0.81 * random()));
        const stroke = `M${point(k, h)}q${point(slant * 0.13, length * 0.47)} ${end}`;
        if (dark && k > 149) shadow += stroke;
        else hatching += stroke;
      }
    }
    path(hatching, 0.58, dark ? 0.85 : 0.54);
    if (shadow) path(shadow, 0.98, 0.85);
    path(contour, dark ? 1.2 : 0.75, dark ? 1 : 0.73);
  }

  function trees(positions: number[]) {
    let needles = '';
    for (const x of positions) {
      const height = 15 + random() * 34;
      const top = 78 - height;
      needles += `M${x} 78V${top.toFixed(1)}`;
      for (let k = 1; k < height * 0.92; k += 1.5) {
        const y = top + k;
        needles += `M${point(x - k * 0.23, y + 2)}L${point(x, y - random() * 3)}L${point(x + k * 0.25, y + 3)}`;
      }
    }
    path(needles, 0.9);
  }

  function windows(x: number, y: number, columns: number, rows = 1) {
    let lights = '';
    for (let j = 0; j < columns; j++) {
      for (let k = 0; k < rows; k++) lights += `M${x + j * 10} ${y + k * 10}h3v6h-3Z`;
    }
    path(lights, 0.7, 0.9, ink);
  }

  let ground = '';
  for (let j = 0; j < 78; j++) {
    ground += `M${point(18 + random() * 242, 79 + random() * 12)}h${(random() * 28).toFixed(1)}`;
  }
  path(ground, 0.54, 0.6);

  if (id === 'rotterdam-2-4-a-1973' || id === 'ekofisk') {
    // A loading crane at the quay, or the cross-braced legs offshore.
    if (id === 'rotterdam-2-4-a-1973') {
      path('M48 66H118V76H48M58 66V52L71 45L83 52V66M60 55H79M60 58H79M60 61H79', 1);
      path(
        'M82 65L93 41H104L112 65M89 65L98 46L105 65M85 41V35H109V41ZM92 35L99 10L108 35M99 10L160 14L105 37L158 16V33M87 35L99 10M160 14V33L157 36L155 33',
        1.25,
      );
      path(
        'M120 68H224L216 76H127ZM188 68V56H206V68M185 56H209M195 56V44M135 59V68M131 49H182V59H131ZM131 49L157 36L182 49',
        1,
        1,
        paper,
      );
      for (let x = 131; x < 180; x += 10) path(`M${x} 49l10 10v-10l-10 10`);
      path('M126 71H218M128 74H216M190 60H204M190 63H204', 1.5);
    } else {
      path(
        'M107 43H191V48H107ZM114 43V31H136V43M143 43L150 6L158 43M146 26L155 34L145 40M161 43V34H187V43M176 34V26L213 12L177 30M211 14V32M106 46H190M115 37H134M161 39H187',
        1.6,
      );
      for (const x of [120, 153])
        path(`M${x} 77l4 -29h19l3 29M${x} 77l22 -29l-18 0l22 29M${x} 62h24`, 1.4);
    }
    for (let i = 0; i < 62; i++)
      path(
        `M${point(46 + random() * 190, 77 + random() * 11)}h${(4 + random() * 18).toFixed(1)}`,
        0.65,
        0.6,
      );
  } else if (id === 'tambora') {
    ridge([
      [13, 78],
      [48, 68],
      [59, 72],
      [78, 66],
      [89, 70],
      [103, 74],
    ]);
    ridge([
      [201, 74],
      [227, 64],
      [244, 67],
      [265, 64],
      [286, 78],
    ]);
    ridge(
      [
        [32, 78],
        [73, 70],
        [95, 62],
        [125, 46],
        [143, 34],
        [158, 35],
        [179, 49],
        [206, 65],
        [236, 71],
        [268, 78],
      ],
      true,
    );
    let grooves = '';
    for (let j = 0; j < 16; j++) {
      const x = 137 + random() * 28;
      grooves += `M${point(x, 42)}Q${point(x - 10, 59)} ${point(x > 151 ? 204 : 89, 69 + random() * 12)}`;
    }
    path(grooves, 0.64, 0.8);
    let plume = '';
    for (let j = 0; j < 11; j++) {
      const x = 143 + random() * 14;
      plume += `M${point(x, 34)}Q${point(x - 3 + random() * 6, 22)} ${point(x - 9 + random() * 18, 12 + random() * 11)}`;
    }
    path(plume, 0.72, 0.88);
    path(
      'M141 26q-16 -1 -18 -5q-12 4 -20 -2q-13 0 -20 -5q8 -6 23 -4q0 -5 16 -4q10 -7 24 -1q14 -6 29 2q13 -3 18 3q20 -2 21 4q-6 6 -22 5q-6 4 -18 2q-7 6 -17 4',
      1,
    );
    let ash = '';
    for (let j = 0; j < 95; j++) {
      const x = 94 + random() * 106;
      const y = 15 + random() * 9 - Math.abs(147 - x) * 0.1;
      ash += `M${point(x, y)}l${point(4 + random() * 8, -random() * 2)}`;
    }
    for (let j = 0; j < 35; j++) ash += `M${point(113 + random() * 76, 20 + random() * 16)}l.6 .4`;
    path(ash, 0.6, 0.8);
  } else if (id === 'snow' || id === 'geneva') {
    ridge([
      [12, 77],
      [46, 55],
      [61, 58],
      [98, 30],
      [105, 35],
      [134, 22],
      [152, 39],
      [174, 27],
      [208, 58],
      [235, 51],
      [287, 76],
    ]);
    if (id === 'snow') {
      path('M106 64L126 44H171L192 63H181V78H113V64Z', 1, 1, paper);
      path('M106 64H152L171 44M152 64V78M137 44V36H142V44M163 78V66H171V78', 1);
      path('M114 65h37m0 2h-37m0 2h37m0 2h-37m0 2h37m0 2h-37m0 2h37', 0.5);
      windows(119, 68, 3);
      trees([43, 53, 64, 75, 85, 94, 192, 205, 215, 227, 247, 254]);
    } else {
      trees([62, 69, 81, 210, 218, 232, 242]);
      path('M106 79V55L135 42H166L186 53V78Z', 1, 1, paper);
      path('M107 54H186M111 57H181M150 53L165 43', 1);
      windows(114, 60, 7, 2);
    }
    let weather = '';
    const snow = id === 'snow';
    for (let j = 0; j < (snow ? 52 : 30); j++) {
      weather += `M${point(60 + random() * 180, 5 + random() * 28)}${snow ? 'l1 .8' : 'l-4 7'}`;
    }
    path(weather, snow ? 0.92 : 0.55, 0.7);
  } else if (id === 'lisbon') {
    ridge([
      [19, 76],
      [68, 45],
      [91, 51],
      [135, 38],
      [162, 51],
      [190, 56],
      [264, 78],
    ]);
    path(
      'M51 77V62L65 54L78 62V49L99 41L119 49V53H137V36Q146 19 155 36V53H174L190 60V78Z',
      1,
      1,
      paper,
    );
    path('M78 62V77M119 53V77M138 36H155M146 29V20M143 23H149M54 63H77M81 50H117M122 54H174');
    path(
      'M139 40h14M139 51h14M142 43v5M146 43v5M150 43v5M85 48l13 -5M92 48l9 -4M99 48l5 -3M106 48l2 -2M122 57h52M178 56v18m2 -16v15m2 -12v14',
      0.65,
    );
    windows(56, 67, 2);
    windows(86, 56, 3, 2);
    windows(127, 60, 5, 2);
    path('M200 70H254L245 77H208ZM225 69V22M221 29L203 62H221ZM229 35L249 65H229Z', 1.1, 1, paper);
    path('M204 72h46M205 74h42M222 33l-5 29M231 40l4 24M231 48l1 14');
  } else if (id === 'meknes') {
    ridge([
      [12, 77],
      [55, 55],
      [88, 58],
      [132, 44],
      [193, 58],
      [235, 54],
      [287, 76],
    ]);
    path('M46 78V58H90V34H118V26H182V34H210V58H254V78Z', 1, 1, paper);
    path('M90 78V40H118V78M182 78V40H210V78M119 32H181M124 78V37H176V78M47 62H89M211 62H253');
    path('M137 78V68Q126 53 150 41Q174 53 163 68V78Z', 1, 0.86, ink);
    path('M132 78V68Q122 52 150 38Q178 52 168 68V78M92 44h24M184 44h24');
    let masonry = '';
    for (const start of [48, 92, 184, 212]) {
      const span = start === 48 || start === 212 ? 34 : 18;
      for (let j = 0; j < 18; j++) {
        masonry += `M${point(start + random() * span, 63 + Math.floor(random() * 7) * 2)}h${(2 + random() * 4).toFixed(1)}`;
      }
    }
    path(masonry, 0.57, 0.7);
    windows(98, 51, 2);
    windows(189, 51, 2);
    path('M94 34v-5h4v5m4 0v-5h4v5m4 0v-5h4v5M186 34v-5h4v5m4 0v-5h4v5m4 0v-5h4v5M118 24h64', 1);
  } else if (id === 'wavre' || id === 'waterloo') {
    ridge([
      [17, 76],
      [46, 63],
      [83, 49],
      [121, 55],
      [161, 61],
      [206, 43],
      [230, 48],
      [285, 76],
    ]);
    if (id === 'wavre') {
      trees([48, 62, 74, 220, 235, 249]);
      path(
        'M83 78V55Q150 39 217 55V78H205C205 54 174 54 174 78H166C166 50 134 50 134 78H126C126 54 95 54 95 78Z',
        1,
        1,
        paper,
      );
      path('M83 59Q150 44 217 59M85 63Q150 49 215 63M129 78v-9M170 78v-9');
      path(
        'M94 78Q95 60 112 60M132 78Q132 57 150 56M172 78Q172 60 190 60M86 74h7M85 71h8M86 68h9M206 75h9M207 72h7M205 68h10M204 65h10',
        0.68,
      );
    } else {
      path('M77 65V44L100 30H148L165 46V65Z', 1, 1, paper);
      path('M77 44H131L148 30M131 44V65M143 65V51H153V65');
      let roof = '';
      for (let x = 101; x < 148; x += 2.3) roof += `M${point(x, 31)}l-17 12`;
      path(roof, 0.65);
      windows(85, 51, 4);
      trees([55, 68, 188, 205, 216]);
      path('M26 78Q98 46 252 78Z', 1, 1, paper);
      path(
        'M52 78l34 -13M69 78l28 -14M88 78l20 -14M108 78l11 -14M129 78l3 -14M149 78l-3 -13M171 78l-13 -12M192 78l-20 -11M214 78l-27 -9',
        0.68,
      );
    }
  } else {
    // A compass rose for notes which do not yet have their own landscape.
    path('M120 47a30 30 0 1 0 60 0a30 30 0 1 0 -60 0M124 47a26 26 0 1 0 52 0a26 26 0 1 0 -52 0');
    path('M150 5L156 41L208 47L156 53L150 78L144 53L92 47L144 41Z', 1, 1, paper);
    path(
      'M150 5L156 41L150 47ZM208 47L156 53L150 47ZM150 78L144 53L150 47ZM92 47L144 41L150 47Z',
      0.5,
      0.9,
      ink,
    );
  }
  path('M42 78H257', 0.95);
  return plate;
}
