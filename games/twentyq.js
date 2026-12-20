// 20 Questions — one player is the answerer and secretly picks a thing; the others ask yes/no questions.
'use strict';
const { shuffle, rand, makeBots } = require('../lib/util');
const traits = require('../lib/twentyq-traits');
const ai = require('../lib/twentyq-ai');

const MAX_Q = 20;
const BANK = {
  Animal: 'cat,dog,elephant,giraffe,penguin,dolphin,octopus,kangaroo,owl,butterfly,shark,rabbit,horse,spider,frog,snail,bee,camel,whale,tiger,parrot,turtle,hedgehog,monkey,duck,crab,lion,bat,seagull,goldfish,zebra,panda,cow,sheep,ladybird,snake,squirrel,fox,wolf,ostrich',
  Food: 'pizza,banana,chocolate bar,pancake,carrot,popcorn,spaghetti,watermelon,cheese,egg,bread,ice cream,apple,pineapple,hamburger,cookie,sandwich,soup,cereal,honey,lemon,potato,strawberry,sausage,rice,pretzel,muffin,tomato,marshmallow,noodles,jam,corn on the cob,toast,orange,grapes,birthday cake,lollipop,coconut,pumpkin pie,garlic',
  'Around the house': 'toothbrush,sofa,spoon,pillow,mirror,kettle,lamp,towel,bookshelf,clock,fridge,teapot,broom,doormat,scissors,candle,vacuum cleaner,washing machine,curtain,bathtub,key,toaster,remote control,blanket,umbrella,frying pan,light bulb,staircase,window,photo frame,hairbrush,soap,calendar,door handle,bin,ironing board,saucepan,alarm clock,rug,plug',
  'Out and about': 'bicycle,school bus,traffic light,park bench,lighthouse,bridge,swimming pool,playground slide,ice cream van,post box,airport,bus stop,fountain,zoo,tent,beach,castle,farm,library,fire station,train,helicopter,skate park,campfire,windmill,tunnel,supermarket,rowing boat,hot air balloon,cinema,market stall,tractor,rollercoaster,caravan,sandcastle,treehouse,hospital,street lamp,cable car,canal',
  'Nature & space': 'moon,rainbow,volcano,snowflake,cloud,sunflower,mountain,waterfall,tornado,oak tree,mushroom,seashell,cactus,sun,comet,planet Mars,river,iceberg,thunder,desert,glacier,coral reef,cave,pebble,acorn,rose,fern,island,puddle,star,ocean,meadow,lightning,dandelion,pine cone,sand dune,galaxy,feather,leaf,meteor',
  'Toys & fun': 'kite,teddy bear,jigsaw puzzle,skateboard,yo-yo,trampoline,paintbrush,drum,guitar,balloon,chess set,marbles,swing,football,snow globe,bubble wand,building blocks,piano,whistle,trumpet,jump rope,puppet,telescope,magic wand,board game,rocking horse,sandpit,frisbee,dominoes,comic book,crayon,roller skates,treasure chest,party hat,confetti,paper plane,music box,toy train,hula hoop,sparkler',
  'Clothes & things you wear': 'sock,hat,glove,scarf,sunglasses,raincoat,wellington boot,backpack,watch,necklace,pajamas,bow tie,sandal,belt,swimsuit,crown,apron,sweater,mitten,umbrella hat,tutu,cape,helmet,ring,button,zip,jeans,pocket,slipper,costume,ribbon,wig,tie,sneakers,bracelet,tiara,overalls,boot,beanie,lab coat',
  'People & jobs': 'astronaut,firefighter,chef,doctor,pirate,teacher,farmer,clown,artist,pilot,baker,knight,dentist,lifeguard,magician,police officer,librarian,scientist,mail carrier,king,wizard,detective,sailor,gardener,nurse,mechanic,photographer,superhero,mermaid,bus driver',
  'Machines & tools': 'hammer,ladder,wheelbarrow,compass,microscope,submarine,rocket,crane,bulldozer,washing line,paint roller,screwdriver,torch,magnet,camera,computer,phone,calculator,clock tower,drone,robot,sewing machine,printer,typewriter,windmill pump,anchor,wheel,bicycle pump,saw',
  'Fantasy & stories': 'dragon,unicorn,fairy,troll,ghost,genie,giant,scarecrow,snowman,gingerbread man,phoenix,mermaid queen,talking tree,magic carpet,castle tower,wishing well,pirate ship,treasure map,crystal ball,flying broomstick,time machine,robot butler,monster under the bed,sea serpent,elf',
};
const POOL = [];
for (const [cat, list] of Object.entries(BANK)) for (const w of list.split(',')) POOL.push({ thing: w.trim(), cat });

const ANS = ['yes', 'no', 'sometimes', 'unknown'];
const cleanText = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
// Guesses match loosely: "a dog", "Dogs" and "dog" all count for dog; "boxes" counts for box.
const forms = (t) => {
  const w = norm(String(t || '').replace(/[-_]/g, ' ')).replace(/^(a|an|the) /, '');
  return new Set([w, w.replace(/s$/, ''), w.replace(/es$/, '')]);
};
const sameThing = (a, b) => { const fb = forms(b); return [...forms(a)].some(x => x.length > 1 && fb.has(x)); };

function startRound(st) {
  st.answerer = st.cpuGuess ? st.order[1] : st.order[st.round];  // (solo games set the computer as answerer in create)
  st.phase = 'pick';
  st.thing = null; st.cat = null;
  st.offer = dealOffer(st);
  st.log = []; st.pending = []; st.guesses = []; st.used = 0; st.finalDone = []; st.outcome = null; st.winner = null; st.wakeAt = null;
  st.qid = 0;
  if (st.cpuGuess) { st.phase = 'think'; st.offer = []; st.cpuHist = []; st.cq = null; }
}
// Computer guesses: work out its next question (or guess). No move left means it is stumped.
function cpuNext(st) {
  const m = ai.nextMove(POOL, st.cpuHist, st.used, MAX_Q);
  if (!m) { endRound(st, 'stumped', null); return; }
  st.cq = m;
}
function dealOffer(st) {
  const pool = POOL.filter(p => !st.seen.includes(p.thing));
  const src = pool.length >= 3 ? pool : POOL;
  const picks = shuffle([...src]).slice(0, 3);
  return picks;
}
function endRound(st, outcome, winner) {
  st.phase = 'reveal'; st.outcome = outcome; st.winner = winner || null;
  if (outcome === 'guessed') {
    st.scores[winner] += Math.max(1, MAX_Q + 1 - st.used);
    st.scores[st.answerer] += Math.floor(st.used / 4);
  } else st.scores[st.answerer] += 8;
  if (st.cpuGuess) { st.cq = null; if (outcome === 'guessed') st.thing = st.lastCq; }
  st.results.push({ answerer: st.answerer, thing: st.thing, outcome, winner: st.winner, used: st.used });
  st.pending = []; st.guesses = [];
  st.wakeAt = st.cpuGuess ? null : Date.now() + 14000;   // computer-guesses waits so you can type what it was
}
function advance(st) {
  st.wakeAt = null; st.round += 1;
  if (st.round >= st.rounds) { st.finished = true; st.phase = 'done'; } else startRound(st);
}
const askers = (st) => st.order.filter(id => id !== st.answerer);
function checkStumped(st) {
  if (st.used >= MAX_Q && st.guesses.length === 0 && askers(st).every(id => st.finalDone.includes(id))) endRound(st, 'stumped', null);
}

// Computer guesses: the player thinks of something and answers the computer's questions.
function cpuAction(st, pid, a) {
  if (pid !== st.answerer) throw new Error("You're watching this game.");
  if (a.type === 'ready') {
    if (st.phase !== 'think') throw new Error('Not now.');
    st.phase = 'ask'; st.last = { kind: 'start', seq: st.seq }; cpuNext(st); return st;
  }
  if (a.type === 'next') {
    if (st.phase !== 'reveal') throw new Error('Not yet.');
    advance(st); return st;
  }
  if (a.type === 'tell') {
    if (st.phase !== 'reveal' || st.outcome !== 'stumped') throw new Error('Not now.');
    const t = cleanText(a.text, 40);
    if (t.length < 2) throw new Error('Type a longer answer.');
    st.thing = t; st.results[st.results.length - 1].thing = t; return st;
  }
  if (a.type !== 'answer') throw new Error('Answer the computer’s question.');
  if (st.phase !== 'ask' || !st.cq) throw new Error('Not now.');
  if (!ANS.includes(a.ans)) throw new Error('Pick Yes, No, Sometimes or Not sure.');
  const cq = st.cq, bot = st.order[0];
  if (cq.kind === 'guess') {
    if (a.ans === 'yes') { st.lastCq = cq.thing; st.last = { kind: 'win', pid: bot, seq: st.seq }; st.log.push({ n: st.used + (st.used < MAX_Q ? 1 : 0), by: bot, text: cq.text, ans: 'yes', cpuWin: true }); if (st.used < MAX_Q) st.used += 1; endRound(st, 'guessed', bot); st.winText = cq.thing; return st; }
    const final = st.used >= MAX_Q;
    if (!final) st.used += 1;
    st.cpuHist.push({ guess: cq.thing });
    st.log.push({ n: st.used, by: bot, text: cq.text, ans: 'no', guess: true });
    st.last = { kind: 'miss', pid: bot, seq: st.seq };
    if (final) { endRound(st, 'stumped', null); return st; }
    cpuNext(st); return st;
  }
  const counts = a.ans !== 'unknown';
  if (counts) st.used += 1;
  st.cpuHist.push({ q: cq.id, ans: a.ans });
  st.log.push({ n: counts ? st.used : null, by: bot, text: cq.text, ans: a.ans });
  st.last = { kind: 'answer', ans: a.ans, n: st.used, seq: st.seq };
  cpuNext(st);
  return st;
}

module.exports = {
  id: 'twentyq',
  name: '20 Questions',
  category: 'party',
  blurb: 'One player thinks of something. Everyone else has 20 yes/no questions to work it out.',
  help: [
    'The answerer secretly picks a thing on their phone: draw from the card bank, or type your own.',
    'Everyone else asks yes/no questions out loud or by typing. The answerer taps Yes, No, Sometimes or Not sure.',
    '"Not sure" does not use up a question. You get 20 in all.',
    'Playing alone? Either the computer picks something and you ask from a list of questions, or you think of something and the computer tries to guess it.',
    'Think you know? Make a guess. A wrong guess costs a question. Fewer questions used means more points. Everyone takes a turn as answerer.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    options: [{ id: 'solo', label: 'Playing alone', default: 'cpu', showIf: { maxSeats: 1 }, choices: [{ value: 'cpu', label: 'Computer guesses' }, { value: 'you', label: 'You guess' }] }],
    note: 'Everyone plays from a phone. Each player is the answerer once. One player? You think of something and the computer guesses it (3 rounds), or switch to "You guess" to work out what the computer picked.',
  },
  MAX_Q, POOL, ANS,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 8) throw new Error('20 Questions needs 1 to 8 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const order = [...seats, ...bots.map(b => b.id)];
    const cpuGuess = bots.length > 0 && opts.solo !== 'you';   // alone, the computer guesses unless you choose otherwise
    const st = { order, bots, solo: bots.length > 0 && !cpuGuess, cpuGuess, rounds: cpuGuess ? 3 : bots.length ? 1 : seats.length, round: 0, scores: Object.fromEntries(order.map(id => [id, 0])), results: [], seen: [], finished: false, seq: 0, last: null, wakeAt: null };
    if (cpuGuess) st.order = [bots[0].id, ...seats];   // computer listed first; the player answers every round
    startRound(st);
    if (st.solo) {
      const p = POOL[rand(POOL.length)];
      st.answerer = bots[0].id; st.thing = p.thing; st.cat = p.cat; st.seen.push(p.thing); st.phase = 'ask'; st.offer = []; st.asked = [];
    }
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
    const isAns = pid === st.answerer;
    st.seq += 1;

    if (a.type === 'reroll') {
      if (st.phase !== 'pick' || !isAns) throw new Error('Not now.');
      st.seen.push(...st.offer.map(o => o.thing)); st.offer = dealOffer(st); return st;
    }
    if (a.type === 'pick') {
      if (st.phase !== 'pick') throw new Error('The thing is already chosen.');
      if (!isAns) throw new Error('Only the answerer can do that.');
      let thing, cat;
      if (a.custom != null && String(a.custom).trim()) { thing = cleanText(a.custom, 40); cat = 'Your own'; if (thing.length < 2) throw new Error('Type a longer answer.'); }
      else { const o = st.offer[Number(a.index)]; if (!o) throw new Error('Pick one of the cards.'); thing = o.thing; cat = o.cat; }
      st.thing = thing; st.cat = cat; st.seen.push(thing); st.phase = 'ask'; st.offer = [];
      st.last = { kind: 'start', seq: st.seq };
      return st;
    }
    if (st.cpuGuess) return cpuAction(st, pid, a);
    if (a.type === 'next') {
      if (st.phase !== 'reveal') throw new Error('Not yet.');
      advance(st); return st;
    }
    if (st.phase !== 'ask') throw new Error(st.phase === 'pick' ? 'The answerer is still choosing.' : 'Round is over.');

    if (st.solo && a.type === 'ask') {
      const tr = traits.TRAITS.find(t => t.id === a.trait);
      if (!tr) throw new Error('Pick a question from the list.');
      if (st.asked.includes(tr.id)) throw new Error('You already asked that one.');
      if (st.used >= MAX_Q) throw new Error('All 20 questions are used. Time to guess!');
      const val = traits.traitsOf({ cat: st.cat, thing: st.thing })[tr.id];
      const ans = val === 1 ? 'yes' : val === 0 ? 'no' : 'sometimes';
      st.asked.push(tr.id); st.used += 1;
      st.log.push({ n: st.used, by: pid, text: tr.q, ans });
      st.last = { kind: 'answer', ans, n: st.used, seq: st.seq };
      return st;
    }
    if (a.type === 'ask') {
      if (st.solo) throw new Error('Pick a question from the list.');
      if (isAns) throw new Error('You are answering this round.');
      if (st.used >= MAX_Q) throw new Error('All 20 questions are used. Time to guess!');
      const text = cleanText(a.text, 120);
      if (text.length < 3) throw new Error('Type your question.');
      if (st.pending.filter(q => q.by === pid).length >= 2) throw new Error('Wait for your earlier questions to be answered.');
      st.qid += 1; st.pending.push({ id: st.qid, by: pid, text });
      return st;
    }
    if (a.type === 'answer') {
      if (!isAns) throw new Error('Only the answerer can answer.');
      if (!ANS.includes(a.ans)) throw new Error('Pick Yes, No, Sometimes or Not sure.');
      let q;
      if (a.qid != null) {
        const i = st.pending.findIndex(x => x.id === Number(a.qid));
        if (i < 0) throw new Error('That question is gone.');
        q = st.pending.splice(i, 1)[0];
      } else { st.qid += 1; q = { id: st.qid, by: null, text: null }; }   // asked out loud
      if (a.ans !== 'unknown' && st.used >= MAX_Q) throw new Error('All 20 questions are used.');
      const counts = a.ans !== 'unknown';
      if (counts) st.used += 1;
      st.log.push({ n: counts ? st.used : null, by: q.by, text: q.text, ans: a.ans });
      st.last = { kind: 'answer', ans: a.ans, n: st.used, seq: st.seq };
      return st;
    }
    if (a.type === 'guess') {
      if (isAns) throw new Error('You know the answer!');
      const text = cleanText(a.text, 60);
      if (text.length < 2) throw new Error('Type your guess.');
      if (st.solo) {
        if (st.used >= MAX_Q && st.finalDone.includes(pid)) throw new Error('You already used your last guess.');
        if (sameThing(text, st.thing)) { st.last = { kind: 'win', pid, seq: st.seq }; endRound(st, 'guessed', pid); st.winText = text; return st; }
        if (st.used >= MAX_Q) st.finalDone.push(pid); else st.used += 1;
        st.log.push({ n: st.used, by: pid, text: `Is it ${text}?`, ans: 'no', guess: true });
        st.last = { kind: 'miss', pid, seq: st.seq };
        checkStumped(st);
        return st;
      }
      if (st.guesses.some(g => g.by === pid)) throw new Error('Your guess is waiting to be judged.');
      if (st.used >= MAX_Q && st.finalDone.includes(pid)) throw new Error('You already used your last guess.');
      st.qid += 1; st.guesses.push({ id: st.qid, by: pid, text });
      return st;
    }
    if (a.type === 'judge') {
      if (!isAns) throw new Error('Only the answerer judges guesses.');
      const i = st.guesses.findIndex(g => g.id === Number(a.gid));
      if (i < 0) throw new Error('That guess is gone.');
      const g = st.guesses.splice(i, 1)[0];
      if (a.ok) {
        st.last = { kind: 'win', pid: g.by, seq: st.seq };
        endRound(st, 'guessed', g.by);
        st.winText = g.text;
        return st;
      }
      if (st.used >= MAX_Q) { if (!st.finalDone.includes(g.by)) st.finalDone.push(g.by); }
      else st.used += 1;
      st.log.push({ n: st.used, by: g.by, text: `Is it ${g.text}?`, ans: 'no', guess: true });
      st.last = { kind: 'miss', pid: g.by, seq: st.seq };
      checkStumped(st);
      return st;
    }
    if (a.type === 'giveup') {
      // answerer may end the round once the 20 are spent and guessing is over; anyone can ask the table to reveal
      if (!isAns) throw new Error('Only the answerer can do that.');
      if (st.used < MAX_Q) throw new Error('Not all 20 questions are used yet.');
      endRound(st, 'stumped', null); return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const reveal = st.phase === 'reveal' || st.finished;
    const v = {
      game: 'twentyq', order: st.order, phase: st.phase, round: st.round, rounds: st.rounds, answerer: st.answerer,
      scores: st.scores, used: st.used, max: MAX_Q, log: st.log, pending: st.pending, guesses: st.guesses,
      outcome: st.outcome, winner: st.winner, thing: reveal ? st.thing : null, cat: reveal ? st.cat : (st.phase === 'ask' ? st.cat : null),
      last: st.last, history: st.results.slice(-10), finished: st.finished, seq: st.seq,
      final: st.used >= MAX_Q && st.phase === 'ask', finalDone: st.finalDone, nextAt: st.phase === 'reveal' ? st.wakeAt : null,
      current: st.finished ? null : st.phase === 'reveal' ? null : st.answerer,
      solo: !!st.solo, cpuGuess: !!st.cpuGuess, cq: st.cq ? { kind: st.cq.kind, text: st.cq.text } : null, bots: st.bots || [], asked: st.asked || [], traits: st.solo ? traits.TRAITS : null,
      names: st.solo ? [...new Set(POOL.map(p => p.thing))].sort() : null,
      lastGuessText: st.phase === 'reveal' ? st.winText || null : null,
    };
    // Category of a self-typed thing is not a hint; for card picks it is a friendly clue.
    if (v.cat === 'Your own') v.cat = null;
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best })).sort((a, b) => b.score - a.score);
      v.resultNote = st.cpuGuess ? 'Three rounds against the computer' : 'Everyone has had a turn as answerer';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (pid === st.answerer) { v.offer = st.offer; v.secret = st.thing; v.secretCat = st.cat; }
    return v;
  },
};
