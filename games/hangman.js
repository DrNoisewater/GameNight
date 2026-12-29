// Hangman ("Balloon Rescue" look on the TV): guess the secret word before the balloon loses all its ropes.
// The secret is chosen by the computer (built-in categories) or by one player on their phone.
'use strict';
const { rand } = require('../lib/util');

const MAX_LIVES = 7;
const BANK = {
  'Animals': 'elephant,giraffe,penguin,kangaroo,dolphin,octopus,hedgehog,butterfly,crocodile,flamingo,squirrel,chameleon,peacock,jellyfish,grasshopper,polar bear,sea horse,tree frog,guinea pig,black panther',
  'Food & Drink': 'spaghetti,pancakes,chocolate,watermelon,popcorn,cheeseburger,lemonade,sandwich,pineapple,meatballs,blueberry muffin,apple pie,ice cream sundae,hot chocolate,fruit salad,garlic bread,potato salad,maple syrup,orange juice,cinnamon roll',
  'Places': 'lighthouse,mountain,desert island,library,airport,playground,castle,aquarium,volcano,farmyard,train station,waterfall,rain forest,coral reef,city park,space station,ski resort,market square,fishing village,secret garden',
  'Around the House': 'bookshelf,refrigerator,toothbrush,staircase,umbrella,blanket,flashlight,wardrobe,doorbell,bathtub,washing machine,kitchen table,garden hose,picture frame,alarm clock,front door,window sill,coat hanger,laundry basket,light switch',
  'Sports & Games': 'basketball,swimming,volleyball,skateboard,badminton,gymnastics,trampoline,bowling,archery,hopscotch,tug of war,table tennis,hide and seek,roller skates,cricket bat,ice skating,jigsaw puzzle,board game,relay race,tennis court',
  'Nature': 'rainbow,thunderstorm,sunflower,snowflake,waterfall,tornado,mushroom,seashell,full moon,shooting star,autumn leaves,morning dew,wild flower,river bank,pine forest,sand dune,tide pool,northern lights,rock pool,cloud cover',
  'Jobs': 'firefighter,carpenter,astronaut,photographer,electrician,pilot,librarian,baker,dentist,farmer,lighthouse keeper,bus driver,fashion designer,ice cream seller,tour guide,postal worker,deep sea diver,piano tuner,news reporter,mountain guide',
  'Things That Go': 'bicycle,helicopter,submarine,tractor,motorbike,sailboat,rocket ship,ambulance,hot air balloon,steam train,fire engine,school bus,cable car,garbage truck,ferry boat,racing car,snow plough,hovercraft,paddle boat,tram',
  'Fun & Fantasy': 'dragon,unicorn,treasure map,magic wand,pirate ship,haunted house,mermaid,wizard hat,flying carpet,crystal ball,fairy tale,giant beanstalk,robot butler,talking parrot,time machine,secret door,moon rover,genie lamp,gingerbread house,enchanted forest',
  'Hobbies': 'gardening,painting,knitting,photography,baking,origami,bird watching,stamp collecting,pottery,camping,fishing,juggling,karaoke,scrapbook,yoga class,model railway,face painting,chess club,magic trick,sewing machine',
  'Clothes': 'raincoat,sweater,sandals,scarf,pajamas,sunglasses,baseball cap,wool socks,winter boots,swimming trunks,bow tie,party dress,woolly hat,leather belt,school uniform,flip flops,denim jacket,fluffy slippers,rain boots,top hat',
  'Music': 'trumpet,violin,tambourine,saxophone,harmonica,drum kit,piano,guitar solo,marching band,choir,xylophone,accordion,sing along,lullaby,orchestra,bagpipes,music box,street busker,dance floor,recorder',
};
const CATS = Object.keys(BANK);
const POOL = [];
for (const c of CATS) for (const w of BANK[c].split(',')) POOL.push({ category: c, word: w.trim().toUpperCase() });

function clean(text) {
  return String(text || '').toUpperCase().replace(/[^A-Z' -]/g, '').replace(/\s+/g, ' ').replace(/^[ '-]+|[ '-]+$/g, '');
}
const lettersOf = (w) => (w.match(/[A-Z]/g) || []);
const isLetter = (ch) => ch >= 'A' && ch <= 'Z' && ch.length === 1;

function guessersOf(st) { return st.order.filter(id => id !== st.setter); }

function startRound(st) {
  st.guessed = []; st.wrong = []; st.wrongWords = []; st.lives = MAX_LIVES; st.outcome = null; st.solver = null; st.wakeAt = null;
  if (st.source === 'computer') {
    const unused = POOL.filter(p => !st.used.includes(p.word));
    const p = (unused.length ? unused : POOL)[rand((unused.length ? unused : POOL).length)];
    st.used.push(p.word); st.secret = p.word; st.category = p.category; st.setter = null; st.phase = 'guess';
  } else {
    st.setter = st.order[st.round % st.order.length]; st.secret = null; st.category = null; st.phase = 'setup';
  }
  const g = guessersOf(st);
  st.turnPid = st.phase === 'guess' ? g[st.round % g.length] : null;
}

function endRound(st, outcome, solver) {
  st.phase = 'reveal'; st.outcome = outcome; st.solver = solver || null;
  if (outcome === 'lost' && st.setter) st.scores[st.setter] += 5;
  st.history.push({ word: st.secret, category: st.category, outcome, by: solver || null });
  st.wakeAt = Date.now() + 11000;
  st.turnPid = null;
}
function advance(st) {
  st.wakeAt = null;
  st.round += 1;
  if (st.round >= st.rounds) { st.finished = true; st.phase = 'done'; }
  else startRound(st);
}
function nextTurn(st) {
  const g = guessersOf(st);
  if (st.mode !== 'turns' || !g.length) return;
  st.turnPid = g[(g.indexOf(st.turnPid) + 1) % g.length];
}
function hiddenCount(st) {
  return [...st.secret].filter(ch => isLetter(ch) && !st.guessed.includes(ch)).length;
}

module.exports = {
  id: 'hangman',
  name: 'Hangman',
  category: 'words',
  blurb: 'Guess the secret word before the balloon loses its ropes.',
  help: [
    'Guess letters to uncover the secret word or phrase. The category is your clue.',
    'Each wrong letter or wrong solve snaps one rope. Lose all 7 and the balloon floats away.',
    'Score 1 point for every spot your letter fills. Finishing or solving the word scores 3 more.',
    'Solving early also scores 1 for each letter still hidden. In "Players pick" mode, the chooser gets 5 if nobody solves it.',
    'Most points after the last round wins.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    options: [
      { id: 'source', label: 'Who picks the word?', default: 'computer', choices: [{ value: 'computer', label: 'The computer' }, { value: 'players', label: 'Players take turns' }] },
      { id: 'mode', label: 'Guessing', default: 'turns', choices: [{ value: 'turns', label: 'Take turns' }, { value: 'race', label: 'Free-for-all' }] },
      { id: 'rounds', label: 'Rounds (when the computer picks)', default: '3', choices: [{ value: '3', label: '3' }, { value: '5', label: '5' }, { value: '8', label: '8' }] },
    ],
    note: 'Everyone plays from their phone. With "Players take turns", each player picks one secret (needs 2 or more).',
  },
  MAX_LIVES, POOL, clean,

  create(seats, opts = {}) {
    if (!seats.length || seats.length > 8) throw new Error('Hangman is for 1 to 8 players.');
    const source = opts.source === 'players' && seats.length >= 2 ? 'players' : 'computer';
    const mode = opts.mode === 'race' ? 'race' : 'turns';
    const rounds = source === 'players' ? seats.length : ([3, 5, 8].includes(Number(opts.rounds)) ? Number(opts.rounds) : 3);
    const st = {
      order: [...seats], source, mode, rounds, round: 0, scores: Object.fromEntries(seats.map(id => [id, 0])),
      used: [], history: [], last: null, seq: 0, finished: false, wakeAt: null,
    };
    startRound(st);
    return st;
  },

  tick(prev) {
    if (prev.phase !== 'reveal') return { ...prev, wakeAt: null };
    const st = JSON.parse(JSON.stringify(prev)); advance(st); return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = JSON.parse(JSON.stringify(prev));
    const isGuesser = pid !== st.setter;

    if (a.type === 'secret') {
      if (st.phase !== 'setup') throw new Error('The word is already chosen.');
      if (pid !== st.setter) throw new Error('Only the word-picker can do that.');
      const w = clean(a.word);
      if (lettersOf(w).length < 3 || w.length > 28) throw new Error('Use 3 to 28 letters.');
      if (w.split(' ').some(x => x.length > 16)) throw new Error('That word is too long to fit.');
      st.secret = w;
      st.category = String(a.category || '').replace(/[^\w &'-]/g, '').trim().slice(0, 22) || 'Mystery';
      st.phase = 'guess';
      const g = guessersOf(st); st.turnPid = g[st.round % g.length];
      st.seq += 1; st.last = { kind: 'secret', pid, seq: st.seq };
      return st;
    }

    if (a.type === 'next') {
      if (st.phase !== 'reveal') throw new Error('Not yet.');
      advance(st); return st;
    }

    if (a.type !== 'letter' && a.type !== 'solve') throw new Error('Unknown action.');
    if (st.phase !== 'guess') throw new Error(st.phase === 'setup' ? 'Waiting for the secret word.' : 'Round is over.');
    if (!isGuesser) throw new Error("You picked the word. Sit back and watch.");
    if (st.mode === 'turns' && st.turnPid !== pid) throw new Error("It's not your turn.");
    st.seq += 1;

    if (a.type === 'letter') {
      const L = String(a.letter || '').toUpperCase();
      if (!isLetter(L)) throw new Error('Pick a letter.');
      if (st.guessed.includes(L) || st.wrong.includes(L)) throw new Error('That letter was already tried.');
      const n = [...st.secret].filter(ch => ch === L).length;
      if (n) {
        st.guessed.push(L); st.scores[pid] += n;
        st.last = { kind: 'letter', pid, letter: L, hit: true, count: n, seq: st.seq };
        if (hiddenCount(st) === 0) { st.scores[pid] += 3; endRound(st, 'won', pid); }
      } else {
        st.wrong.push(L); st.lives -= 1;
        st.last = { kind: 'letter', pid, letter: L, hit: false, count: 0, seq: st.seq };
        if (st.lives <= 0) endRound(st, 'lost', null); else nextTurn(st);
      }
      return st;
    }

    const attempt = clean(a.word);
    if (!lettersOf(attempt).length) throw new Error('Type your answer first.');
    if (attempt === st.secret) {
      const hidden = hiddenCount(st);
      st.scores[pid] += 3 + hidden;
      for (const ch of st.secret) if (isLetter(ch) && !st.guessed.includes(ch)) st.guessed.push(ch);
      st.last = { kind: 'solve', pid, hit: true, word: attempt, seq: st.seq };
      endRound(st, 'won', pid);
    } else {
      st.wrongWords.push(attempt); st.lives -= 1;
      st.last = { kind: 'solve', pid, hit: false, word: attempt, seq: st.seq };
      if (st.lives <= 0) endRound(st, 'lost', null); else nextTurn(st);
    }
    return st;
  },

  publicView(st) {
    const reveal = st.phase === 'reveal' || st.finished;
    const slots = st.secret ? [...st.secret].map(ch => {
      if (!isLetter(ch)) return { c: ch, sep: true };
      const hit = st.guessed.includes(ch);
      return hit ? { c: ch } : reveal ? { c: ch, missed: true } : { c: '' };
    }) : [];
    const v = {
      game: 'hangman', order: st.order, phase: st.phase, source: st.source, mode: st.mode, round: st.round, rounds: st.rounds,
      setter: st.setter, category: st.category, slots, wrong: st.wrong, wrongWords: st.wrongWords, hits: st.guessed,
      lives: st.lives, maxLives: MAX_LIVES, scores: st.scores, last: st.last, outcome: st.outcome, solver: st.solver,
      current: st.finished ? null : st.phase === 'setup' ? st.setter : st.phase === 'guess' && st.mode === 'turns' ? st.turnPid : null,
      history: st.history.slice(-8), finished: st.finished, seq: st.seq,
      revealWord: reveal ? st.secret : null, nextAt: st.phase === 'reveal' ? st.wakeAt : null,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best })).sort((a, b) => b.score - a.score);
      v.resultNote = 'Every round played';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (pid === st.setter && st.secret) v.secret = st.secret;
    return v;
  },
};
