// The practice case from the How to play page (also the README's worked example, section 4).
// A tiny made-up map: it borrows Barcelona's landmarks but not its geography.

export const practiceCity = {
  id: 'practice',
  name: 'Practice map',
  paper: '#f6e7c8',
  width: 1040,
  height: 800,
  places: [
    { id: 'guell', name: 'Park Güell', art: 'guell', x: 150, y: 190 },
    { id: 'pedrera', name: 'La Pedrera', art: 'pedrera', x: 520, y: 190 },
    { id: 'campnou', name: 'Camp Nou', art: 'campnou', x: 890, y: 190 },
    { id: 'sagrada', name: 'Sagrada Família', art: 'sagrada', x: 150, y: 450, dx: -70 },
    { id: 'batllo', name: 'Casa Batlló', art: 'batllo', x: 520, y: 450, dx: -70 },
    { id: 'boqueria', name: 'La Boqueria', art: 'boqueria', x: 520, y: 700, dx: -70 },
    { id: 'barceloneta', name: 'Barceloneta', art: 'barceloneta', x: 890, y: 700 },
  ],
  lines: [
    { id: 'A', a: 'sagrada', b: 'batllo', mode: 'metro', minutes: 8 },
    { id: 'B', a: 'sagrada', b: 'guell', mode: 'bus', minutes: 10 },
    { id: 'C', a: 'batllo', b: 'pedrera', mode: 'foot', minutes: 5 },
    { id: 'D', a: 'batllo', b: 'boqueria', mode: 'foot', minutes: 10 },
    { id: 'E', a: 'guell', b: 'pedrera', mode: 'taxi', minutes: 12 },
    { id: 'F', a: 'boqueria', b: 'barceloneta', mode: 'bike', minutes: 6 },
    { id: 'G', a: 'pedrera', b: 'campnou', mode: 'metro', minutes: 18 },
  ],
  sea: [[700, 800], [760, 770], [860, 790], [960, 760], [1060, 720], [1100, 800]],
  parks: [{ name: 'Park Güell', points: [[40, 70], [250, 60], [290, 150], [250, 250], [60, 250], [20, 160]] }],
  eixample: { x: 300, y: 300, w: 440, h: 300, block: 46, angle: -45 },
  avenues: [],
};

export const practiceCase = {
  id: 'P-01',
  city: 'practice',
  title: 'The Last Tour',
  skulls: 1,
  crime: { place: 'sagrada', time: '22:00' },
  brief: 'A tour guide was found on the steps of the Sagrada Família after the last night tour. You know who did it: a pickpocket she had caught that afternoon. Where did he go?',
  clues: [
    { type: 'seen_at', place: 'batllo', time: '22:08', text: 'The camera above Casa Batlló caught the killer at 22:08.' },
    { type: 'not_seen', place: 'boqueria', text: 'A street sweeper at La Boqueria swears no one passed by all night.' },
    { type: 'leg_count', n: 3, text: 'The killer made exactly three journeys.' },
    { type: 'arrived_by', time: '22:27', text: 'The killer’s phone went dark inside the hideout at 22:27.' },
  ],
  solution: {
    route: ['A', 'C', 'E'],
    hideout: 'guell',
    steps: [
      { text: 'Being at Casa Batlló at 22:08 means the first leg was metro A (22:00 + 8′). Going round by Park Güell and La Pedrera would get there at 22:27.', lines: ['A'], places: ['batllo'] },
      { text: 'No one passed La Boqueria, so line D is out. The only way on from Casa Batlló is C, reaching La Pedrera at 22:13.', lines: ['D', 'C'], places: ['boqueria', 'pedrera'] },
      { text: 'Exactly three journeys means one more leg: G to Camp Nou (22:31) or E to Park Güell (22:25).', lines: ['G', 'E'], places: ['campnou', 'guell'] },
      { text: 'The phone died inside the hideout at 22:27, which rules out Camp Nou at 22:31. The killer is hiding at Park Güell.', lines: ['E'], places: ['guell'] },
    ],
  },
};
