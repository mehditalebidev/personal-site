// The three Barcelona cases of the vertical slice.
// Every case must pass `npm run check`: one hideout, authored route, no redundant clue.

export default [
  {
    id: 'B-01',
    city: 'barcelona',
    title: 'The Florist of Gràcia',
    skulls: 1,
    crime: { place: 'sagrada', time: '22:00' },
    // Design notes and the computed analysis: docs/cases/B-01.md
    brief: 'Rosa Puig, a florist from Gràcia, was found among her roses at the foot of the Nativity façade. Everyone knows who did it: her nephew Marc. Nobody knows where he went.',
    clues: [
      { type: 'seen_at', place: 'pedrera', time: '22:07', text: 'The camera above La Pedrera’s door caught the killer at 22:07.' },
      {
        type: 'mode', mode: 'bike', used: true, family: 'evidence',
        text: 'A bike-share receipt in his coat pocket: he rode a shared bike that night.',
        // "A receipt" could be read as exactly one ride; the answer must not depend on it.
        alt: [{ type: 'mode_count', mode: 'bike', n: 1 }],
      },
      { type: 'arrived_by', time: '22:21', text: 'His phone last pinged a mast at 22:21. By then he was already inside his hideout.' },
    ],
    solution: {
      route: ['A', 'D', 'H'],
      hideout: 'catedral',
      steps: [
        { text: 'The camera puts him at La Pedrera at 22:07, just seven minutes after the crime. Only metro A is that fast (22:00 → 22:07); every other way arrives at 22:24 or later. Leg 1 is A.', lines: ['A'], places: ['pedrera'] },
        { text: 'From 22:07 he has 14 minutes to ride a bike and be inside his hideout. The bike lines are H and J. J starts at the Arc de Triomf, and from La Pedrera the earliest he could reach the Arc is 22:27, too late. H starts at Casa Batlló, a five-minute walk away.', lines: ['H', 'J'], places: ['batllo', 'arc'] },
        { text: 'So he walked D to Casa Batlló (22:12) and cycled H to the Cathedral, arriving at 22:19, two minutes inside the deadline.', lines: ['D', 'H'], places: ['batllo', 'catedral'] },
        { text: 'Could he have gone on? From the Cathedral, K reaches La Boqueria at 22:25 and I reaches the Arc at 22:27, both after 22:21. He’s hiding at the Cathedral.', lines: ['K', 'I'], places: ['catedral'] },
        { text: 'Why not Barceloneta? With only the bike and the clock it fits perfectly: walk C to the Arc (22:12), cycle J, arrive at exactly 22:21. The camera at La Pedrera is what rules it out.', lines: ['C', 'J'], places: ['barceloneta', 'pedrera'] },
      ],
    },
    epilogue: 'Police found Marc in the Cathedral cloister, crouched behind the fountain. The thirteen white geese that live there gave him away.',
  },

  {
    id: 'B-02',
    city: 'barcelona',
    title: 'The 22:20 Boat',
    skulls: 2,
    crime: { place: 'boqueria', time: '21:40' },
    // Design notes and the computed analysis: docs/cases/B-02.md
    brief: 'Pep Soler, the best fishmonger on La Rambla, was found behind his shuttered stall at La Boqueria. His partner, Andreu, did it: half the market heard them fight that afternoon. Where he went is another matter.',
    clues: [
      { type: 'departed', line: 'M', time: '22:20', text: 'A ferry ticket in his coat pocket: line M, boarded at 22:20.' },
      { type: 'leg_count', n: 5, text: 'His phone’s location history shows exactly five journeys that night, walks included.' },
      {
        type: 'mode', mode: 'taxi', used: true,
        text: 'A taxi driver remembers driving him that night. He smelled of diesel and fish.',
        // "Driving him" could be read as exactly one taxi ride; the answer must not depend on it.
        alt: [{ type: 'mode_count', mode: 'taxi', n: 1 }],
      },
    ],
    solution: {
      route: ['K', 'I', 'J', 'M', 'O'],
      hideout: 'montjuic',
      steps: [
        { text: 'Ferry M leaves at :00, :20 and :40, from either end, and the killer always takes the next boat. Boarding at 22:20 means he reached his pier after 22:00 but by 22:20.', lines: ['M'], places: ['colom', 'barceloneta'] },
        { text: 'Which pier? Walking L, he’d reach Columbus Column at 21:47, and since he never lingers, he’d take the 22:00. Nothing else reaches Columbus Column between 22:01 and 22:20. So he boarded at Barceloneta, and the boat brought him to Columbus Column at 22:32.', lines: ['L', 'M'], places: ['colom', 'barceloneta'] },
        { text: 'He can’t have passed Columbus Column on the way: the boat takes him there, and he never returns to a place. Only K → I → J (22:03) and F → H → I → J (22:13) reach Barceloneta in time.', lines: ['K', 'I', 'J', 'F', 'H'], places: ['barceloneta'] },
        { text: 'Five journeys. K → I → J → M is only four, so he went one leg further. From Columbus Column, L and M lead back to places he’s been, which leaves taxi O to Montjuïc Castle (22:40).', lines: ['O', 'L', 'M'], places: ['colom', 'montjuic'] },
        { text: 'Why not Columbus Column? F → H → I → J → M fits the ticket and the five journeys exactly. Only the taxi rules it out: that route never takes one. He’s hiding at Montjuïc Castle.', lines: ['F', 'H', 'I', 'J', 'M'], places: ['colom', 'montjuic'] },
      ],
    },
    epilogue: 'Police found Andreu at dawn on the castle ramparts, watching the first ferry of the morning cross the harbour without him.',
  },

  {
    id: 'B-03',
    city: 'barcelona',
    title: 'Extra Time',
    skulls: 3,
    crime: { place: 'campnou', time: '22:30' },
    brief: 'A kit man was found in the tunnel of an emptying Camp Nou. The killer left with the crowd, then waited on every timetable in town.',
    clues: [
      { type: 'seen_at', place: 'montjuic', time: '22:58', text: 'A camera at the Montjuïc Castle gate filmed the killer pacing at 22:58.' },
      { type: 'mode', mode: 'bike', used: false, text: 'His ex-partner told police he never learned to ride a bike.' },
      { type: 'mode', mode: 'foot', used: true, text: 'Fresh prints of his size-46 boots: he walked at least one stretch.' },
      { type: 'arrived_by', time: '23:40', text: 'His phone went dark inside the hideout at 23:40.' },
    ],
    solution: {
      route: ['P', 'N', 'M', 'L'],
      hideout: 'boqueria',
      steps: [
        { text: 'Bus P leaves Camp Nou at 22:36 (every 12′) and reaches Montjuïc at 22:52. Every other way to Montjuïc arrives after 22:58.', lines: ['P'], places: ['montjuic'] },
        { text: 'He was still there at 22:58, so he was waiting. Taxi O would have left at once, but cable car N only leaves on the quarter hour: 23:00, reaching Barceloneta at 23:10.', lines: ['N', 'O'], places: ['barceloneta'] },
        { text: 'No bike, so J is out. The only way on is ferry M: the next boat is 23:20, reaching Columbus Column at 23:32.', lines: ['J', 'M'], places: ['colom'] },
        { text: 'He hasn’t walked yet, and taxi O back to Montjuïc would be a revisit. He walks L to La Boqueria and arrives at 23:39.', lines: ['L'], places: ['boqueria'] },
        { text: 'His phone died at 23:40, and any further leg from La Boqueria arrives at 23:45 or later. He’s hiding at La Boqueria.', places: ['boqueria'] },
      ],
    },
  },
];
