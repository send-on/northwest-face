// Nine stretches of the Regular Northwest Face, in the order you meet them. u is metres to the right, v metres up from
// where the stretch starts; x and y place that start on the real wall. Crack widths are in metres.
const P = (...a) => a;
const DOME = [
  {
    id: 'first', name: 'First Crack', pitch: 'Pitch 1', grade: '5.10', x: 63, y: -8, len: 20.6, hour: 14.55, side: 1, wx: { cover: 0.26, storm: 0, haze: 1.1, mist: 1.0 },
    path: [P(0, 0), P(0.12, 3), P(0.5, 7), P(0.2, 11), P(0.62, 15), P(0.3, 19), P(0.2, 20.6)],
    cracks: [{ w: [[0, 0.056], [3, 0.052], [6.2, 0.046], [7, 0.023], [9.8, 0.021], [10.8, 0.05], [15, 0.056], [17, 0.075], [20.6, 0.088]], depth: 0.34, side: 0.05 }],
    ledges: [{ v: 0, d: 4, ground: true }, { v: 10.9, d: 0.26, u0: -1.6, u1: 0.9 }, { v: 20.6, d: 1.5 }],
    zones: [{ to: 6.4, style: 'hands' }, { to: 10.4, style: 'fingers' }, { to: 16.4, style: 'hands' }, { to: 20.6, style: 'fist' }],
    trees: [[-2.6, 20.6, 0.7, 3.4]], piton: [-0.62, 8.6],
    intro: 'The sun has just come round to the wall. A clean crack runs up out of the shade.',
    relic: ['1957', 'Royal Robbins, Jerry Gallwas and Mike Sherrick started up here on 24 June 1957. Five days later they stood on top. It was the first Grade VI climb in America.'],
  },
  {
    id: 'splitter', name: 'The Splitter', pitch: 'Pitch 4', grade: '5.11', x: 58, y: 66, len: 21, hour: 15.0, side: 1, wx: { cover: 0.24, storm: 0, haze: 1, mist: 0.75 },
    path: [P(0, 0), P(-0.2, 2), P(-0.35, 8), P(0.1, 11), P(0.25, 15), P(-0.1, 21)],
    corner: { v0: 0.6, v1: 9.2, l: 3.2, r: 0.10, d: 0.52 },
    cracks: [{ w: [[0, 0.032], [8.6, 0.03], [9.4, 0.024], [16.4, 0.022], [17.5, 0.048], [21, 0.056]], depth: 0.3, side: 0.02 }],
    ledges: [{ v: 0, d: 1.6 }, { v: 9.3, d: 0.2, u0: -1.3, u1: 0.7 }, { v: 21, d: 1.3 }],
    zones: [{ to: 9, style: 'layback' }, { to: 11.4, style: 'flag', g: 1 }, { to: 17, style: 'fingers' }, { to: 21, style: 'hands' }],
    piton: [0.95, 13.4],
    intro: 'A corner to layback, then a finger crack that splits the blank wall above it.',
    relic: ['The gear', 'The 1957 team carried pitons hammered from hard steel for the thin cracks. Jerry Gallwas forged many of them himself.'],
  },
  {
    id: 'higbee', name: "Higbee 'Hedral", pitch: 'Pitch 10, free variation', grade: '5.12a', x: 74, y: 186, len: 20.5, hour: 15.5, side: 1, wx: { cover: 0.3, storm: 0, haze: 0.9, mist: 0.5 },
    path: [P(0, 0), P(0.1, 4), P(0.35, 9), P(0.2, 14), P(0.5, 20.5)],
    corner: { v0: 0.4, v1: 19.6, l: 0.95, r: 0.85, d: 0.95 },
    cracks: [{ w: [[0, 0.02], [6, 0.014], [9, 0.018], [12, 0.011], [16, 0.02], [20.5, 0.028]], depth: 0.2, side: 0 }],
    ledges: [{ v: 0, d: 1.2 }, { v: 20.5, d: 1.1 }],
    zones: [{ to: 6.5, style: 'stem' }, { to: 9.2, style: 'dropknee' }, { to: 12.2, style: 'stem' }, { to: 15, style: 'dropknee' }, { to: 20.5, style: 'stem' }],
    piton: [-0.85, 16.2],
    intro: 'An open-book corner with almost nothing in the back of it. Bridge between the pages.',
    relic: ['1976', 'Art Higbee and Jim Erickson tried this wall once a year from 1972. On the fifth attempt they freed it. This corner carries Higbee’s name.'],
  },
  {
    id: 'scar', name: 'The Scar', pitch: 'Pitches 11 and 12', grade: '5.11c', x: 88, y: 226, len: 20, hour: 16.1, side: -1, wx: { cover: 0.34, storm: 0, haze: 0.85, mist: 0.3 }, fresh: 1,
    path: [P(-1.6, 0), P(-1.5, 3), P(-0.6, 6), P(0.7, 9), P(0.8, 13), P(-0.2, 16.4), P(0, 20)],
    ledges: [{ v: 0, d: 1.0 }, { v: 9.4, d: 0.16, u0: 0.1, u1: 1.6 }, { v: 20, d: 1.2 }],
    zones: [{ to: 4, style: 'face' }, { to: 6.4, style: 'flag', g: 1 }, { to: 9.2, style: 'dropknee' }, { to: 12.4, style: 'crimp' }, { to: 14.6, style: 'flag', g: -1 }, { to: 20, style: 'face' }],
    loose: 0.13, piton: [1.75, 11.6],
    intro: 'Fresh, pale rock. Some of it is still deciding whether to stay.',
    relic: ['July 2015', 'After a wet Fourth of July weekend, a sheet of granite as tall as a building let go here and took two pitches of the route with it. Nobody was on the wall.'],
  },
  {
    id: 'chimney', name: 'The Chimneys', pitch: 'Pitches 13 and 14', grade: '5.9', x: 72, y: 286, len: 21, hour: 16.7, side: 1, wx: { cover: 0.38, storm: 0.05, haze: 0.95, mist: 0.3 },
    path: [P(0, 0), P(0.1, 6), P(-0.1, 12), P(0.15, 21)],
    chimney: { v0: 1.6, v1: 19.4, w: [[0, 0.78], [6, 0.72], [11, 0.62], [15, 0.72], [21, 0.8]], d: 1.45 },
    ledges: [{ v: 0, d: 1.3 }, { v: 10.4, d: 0.25, u0: -0.34, u1: 0.34, chock: true }, { v: 21, d: 1.4 }],
    zones: [{ to: 2.9, style: 'face' }, { to: 19.2, style: 'chimney' }, { to: 21, style: 'face' }],
    piton: [0.62, 14.5],
    intro: 'Get inside the mountain. Back on one wall, feet on the other.',
    relic: ['Inside', 'Chimneys were the pride of the early Valley climbers. No holds, no gear, only pressure: push with your feet and your back stays put.'],
  },
  {
    id: 'fist', name: 'The Fist Crack', pitch: 'Pitches 15 to 17', grade: '5.9+', x: 60, y: 368, len: 21.4, hour: 17.3, side: -1, wx: { cover: 0.45, storm: 0.25, haze: 1, mist: 0.3 },
    path: [P(0, 0), P(0.1, 4), P(-0.25, 9), P(0.1, 13), P(0.5, 17), P(0.3, 21.4)],
    cracks: [{ w: [[0, 0.08], [3, 0.094], [8, 0.1], [9.6, 0.16], [12.4, 0.19], [13.4, 0.1], [16, 0.085], [18, 0.056], [21.4, 0.05]], depth: 0.45, side: 0.04 }],
    roof: { v: 13.6, d: 0.42, u0: -2.2, u1: 2.4 },
    ledges: [{ v: 0, d: 1.2 }, { v: 21.4, d: 2.6, sand: true }],
    zones: [{ to: 9.2, style: 'fist' }, { to: 12.9, style: 'offwidth' }, { to: 15.2, style: 'heel' }, { to: 18, style: 'fist' }, { to: 21.4, style: 'hands' }],
    piton: [-0.85, 7.2],
    intro: 'Too big for hands, too small for your body. Big Sandy Ledge is at the top of it.',
    relic: ['Big Sandy', 'The best bedroom on the wall, and the last real rest. In 2008 Alex Honnold stopped here for four minutes in the middle of climbing the whole face without a rope.'],
  },
  {
    id: 'zigzags', name: 'The Zig Zags', pitch: 'Pitches 18 to 20', grade: '5.12a', x: 55, y: 424, len: 21.2, hour: 18.05, side: -1, wx: { cover: 0.55, storm: 0.6, haze: 1.1, mist: 0.35 },
    path: [P(0, 0), P(-0.3, 1.5), P(-1.7, 6.2), P(-1.5, 7.4), P(0.6, 11.6), P(0.5, 12.8), P(-1.1, 17), P(-0.9, 21.2)],
    corner: { v0: 0.6, v1: 20.4, l: 0.14, r: 2.6, d: 0.42 },
    cracks: [{ w: [[0, 0.03], [4, 0.024], [7, 0.02], [9, 0.026], [12.6, 0.018], [16, 0.022], [18, 0.034], [21.2, 0.05]], depth: 0.26, side: 0 }],
    ledges: [{ v: 0, d: 2.4, sand: true }, { v: 7.0, d: 0.2, u0: -2.4, u1: -0.6 }, { v: 12.3, d: 0.17, u0: -0.6, u1: 1.4 }, { v: 21.2, d: 1.0 }],
    zones: [{ to: 6.6, style: 'layback' }, { to: 8.6, style: 'flag', g: 1 }, { to: 12, style: 'layback' }, { to: 14.4, style: 'lunge' }, { to: 17.6, style: 'layback' }, { to: 21.2, style: 'fingers' }],
    piton: [1.35, 15.4],
    intro: 'Three leaning corners, stacked like a folded ruler. The hardest climbing left.',
    relic: ['2008', 'On 6 September 2008 Alex Honnold climbed this route alone with no rope in 2 hours and 50 minutes. He said the outcome felt uncertain until the very end.'],
  },
  {
    id: 'ledge', name: 'Thank God Ledge', pitch: 'Pitch 21', grade: '5.9', x: 40, y: 486, len: 5.6, hour: 18.9, side: 1, wx: { cover: 0.5, storm: 0.45, haze: 1.05, mist: 0.35 }, traverse: true,
    ledgeLine: { from: 6.4, to: -6.4, v: 0, d: [[6.4, 0.95], [3.4, 0.62], [1.2, 0.36], [-0.6, 0.20], [-3.4, 0.17], [-4.6, 0.34], [-6.4, 0.7]] },
    path: [P(6.2, 0), P(-5.6, 0), P(-5.7, 1.5), P(-5.5, 5.6)],
    cracks: [{ u: -5.6, v0: 0.2, w: [[0, 0.2], [2, 0.26], [4, 0.2], [5.6, 0.12]], depth: 0.6, side: 0.06, straight: true }],
    ledges: [{ v: 5.6, d: 1.0, u0: -9, u1: -2 }],
    zones: [{ style: 'ledge' }], piton: [1.9, 0.72],
    intro: 'A sidewalk forty feet long, eighteen hundred feet up. It gets narrower.',
    relic: ['The name', 'Robbins’ team was out of ideas under the overhanging Visor when they found this ledge leading left to the way off. The name needs no explaining.'],
  },
  {
    id: 'visor', name: 'The Slab and the Visor', pitch: 'Pitches 22 and 23', grade: '5.12 or old bolts', x: 22, y: 571.4, len: 21, hour: 19.6, side: -1, wx: { cover: 0.42, storm: 0.12, haze: 1.1, mist: 0.4 }, tilt: 22,
    path: [P(0, 0), P(-0.4, 3), P(0.6, 7), P(0.2, 11.4), P(0.5, 14), P(0.1, 21)],
    ledges: [{ v: 0, d: 0.8 }, { v: 12.4, d: 0.5, u0: -2.5, u1: 3 }, { v: 21, d: 7, summit: true }],
    zones: [{ to: 12, style: 'slab' }, { to: 21, style: 'blocks' }],
    piton: [1.5, 9.4],
    intro: 'Nothing to hold. Stand on your feet, trust the rubber, and do not hurry.',
    relic: ['The top', 'Warren Harding hiked up the back of Half Dome in 1957 to meet the first team as they pulled over the rim. He had wanted this climb himself.'],
  },
];

// Nine stretches of Taipei 101, from the pavement to the lightning rod. Heights are the tower's own; the hardware you hold is invented.
// solid: the ledge you start from is a real terrace. openTop: it ends on one, so nothing stands in front of you up there.
const TOWER = [
  {
    id: 't-slab', name: 'The First Slab', pitch: 'Street to floor 5', grade: '5.9', x: 4.2, y: 0, len: 20.6, hour: 8.45, side: 1, wx: { cover: 0.30, storm: 0, haze: 1.9, mist: 0.9 },
    path: [P(0, 0), P(0, 20.6)], cracks: [{ w: [[0, 0.056], [6.2, 0.052], [7, 0.024], [10, 0.022], [10.9, 0.05], [15, 0.056], [17, 0.078], [20.6, 0.088]], depth: 0.26, side: 0 }],
    ledges: [{ v: 0, d: 4, ground: true }, { v: 10.9, d: 0.26, u0: -1.5, u1: 1.2 }, { v: 20.6, d: 1.3 }], zones: [{ to: 6.4, style: 'hands' }, { to: 10.4, style: 'fingers' }, { to: 16.4, style: 'hands' }, { to: 20.6, style: 'fist' }], piton: [-0.72, 8.4],
    intro: 'Morning in Taipei, and the pavement is still empty. The glass leans back just enough.', relic: ['The numbers', '508 metres and 101 floors. When it was finished in 2004 no building on earth was taller, and it stayed that way until 2010.'],
  },
  {
    id: 't-coin', name: 'The Coin', pitch: 'Floors 22 to 26', grade: '5.10', x: 5.3, y: 92, len: 21, hour: 9.1, side: 1, wx: { cover: 0.28, storm: 0, haze: 1.8, mist: 0.8 }, openTop: 21, coin: { u: -5.3, v: 12, r: 5 },
    path: [P(0.35, 0), P(0.35, 5), P(0.45, 12), P(0.3, 21)], ledges: [{ v: 0, d: 1.1 }, { v: 9.6, d: 0.2, u0: 0.1, u1: 1.6 }, { v: 21, d: 1.4 }],
    zones: [{ to: 4, style: 'face' }, { to: 6.6, style: 'flag', g: 1 }, { to: 9.4, style: 'dropknee' }, { to: 13, style: 'face' }, { to: 15.4, style: 'flag', g: -1 }, { to: 21, style: 'face' }], piton: [1.5, 11.8],
    intro: 'A gold coin as wide as a bus is long. Climb past its edge to the first terrace.', relic: ['Four coins', 'One for each side, where the sloping base meets the tower. Old Chinese coins had a square hole, and stood for good fortune.'],
  },
  {
    id: 't-cloud', name: 'The First Cloud', pitch: 'Floors 26 to 31', grade: '5.11a', x: -4.8, y: 113, len: 20.6, hour: 9.9, side: -1, wx: { cover: 0.34, storm: 0, haze: 1.7, mist: 0.6 },
    path: [P(0, 0), P(0, 20.6)], cracks: [{ w: [[0, 0.08], [3, 0.094], [8, 0.1], [9.6, 0.15], [12.4, 0.17], [13.4, 0.1], [16, 0.085], [18, 0.056], [20.6, 0.05]], depth: 0.34, side: 0 }], roof: { v: 13.6, d: 0.42, u0: -2.4, u1: 2.4 },
    ledges: [{ v: 0, d: 2, solid: true }, { v: 20.6, d: 1.3 }], zones: [{ to: 9.2, style: 'fist' }, { to: 12.9, style: 'offwidth' }, { to: 15.2, style: 'heel' }, { to: 18, style: 'fist' }, { to: 20.6, style: 'hands' }], piton: [-0.9, 7.2],
    intro: 'The wall starts to lean out over the city. A golden cloud hangs in the way.', relic: ['Ruyi', 'The curled clouds all over the tower are ruyi, an old charm that means as you wish. Each one outside is at least eight metres tall.'],
  },
  {
    id: 't-bamboo', name: 'The Bamboo Box', pitch: 'Floors 43 to 48', grade: '5.11c', x: 5.6, y: 188.2, len: 21, hour: 11.3, side: 1, wx: { cover: 0.42, storm: 0, haze: 1.5, mist: 0.3 },
    path: [P(0, 0), P(0, 21)], cracks: [{ w: [[0, 0.032], [8.6, 0.03], [9.4, 0.024], [16.4, 0.022], [17.5, 0.048], [21, 0.056]], depth: 0.26, side: 0 }], corner: { l: 1, r: 0 },
    ledges: [{ v: 0, d: 4.4, solid: true }, { v: 9.3, d: 0.2, u0: -1.4, u1: 0.9 }, { v: 21, d: 1.3 }], zones: [{ to: 9, style: 'layback' }, { to: 11.4, style: 'flag', g: 1 }, { to: 17, style: 'fingers' }, { to: 21, style: 'hands' }], piton: [1.0, 13.4],
    intro: 'Eight boxes of eight floors, stacked like bamboo. Every one of them leans out over the street.', relic: ['Eight eights', 'Eight segments of eight floors, because eight sounds like fortune in Chinese. They also make the tower look like a stalk of bamboo.'],
  },
  {
    id: 't-slot', name: 'The Service Slot', pitch: 'Floors 51 to 56', grade: '5.9', x: -5.2, y: 221.8, len: 21, hour: 12.6, side: -1, wx: { cover: 0.4, storm: 0, haze: 1.5, mist: 0.2 },
    path: [P(0, 0), P(0, 21)], chimney: { v0: 1.6, v1: 19.4, w: [[0, 0.78], [6, 0.72], [11, 0.64], [15, 0.72], [21, 0.8]], d: 1.35 }, ledges: [{ v: 0, d: 4.4, solid: true }, { v: 21, d: 1.4 }], zones: [{ to: 2.9, style: 'face' }, { to: 19.2, style: 'chimney' }, { to: 21, style: 'face' }], piton: [0.72, 14.5],
    intro: 'A gap just wide enough for one window cleaner. Back on one side, feet on the other.', relic: ['2004', 'The French climber Alain Robert was the first to climb the tower, in heavy rain and with a safety rope. It took him four hours.'],
  },
  {
    id: 't-dragon', name: 'Over the Dragon', pitch: 'Floors 61 to 66', grade: '5.11d', x: 0, y: 268, len: 21, hour: 14.4, side: 1, wx: { cover: 0.5, storm: 0.1, haze: 1.6, mist: 0.2 }, openTop: 21,
    path: [P(0, 0), P(0, 21)], cracks: [{ v0: 7.6, w: [[0, 0.03], [8, 0.026], [13, 0.024], [14, 0.05], [21, 0.056]], depth: 0.26, side: 0 }], roof: { v: 15.2, d: 0.44, u0: -2.8, u1: 2.8 },
    ledges: [{ v: 0, d: 1.1 }, { v: 7.4, d: 0.2, u0: -1.2, u1: 1.2 }, { v: 21, d: 1.4 }], zones: [{ to: 4.2, style: 'dropknee' }, { to: 7.8, style: 'face' }, { to: 14.4, style: 'fingers' }, { to: 16.8, style: 'heel' }, { to: 21, style: 'hands' }], piton: [1.25, 11.0],
    intro: 'The biggest roof on the tower, with a dragon on each corner watching you try.', relic: ['25 January 2026', 'Alex Honnold climbed the whole tower with no rope, live on television. From the street to the tip took him about an hour and a half.'],
  },
  {
    id: 't-glass', name: 'The Last Box', pitch: 'Floors 83 to 88', grade: '5.12a', x: -5.6, y: 356.2, len: 21, hour: 16.15, side: -1, wx: { cover: 0.46, storm: 0.3, haze: 1.7, mist: 0.25 },
    path: [P(0, 0), P(0, 21)], cracks: [{ w: [[0, 0.02], [6, 0.018], [9, 0.02], [12, 0.018], [16, 0.022], [21, 0.03]], depth: 0.2, side: 0 }], ledges: [{ v: 0, d: 4.4, solid: true }, { v: 21, d: 1.3 }],
    zones: [{ to: 6.5, style: 'stem' }, { to: 9.2, style: 'dropknee' }, { to: 12.2, style: 'stem' }, { to: 15, style: 'dropknee' }, { to: 21, style: 'stem' }], piton: [-0.95, 16.2],
    intro: 'The wind arrives up here. Behind this glass hangs a steel ball that weighs 660 tonnes.', relic: ['The pendulum', 'A 5.5 metre steel ball hangs between floors 88 and 92 and swings against the wind. In a typhoon in August 2015 it moved a whole metre.'],
  },
  {
    id: 't-sill', name: 'The Window Sill', pitch: 'Under floor 91', grade: '5.10', x: -11.6, y: 384.2, len: 5.6, hour: 16.95, side: 1, wx: { cover: 0.4, storm: 0.2, haze: 1.8, mist: 0.3 }, traverse: true, openTop: 5.6,
    ledgeLine: { from: 6.4, to: -6.4, v: 0, d: [[6.4, 0.95], [3.4, 0.62], [1.2, 0.36], [-0.6, 0.20], [-3.4, 0.17], [-4.6, 0.34], [-6.4, 0.7]] }, path: [P(6.2, 0), P(-5.6, 0), P(-5.7, 1.5), P(-5.5, 5.6)],
    cracks: [{ u: -5.6, v0: 0.2, w: [[0, 0.17], [2, 0.2], [4, 0.17], [5.6, 0.12]], depth: 0.4, side: 0, straight: true }], ledges: [{ v: 5.6, d: 1.0, u0: -9, u1: -2 }], zones: [{ style: 'ledge' }], piton: [1.9, 0.72],
    intro: 'Forty feet sideways on a sill, twelve hundred feet above the traffic. It gets narrower.', relic: ['Floor 91', 'The open air deck is just above you, at 392 metres. People take the lift. It needs 37 seconds to reach floor 89.'],
  },
  {
    id: 't-spire', name: 'The Spire', pitch: 'To the very top', grade: '5.10', x: 0, y: 487, len: 21, hour: 17.62, side: -1, wx: { cover: 0.3, storm: 0.05, haze: 1.6, mist: 0.3 }, spire: true, openTop: 21.2,
    path: [P(0, 0), P(0, 21)], ledges: [{ v: 0, d: 0.75 }, { v: 4.4, d: 0.2, u0: -0.62, u1: 0.62 }, { v: 8.8, d: 0.2, u0: -0.6, u1: 0.6 }, { v: 13.2, d: 0.2, u0: -0.56, u1: 0.56 }, { v: 17.4, d: 0.2, u0: -0.52, u1: 0.52 }, { v: 21, d: 0.62 }], zones: [{ to: 11, style: 'face' }, { to: 21, style: 'blocks' }], piton: [0.55, 9.6],
    intro: 'One steel mast, narrower with every ring. The whole city is switching on its lights.', relic: ['Midnight', 'Every New Year’s Eve the tower itself is the firework. The rockets start from its own balconies, all the way up.'],
  },
];
/** the climbs there are. what the sun does, and the words that change with the place */
export const ROUTES = {
  dome: { id: 'dome', name: 'Half Dome', save: 'nf.save', hours: { title: 19.35, select: 17.4, top: 19.98 }, title: 'A day on the Northwest Face of Half Dome, Yosemite. Two thousand feet of granite and no rope.', top: 'More than 8,800 feet above the sea, with the whole of Yosemite turning gold.', find: 'Old pitons', home: 'Back to the valley', leave: 'Leave the wall', list: DOME },
  tower: { id: 'tower', name: 'Taipei 101', save: 'nf.save.tower', hours: { title: 17.5, select: 8.2, top: 18.15 }, title: 'A day on Taipei 101, from morning to the city lights. Sixteen hundred feet of glass and steel and no rope.', top: '1,667 feet above the street, with all of Taipei lit up below.', find: 'Lucky coins', home: 'Back to the street', leave: 'Leave the tower', list: TOWER },
};
/** The stretches of whichever climb is chosen. The same array always, refilled, so everything that holds it follows. */
export const SECTIONS = [...DOME];
export const route = { ...ROUTES.dome };
export function setRoute(id) { const r = ROUTES[id] || ROUTES.dome; Object.assign(route, r); SECTIONS.splice(0, SECTIONS.length, ...r.list); return route; }
export const byId = (id) => SECTIONS.findIndex((s) => s.id === id);
