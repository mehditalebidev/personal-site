// Barcelona — schematic map, not to scale.
// Coordinates are in a 1600 × 1100 map space; north is up, the sea is to the south-east.
// A place's (x, y) is its station dot: the landmark stands just above it (shifted by `dx` to keep
// lines clear), the name plate below.

export default {
  id: 'barcelona',
  name: 'Barcelona',
  paper: '#f6e7c8',
  width: 1600,
  height: 1100,
  bounds: { x: 60, y: -10, w: 1540, h: 1120 }, // initial framing

  places: [
    { id: 'tibidabo', name: 'Tibidabo', art: 'tibidabo', x: 250, y: 190 },
    { id: 'guell', name: 'Park Güell', art: 'guell', x: 720, y: 190 },
    { id: 'sagrada', name: 'Sagrada Família', art: 'sagrada', x: 1120, y: 350, dx: -62 },
    { id: 'pedrera', name: 'La Pedrera', art: 'pedrera', x: 660, y: 430, dx: -48 },
    { id: 'campnou', name: 'Camp Nou', art: 'campnou', x: 200, y: 560 },
    { id: 'batllo', name: 'Casa Batlló', art: 'batllo', x: 660, y: 640, dx: -72 },
    { id: 'arc', name: 'Arc de Triomf', art: 'arc', x: 1240, y: 640, dx: -68 },
    { id: 'catedral', name: 'The Cathedral', art: 'catedral', x: 960, y: 760 },
    { id: 'boqueria', name: 'La Boqueria', art: 'boqueria', x: 640, y: 840, dx: -72 },
    { id: 'montjuic', name: 'Montjuïc Castle', art: 'montjuic', x: 260, y: 900 },
    { id: 'colom', name: 'Columbus Column', art: 'colom', x: 760, y: 1010, dx: 62 },
    { id: 'barceloneta', name: 'Barceloneta', art: 'barceloneta', x: 1250, y: 960 },
  ],

  // Lettered connections. `via` = bend points between the two dots.
  lines: [
    { id: 'A', a: 'sagrada', b: 'pedrera', mode: 'metro', minutes: 7, via: [[1040, 430]], timetable: { first: '05:00', every: 6, last: '23:54' } },
    { id: 'B', a: 'sagrada', b: 'guell', mode: 'bus', minutes: 14, via: [[1170, 300], [1170, 230], [1130, 190]], timetable: { first: '06:00', every: 15, last: '23:45' } },
    { id: 'C', a: 'sagrada', b: 'arc', mode: 'foot', minutes: 12, via: [[1240, 470]], tagAt: 0.62 },
    { id: 'D', a: 'pedrera', b: 'batllo', mode: 'foot', minutes: 5 },
    { id: 'E', a: 'pedrera', b: 'guell', mode: 'taxi', minutes: 10, via: [[720, 370]] },
    { id: 'F', a: 'batllo', b: 'boqueria', mode: 'foot', minutes: 9, via: [[640, 700]] },
    { id: 'G', a: 'batllo', b: 'campnou', mode: 'metro', minutes: 15, via: [[330, 640], [250, 600]], timetable: { first: '05:00', every: 10, last: '23:50' } },
    { id: 'H', a: 'batllo', b: 'catedral', mode: 'bike', minutes: 7, via: [[840, 640]] },
    { id: 'I', a: 'arc', b: 'catedral', mode: 'foot', minutes: 8, via: [[1120, 760]] },
    { id: 'J', a: 'arc', b: 'barceloneta', mode: 'bike', minutes: 9, via: [[1290, 700], [1290, 900]] },
    { id: 'K', a: 'catedral', b: 'boqueria', mode: 'foot', minutes: 6, via: [[880, 840]] },
    { id: 'L', a: 'boqueria', b: 'colom', mode: 'foot', minutes: 7, via: [[700, 900]], tagAt: 0.74 },
    { id: 'M', a: 'colom', b: 'barceloneta', mode: 'ferry', minutes: 12, via: [[900, 1040], [1150, 1040]], timetable: { first: '06:00', every: 20, last: '23:40' } },
    { id: 'N', a: 'barceloneta', b: 'montjuic', mode: 'cable', minutes: 10, via: [[1060, 900], [420, 900]], tagAt: 0.3, timetable: { first: '07:00', every: 15, last: '23:30' } },
    { id: 'O', a: 'colom', b: 'montjuic', mode: 'taxi', minutes: 8, via: [[420, 1010]] },
    { id: 'P', a: 'montjuic', b: 'campnou', mode: 'bus', minutes: 16, via: [[200, 900]], timetable: { first: '06:00', every: 12, last: '23:48' } },
    { id: 'Q', a: 'campnou', b: 'tibidabo', mode: 'taxi', minutes: 18, via: [[110, 560], [110, 190]] },
    { id: 'R', a: 'tibidabo', b: 'guell', mode: 'bus', minutes: 12, timetable: { first: '06:00', every: 20, last: '23:40' } },
    { id: 'S', a: 'pedrera', b: 'campnou', mode: 'tram', minutes: 13, via: [[330, 430], [290, 470], [290, 560]], timetable: { first: '05:05', every: 10, last: '23:55' } },
  ],

  // Scenery (map space). Simple polygons; the renderer smooths nothing, so keep them chunky.
  sea: [[880, 1100], [1000, 1060], [1080, 990], [1180, 1010], [1330, 990], [1420, 900], [1600, 780], [1600, 1100]],
  seaLabel: { text: 'MEDITERRANEAN', x: 1470, y: 1070 },
  port: [[700, 1100], [720, 1060], [820, 1060], [900, 1075], [1000, 1060], [880, 1100]],
  parks: [
    { name: 'Collserola', points: [[0, 0], [520, 0], [470, 70], [380, 110], [300, 100], [180, 130], [60, 120], [0, 160]] },
    { name: 'Park Güell', points: [[620, 90], [800, 80], [860, 140], [830, 240], [700, 250], [610, 200]] },
    { name: 'Montjuïc', points: [[110, 820], [230, 780], [380, 800], [470, 880], [440, 990], [330, 1050], [180, 1040], [90, 950]] },
    { name: 'Ciutadella', points: [[1170, 690], [1320, 680], [1350, 780], [1210, 800]] },
  ],
  // The Eixample: the chamfered-block grid between the old town and Gràcia.
  eixample: { x: 360, y: 300, w: 1000, h: 380, block: 46, angle: -45 },
  // La Rambla: the boulevard from the old town to the port.
  avenues: [
    [[600, 700], [640, 840], [760, 1010]],
    [[200, 560], [660, 430], [1120, 350], [1560, 250]],
  ],
};
