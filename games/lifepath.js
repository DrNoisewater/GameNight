// Life Path — an original spin-and-move life-journey board game. 2-6 players, computer players supported.
// School or work, a career, a partner, kids and memories, a house, then retire richest. Server-authoritative.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const LOAN = 20000, LOAN_DUE = 25000, MAX_LOANS = 6;
const START_CASH = 10000, LAND_BONUS = 10000, INVEST_PAY = 40000, INVEST_COST = 10000;
const KID_BONUS = 20000, MEM_BONUS = 15000, PARTNER_BONUS = 10000;
const RETIRE_BONUS = [100000, 70000, 50000, 30000, 20000, 10000];
// Pacing (ms). The TV and phones play each step in order: wheel spin, car hops space by space, event card.
// The server waits the same time before a computer player acts, and tells phones when it is safe to act.
const SPIN_MS = 3000, STEP_MS = 330, MOVE_PAD = 500, CARD_READ = 3600, CARD_SPIN = 2000, CARD_SPIN2 = 3600, BOT_THINK = 1200;

// ---- cards ------------------------------------------------------------------------------
const BASIC_JOBS = [
  { name: 'Ferry Deckhand', salary: 25000, bonus: 0, mem: 1, perk: 'Sea air: +1 memory' },
  { name: 'Bread Baker', salary: 30000, bonus: 0, mem: 0, perk: null },
  { name: 'Bike Mechanic', salary: 35000, bonus: 0, mem: 0, perk: null },
  { name: 'Stage Crew Lead', salary: 30000, bonus: 5000, mem: 0, perk: 'Tip jar: +$5,000 each payday' },
  { name: 'Lighthouse Keeper', salary: 25000, bonus: 0, mem: 2, perk: 'Quiet nights: +2 memories' },
  { name: 'Electrician', salary: 45000, bonus: 0, mem: 0, perk: null },
  { name: 'Tram Driver', salary: 35000, bonus: 5000, mem: 0, perk: 'Night shifts: +$5,000 each payday' },
  { name: 'Market Gardener', salary: 25000, bonus: 0, mem: 1, perk: 'Fresh air: +1 memory' },
  { name: 'Street Musician', salary: 20000, bonus: 5000, mem: 2, perk: '+2 memories, +$5,000 each payday' },
  { name: 'Glassblower', salary: 40000, bonus: 0, mem: 0, perk: null },
];
const DEGREE_JOBS = [
  { name: 'Heart Surgeon', salary: 90000, bonus: 0, mem: 0, perk: null },
  { name: 'Bridge Architect', salary: 70000, bonus: 5000, mem: 0, perk: 'Royalties: +$5,000 each payday' },
  { name: 'Data Detective', salary: 60000, bonus: 0, mem: 0, perk: null },
  { name: 'Airline Captain', salary: 75000, bonus: 0, mem: 1, perk: 'Far-off views: +1 memory' },
  { name: 'Reef Biologist', salary: 50000, bonus: 0, mem: 2, perk: 'Dive trips: +2 memories' },
  { name: 'Game Designer', salary: 65000, bonus: 5000, mem: 0, perk: 'Hit sequel: +$5,000 each payday' },
  { name: 'Courtroom Lawyer', salary: 85000, bonus: 0, mem: 0, perk: null },
  { name: 'Hospital Nurse', salary: 55000, bonus: 0, mem: 1, perk: 'Grateful patients: +1 memory' },
  { name: 'Rocket Chemist', salary: 80000, bonus: 0, mem: 0, perk: null },
  { name: 'Orchestra Conductor', salary: 55000, bonus: 5000, mem: 2, perk: '+2 memories, +$5,000 each payday' },
];
const HOUSES = [
  { name: 'Tiny Garden Flat', cost: 40000, sale: 55000 },
  { name: 'Cozy Timber Cabin', cost: 60000, sale: 90000 },
  { name: 'Canal Boathouse', cost: 80000, sale: 100000 },
  { name: 'Seaside Bungalow', cost: 110000, sale: 160000 },
  { name: 'Hilltop Farmhouse', cost: 140000, sale: 175000 },
  { name: 'City Loft', cost: 170000, sale: 240000 },
  { name: 'Lakeside Lodge', cost: 200000, sale: 230000 },
  { name: 'Grand Clocktower', cost: 250000, sale: 360000 },
];

// ---- space events ------------------------------------------------------------------------
// kinds: cash, kid, mem, rivals (each other player pays you / you pay each), offer, storm, invest, lawsuit, gamble, wheel, raise, tax
const EV = {
  dorm: { k: 'cash', ic: 'cash', title: 'Dorm Disaster', text: 'Your roommate\'s pet python escapes and eats the deposit. Pay $5,000.', c: -5000 },
  exam: { k: 'wheel', ic: 'wheel', title: 'Exam Week', text: 'Spin the wheel. 1-3: a resit costs $5,000. 4-10: you ace it and win a $10,000 prize.', table: [[3, -5000], [10, 10000]] },
  scholar: { k: 'cash', ic: 'cash', title: 'Bakery Scholarship', text: 'A local bakery sponsors your studies. Collect $15,000.', c: 15000 },
  intern: { k: 'cash', ic: 'cash', title: 'Observatory Internship', text: 'You catalogue stars all summer. Collect $10,000.', c: 10000 },
  thesis: { k: 'mem', ic: 'mem', title: 'Thesis on Tide Patterns', text: 'Your thesis is shelved in the library for all time. Gain 1 memory.', mem: 1 },
  jobfair: { k: 'cash', ic: 'cash', title: 'Starter Wage', text: 'Your first weeks of honest work add up. Collect $10,000.', c: 10000 },
  apprentice: { k: 'cash', ic: 'cash', title: 'Apprentice Bonus', text: 'The foreman is impressed. Collect $5,000.', c: 5000 },
  tipjar: { k: 'cash', ic: 'cash', title: 'Overflowing Tip Jar', text: 'A generous crowd. Collect $10,000.', c: 10000 },
  overtime: { k: 'cash', ic: 'cash', title: 'Extra Shifts', text: 'You pick up every shift going. Collect $15,000.', c: 15000 },
  buspass: { k: 'cash', ic: 'cash', title: 'Lost Bus Pass', text: 'Taxis it is, then. Pay $5,000.', c: -5000 },
  flat: { k: 'cash', ic: 'cash', title: 'Flat Hunting', text: 'The deposit on your first place. Pay $10,000.', c: -10000 },
  puppy: { k: 'offer', ic: 'offer', title: 'A Puppy Needs a Home', text: 'Adopt a scruffy puppy for $5,000 and gain 1 memory?', cost: 5000, gain: { mem: 1 } },
  lottery: { k: 'wheel', ic: 'wheel', title: 'Raffle Night', text: 'Spin the wheel. 1-4: nothing. 5-9: win $10,000. 10: win $40,000!', table: [[4, 0], [9, 10000], [10, 40000]] },
  carrepair: { k: 'cash', ic: 'cash', title: 'Engine Trouble', text: 'Your car coughs and dies. Pay $10,000.', c: -10000 },
  potluck: { k: 'rivals', ic: 'rivals', title: 'Neighbourhood Potluck', text: 'Your lasagne is a smash. Every other player gives you $5,000.', each: 5000 },
  raise: { k: 'raise', ic: 'cash', title: 'Glowing Review', text: 'Your boss loves you. Every payday now pays $5,000 more.', amt: 5000 },
  kite: { k: 'mem', ic: 'mem', title: 'Kite Festival', text: 'A perfect windy afternoon. Gain 1 memory.', mem: 1 },
  honeymoon: { k: 'offer', ic: 'offer', title: 'Honeymoon by the Sea', text: 'Take a dreamy getaway for $10,000 and gain 1 memory?', cost: 10000, gain: { mem: 1 } },
  insure: { k: 'offer', ic: 'ins', title: 'Cover Office', text: 'Buy Storm Cover for $10,000? It pays for the next disaster that hits you.', cost: 10000, gain: { insured: 1 } },
  kid1: { k: 'kid', ic: 'kid', title: 'A Baby Arrives!', text: 'Welcome to the world. Gain 1 kid. The party costs $5,000.', kids: 1, c: -5000 },
  school: { k: 'cash', ic: 'cash', title: 'School Supplies', text: 'Pencils, glue and one very large backpack. Pay $5,000.', c: -5000 },
  twins: { k: 'kid', ic: 'kid', title: 'Surprise Twins!', text: 'Double the joy. Gain 2 kids. Nappies cost $15,000.', kids: 2, c: -15000 },
  bake: { k: 'cash', ic: 'cash', title: 'Bake Sale Hero', text: 'Your cupcakes sell out. Collect $10,000.', c: 10000 },
  recital: { k: 'mem', ic: 'mem', title: 'First Recital', text: 'Wobbly violins, proud faces. Gain 1 memory.', mem: 1 },
  adopt: { k: 'offer', ic: 'kid', title: 'Open Your Home', text: 'Welcome another child for $10,000 and gain 1 kid?', cost: 10000, gain: { kids: 1 } },
  trek: { k: 'mem', ic: 'mem', title: 'Mountain Trek', text: 'The view from the ridge is unforgettable. Gain 1 memory.', mem: 1 },
  stocktip: { k: 'invest', ic: 'invest', title: 'Lucky Stake', text: 'Pay $10,000 and pick a number. Whenever anyone spins it, you collect $40,000. One stake each.' },
  sail: { k: 'offer', ic: 'offer', title: 'Sail the Coast', text: 'Charter a boat for $15,000 and gain 2 memories?', cost: 15000, gain: { mem: 2 } },
  court: { k: 'lawsuit', ic: 'law', title: 'Day in Court', text: 'Sue a rival over a muddy misunderstanding. Pick who. Both spin: the higher spin wins $20,000 from the other.' },
  treasure: { k: 'wheel', ic: 'wheel', title: 'Buried Treasure', text: 'Spin the wheel. 1-5: a rusty spoon, nothing. 6-9: win $20,000. 10: win $60,000!', table: [[5, 0], [9, 20000], [10, 60000]] },
  festival: { k: 'mem', ic: 'mem', title: 'Lantern Festival', text: 'A thousand lights on the water. Gain 1 memory.', mem: 1 },
  summit: { k: 'offer', ic: 'offer', title: 'Summit Expedition', text: 'Join the climb for $10,000 and gain 2 memories?', cost: 10000, gain: { mem: 2 } },
  hail: { k: 'storm', ic: 'storm', title: 'Hailstorm!', text: 'Your roof takes a beating. Repairs cost $30,000, unless you have Storm Cover.', dmg: 30000 },
  neighbour: { k: 'rivals', ic: 'rivals', title: 'Fence Dispute', text: 'You lose the argument. Pay $5,000 to every other player.', each: -5000 },
  gala: { k: 'cash', ic: 'cash', title: 'Charity Gala', text: 'You dance, you donate. Pay $5,000.', c: -5000 },
  paint: { k: 'cash', ic: 'cash', title: 'Fresh Paint', text: 'Sunshine yellow, all four walls. Pay $5,000.', c: -5000 },
  yardsale: { k: 'cash', ic: 'cash', title: 'Yard Sale', text: 'Someone buys your old accordion! Collect $10,000.', c: 10000 },
  tax: { k: 'tax', ic: 'cash', title: 'Property Levy', text: 'The town takes a tenth of your cash on hand (at most $20,000).', pct: 10, max: 20000 },
  reno: { k: 'offer', ic: 'offer', title: 'Dream Extension', text: 'Add a glass sun-room for $15,000 and gain 1 memory?', cost: 15000, gain: { mem: 1 } },
  picnic: { k: 'mem', ic: 'mem', title: 'Riverside Picnic', text: 'Cheese, bread and sunshine. Gain 1 memory.', mem: 1 },
  repair: { k: 'cash', ic: 'cash', title: 'Leaky Tap', text: 'The plumber stays for dinner too. Pay $10,000.', c: -10000 },
  flood: { k: 'storm', ic: 'storm', title: 'Flash Flood!', text: 'Water in the cellar. Repairs cost $20,000, unless you have Storm Cover.', dmg: 20000 },
  bookclub: { k: 'cash', ic: 'cash', title: 'Book Club Raffle', text: 'You win the signed copy and a $5,000 voucher.', c: 5000 },
  gamble20: { k: 'gamble', ic: 'gamble', title: 'Rooftop Dice', text: 'Stake $20,000. Spin 6-10 to win double. Spin 1-5 and the stake is gone.', stake: 20000, win: 2 },
  gamble40: { k: 'gamble', ic: 'gamble', title: 'High-Stakes Table', text: 'Stake $40,000. Spin 7-10 to win triple. Spin 1-6 and the stake is gone.', stake: 40000, win: 3, from: 7 },
  jackpot: { k: 'wheel', ic: 'wheel', title: 'Jackpot Wheel', text: 'Spin the wheel. 1-3: pay $10,000. 4-8: win $20,000. 9-10: win $70,000!', table: [[3, -10000], [8, 20000], [10, 70000]] },
  audit: { k: 'cash', ic: 'cash', title: 'Surprise Audit', text: 'The inspector finds everything. Pay $30,000.', c: -30000 },
  court2: { k: 'lawsuit', ic: 'law', title: 'Fence Feud Appeal', text: 'Take a rival to court once more. Pick who. Both spin: the higher spin wins $20,000 from the other.' },
  grandkids: { k: 'mem', ic: 'mem', title: 'Grandchildren Visit', text: 'Sticky hands, big hugs. Gain 1 memory.', mem: 1 },
  stocktip2: { k: 'invest', ic: 'invest', title: 'Late Lucky Stake', text: 'Pay $10,000 and pick a number. Whenever anyone spins it, you collect $40,000. One stake each.' },
  storm2: { k: 'storm', ic: 'storm', title: 'Winter Gale', text: 'Slates fly off the roof. Repairs cost $25,000, unless you have Storm Cover.', dmg: 25000 },
  garden: { k: 'cash', ic: 'cash', title: 'Prize Pumpkins', text: 'Blue ribbon at the county fair. Collect $10,000.', c: 10000 },
  cruise: { k: 'offer', ic: 'offer', title: 'Grand Voyage', text: 'Book a long cruise for $20,000 and gain 2 memories?', cost: 20000, gain: { mem: 2 } },
  reunion: { k: 'rivals', ic: 'rivals', title: 'Old Friends Reunion', text: 'Everyone chips in for your story-telling. Every other player gives you $5,000.', each: 5000 },
  memoir: { k: 'mem', ic: 'mem', title: 'Write Your Memoir', text: 'It is a surprise bestseller on the bus. Gain 1 memory.', mem: 1 },
  lastspin: { k: 'wheel', ic: 'wheel', title: 'Last Big Spin', text: 'Spin the wheel. 1-3: pay $10,000. 4-8: win $10,000. 9-10: win $40,000!', table: [[3, -10000], [8, 10000], [10, 40000]] },
};

// ---- the board ---------------------------------------------------------------------------
// Anchors have fixed positions; segments place their spaces evenly along a polyline between anchors.
const SP = [];
const KEY = {};
function addSpace(key, t, x, y, extra = {}) { const s = { id: SP.length, t, x: Math.round(x), y: Math.round(y), next: [], ev: null, ic: null, ...extra }; SP.push(s); if (key) KEY[key] = s.id; return s; }
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l || i === pts.length - 1) { const f = l ? Math.min(1, d / l) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; }
    d -= l;
  }
  return pts[pts.length - 1];
}
function chain(from, pts, items, to) {
  const L = polyLen(pts), n = items.length;
  let prev = KEY[from];
  items.forEach((it, i) => {
    const [x, y] = polyAt(pts, L * (i + 1) / (n + 1));
    const e = EV[it];
    const s = it === 'pay' ? addSpace(null, 'pay', x, y, { ic: 'pay' }) : it === 'enrol' ? addSpace(null, 'enrol', x, y, { ic: 'cap' }) : addSpace(null, 'ev', x, y, { ev: it, ic: e.ic });
    SP[prev].next.push(s.id); prev = s.id;
  });
  SP[prev].next.push(KEY[to]);
}
(function build() {
  addSpace('start', 'start', 70, 110, { ic: 'flag', opts: [{ label: 'College', desc: 'Study first: two student loans, but access to the best careers.' }, { label: 'Career', desc: 'Start work now: no debt, simpler careers, earlier wages.' }] });
  addSpace('cday', 'careerday', 560, 110, { ic: 'brief', stop: true });
  addSpace('wed', 'wedding', 940, 290, { ic: 'ring', stop: true });
  addSpace('j2', 'junction', 700, 290, { ic: 'fork', opts: [{ label: 'Family Road', desc: 'Kids, school runs and cosy paydays. Kids are worth $20,000 each at the end.' }, { label: 'Adventure Road', desc: 'Memories, lucky stakes and court dramas. Memories are worth $15,000 each.' }] });
  addSpace('m2', 'ev', 60, 290, { ev: 'hail', ic: EV.hail.ic });
  addSpace('house', 'house', 160, 470, { ic: 'house', stop: true });
  addSpace('j3', 'junction', 560, 470, { ic: 'fork', opts: [{ label: 'Safe Route', desc: 'Longer, with steady paydays and small bumps.' }, { label: 'Risky Route', desc: 'Shorter, with big gambles and a nasty audit.' }] });
  addSpace('m3', 'pay', 1130, 470, { ic: 'pay' });
  addSpace('retire', 'retire', 70, 650, { ic: 'sun', stop: true });
  chain('start', [[70, 110], [140, 62], [490, 62], [560, 110]], ['enrol', 'dorm', 'exam', 'scholar', 'intern', 'thesis'], 'cday');
  chain('start', [[70, 110], [140, 160], [490, 160], [560, 110]], ['jobfair', 'apprentice', 'tipjar', 'overtime', 'buspass'], 'cday');
  chain('cday', [[560, 110], [1130, 110], [1130, 290], [940, 290]], ['pay', 'flat', 'puppy', 'pay', 'lottery', 'carrepair', 'pay', 'potluck', 'raise', 'kite', 'insure', 'bake'], 'wed');
  chain('wed', [[940, 290], [700, 290]], ['honeymoon', 'pay', 'gala'], 'j2');
  chain('j2', [[700, 290], [640, 235], [60, 235], [60, 290]], ['kid1', 'pay', 'school', 'twins', 'bake', 'pay', 'recital', 'adopt'], 'm2');
  chain('j2', [[700, 290], [640, 345], [60, 345], [60, 290]], ['trek', 'stocktip', 'pay', 'sail', 'court', 'pay', 'festival', 'summit'], 'm2');
  chain('m2', [[60, 290], [60, 470], [160, 470]], ['pay', 'neighbour', 'gala'], 'house');
  chain('house', [[160, 470], [560, 470]], ['paint', 'pay', 'yardsale', 'reno'], 'j3');
  chain('j3', [[560, 470], [620, 405], [1060, 405], [1130, 470]], ['picnic', 'pay', 'repair', 'flood', 'raise', 'pay', 'bookclub'], 'm3');
  chain('j3', [[560, 470], [620, 535], [1060, 535], [1130, 470]], ['gamble20', 'gamble40', 'pay', 'jackpot', 'audit'], 'm3');
  chain('m3', [[1130, 470], [1130, 650], [70, 650]], ['court2', 'grandkids', 'tax', 'stocktip2', 'pay', 'storm2', 'garden', 'cruise', 'pay', 'reunion', 'memoir', 'lastspin'], 'retire');
})();
const START = KEY.start, RETIRE = KEY.retire;

function toneOf(s) {
  const e = s.ev && EV[s.ev];
  if (s.t === 'pay') return 'g';
  if (!e) return 'n';
  if (e.k === 'cash') return e.c > 0 ? 'g' : 'b';
  if (e.k === 'storm' || e.k === 'tax') return 'b';
  if (e.k === 'rivals') return e.each > 0 ? 'g' : 'b';
  if (e.k === 'kid' || e.k === 'mem' || e.k === 'raise') return 'g';
  return 'n';
}
const LAYOUT = SP.map(s => [s.x, s.y, s.t, s.ic, s.next, toneOf(s)]);
const OPTS = Object.fromEntries(SP.filter(s => s.opts).map(s => [s.id, s.opts]));

// ---- helpers -----------------------------------------------------------------------------
const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
const salaryOf = (p) => (p.career ? p.career.salary + p.career.bonus + p.raise : 0);
function spend(p, amt) { while (p.cash < amt && p.loans < 99) { p.loans++; p.cash += LOAN; p.auto++; } p.cash -= amt; }
function gain(p, amt) { p.cash += amt; }
function pay(p, amt) { if (amt >= 0) gain(p, amt); else spend(p, -amt); }
const others = (st, id) => st.order.filter(x => x !== id);
function logAdd(st, s) { st.log = [...(st.log || []).slice(-7), s]; }
function wheelPick(table, v) { for (const [upTo, amt] of table) if (v <= upTo) return amt; return 0; }

function tally(st, id) {
  const p = st.pl[id];
  const lines = [];
  lines.push({ k: 'cash', label: 'Cash', amt: p.cash });
  if (p.house) lines.push({ k: 'house', label: `Sell ${p.house.name}`, amt: p.house.sale });
  if (p.kids) lines.push({ k: 'kids', label: `${p.kids} kid${p.kids > 1 ? 's' : ''}`, amt: p.kids * KID_BONUS });
  if (p.mem) lines.push({ k: 'mem', label: `${p.mem} memor${p.mem > 1 ? 'ies' : 'y'}`, amt: p.mem * MEM_BONUS });
  if (p.partner) lines.push({ k: 'partner', label: 'Partner', amt: PARTNER_BONUS });
  if (p.retireRank) lines.push({ k: 'retire', label: `Retired #${p.retireRank}`, amt: RETIRE_BONUS[Math.min(p.retireRank, 6) - 1] });
  if (p.loans) lines.push({ k: 'loans', label: `${p.loans} loan${p.loans > 1 ? 's' : ''} + interest`, amt: -p.loans * LOAN_DUE });
  return { lines, total: lines.reduce((a, l) => a + l.amt, 0) };
}

// ---- turn engine -------------------------------------------------------------------------
function setCard(st, id, e, text, extra = {}) {
  st.cseq++;
  const hold = CARD_READ + (extra.spin2 != null ? CARD_SPIN2 : extra.spin != null ? CARD_SPIN : 0);
  st.card = { seq: st.cseq, pid: id, kind: e.k || extra.kind || 'info', ic: e.ic || 'info', title: e.title, text: text || e.text, hold, ...extra };
}
// Mark when the TV will have finished showing this step: choices appear at choiceAt, the next turn may start at readyAt.
function pace(st, animMs) {
  const now = Date.now(), cardMs = st.card && st.card.seq !== st.cardSeen ? st.card.hold : 600;
  st.cardSeen = st.card ? st.card.seq : st.cardSeen;
  st.choiceAt = now + animMs; st.readyAt = now + animMs + cardMs;
  const cur = st.finished ? null : st.order[st.turn];
  st.wakeAt = cur && isBot(cur) ? (st.phase === 'spin' || st.phase === 'fork' ? st.readyAt + BOT_THINK : st.choiceAt + 3200) : null;
}
function schedule(st, ms) {
  const cur = st.finished ? null : st.order[st.turn];
  st.wakeAt = cur && isBot(cur) ? Date.now() + ms : null;
}
function beginTurn(st) {
  const id = st.order[st.turn], p = st.pl[id];
  st.pend = null;
  if (SP[p.pos].next.length > 1 && p.branch == null) { st.phase = 'fork'; st.pend = { rem: 0, start: true }; }
  else st.phase = 'spin';
}
function endTurn(st) {
  st.pend = null;
  let n = st.order.length;
  do { st.turn = (st.turn + 1) % st.order.length; n--; } while (n > 0 && st.pl[st.order[st.turn]].retired);
  if (st.order.every(id => st.pl[id].retired)) return finish(st);
  beginTurn(st); pace(st, 0);
}
function finish(st) {
  st.finished = true; st.phase = 'over'; st.wakeAt = null;
  st.tally = Object.fromEntries(st.order.map(id => [id, tally(st, id)]));
}
function walk(st, id, rem, path) {
  const p = st.pl[id], L = st.last;
  while (rem > 0) {
    const sp = SP[p.pos];
    if (!sp.next.length) break;
    const nxt = sp.next.length > 1 ? sp.next[p.branch || 0] : sp.next[0];
    p.branch = null; p.pos = nxt; path.push(nxt); rem--;
    const s2 = SP[nxt];
    if (s2.t === 'pay') {
      let amt = salaryOf(p);
      if (rem === 0) amt += LAND_BONUS; // landing exactly on a payday pays extra
      if (p.career || rem === 0) { gain(p, amt); L.pays.push({ id, at: nxt, amt }); }
    }
    if (s2.next.length > 1) { st.phase = 'fork'; st.pend = { rem }; return false; }
    if (s2.stop) break;
  }
  return true;
}
function land(st, id) {
  const p = st.pl[id], sp = SP[p.pos];
  switch (sp.t) {
    case 'pay': {
      setCard(st, id, { k: 'pay', ic: 'pay', title: 'Payday!' }, p.career ? `You landed right on payday: ${money(salaryOf(p))} salary plus a ${money(LAND_BONUS)} landing bonus.` : `You landed on a payday space with no career yet. The ${money(LAND_BONUS)} landing bonus is yours.`);
      return endTurn(st);
    }
    case 'enrol': p.college = true; p.loans += 2; p.cash += 40000; setCard(st, id, { k: 'info', ic: 'cap', title: 'Welcome to College' }, 'You take two student loans ($40,000) to pay for books and rent. They are due with interest at the end, but the degree opens better careers.'); return endTurn(st);
    case 'careerday': {
      const deck = p.college ? st.degreeDeck : st.basicDeck;
      if (deck.length < 2) deck.push(...shuffle((p.college ? DEGREE_JOBS : BASIC_JOBS).map(c => ({ ...c }))));
      st.pend = { cards: [deck.shift(), deck.shift()], deg: p.college };
      st.phase = 'career';
      setCard(st, id, { k: 'career', ic: 'brief', title: p.college ? 'Graduation Day' : 'Career Day' }, p.college ? 'Your degree is in hand. Pick one of two graduate careers.' : 'Pick one of two job offers. The other goes back in the pile.');
      return;
    }
    case 'wedding': {
      p.partner = true; let got = 0;
      for (const o of others(st, id)) { spend(st.pl[o], 5000); got += 5000; }
      p.cash += got;
      setCard(st, id, { k: 'info', ic: 'ring', title: 'Wedding Day!' }, `A partner joins your car! Every other player gives you a $5,000 gift (${money(got)} in all).`);
      return endTurn(st);
    }
    case 'house': {
      if (st.houseDeck.length < 2) st.houseDeck.push(...shuffle(HOUSES.map(h => ({ ...h }))));
      st.pend = { cards: [st.houseDeck.shift(), st.houseDeck.shift()] };
      st.phase = 'house';
      setCard(st, id, { k: 'house', ic: 'house', title: 'House Hunting' }, 'Pick a house to buy, or keep renting. Houses are sold at the end for their sale value.');
      return;
    }
    case 'retire': {
      p.retired = true; p.retireRank = ++st.retiredCount;
      setCard(st, id, { k: 'info', ic: 'sun', title: 'Retirement!' }, `Retired #${p.retireRank}. Retirement bonus: ${money(RETIRE_BONUS[Math.min(p.retireRank, 6) - 1])}. Time to count your blessings.`);
      return endTurn(st);
    }
    case 'ev': return runEvent(st, id, sp.ev);
    default: return endTurn(st);
  }
}
function runEvent(st, id, key) {
  const e = EV[key], p = st.pl[id];
  switch (e.k) {
    case 'cash': pay(p, e.c); setCard(st, id, e); return endTurn(st);
    case 'kid': p.kids += e.kids; pay(p, e.c); setCard(st, id, e); return endTurn(st);
    case 'mem': p.mem += e.mem; setCard(st, id, e); return endTurn(st);
    case 'raise': p.raise += e.amt; setCard(st, id, e); return endTurn(st);
    case 'tax': { const t = Math.min(e.max, Math.max(0, Math.floor(p.cash * e.pct / 100 / 1000) * 1000)); p.cash -= t; setCard(st, id, e, t ? `The town takes ${money(t)} from your cash.` : 'You have no spare cash, so the town takes nothing.'); return endTurn(st); }
    case 'rivals': {
      const os = others(st, id); let total = 0;
      for (const o of os) { if (e.each > 0) { spend(st.pl[o], e.each); p.cash += e.each; total += e.each; } else { spend(p, -e.each); st.pl[o].cash += -e.each; total += e.each; } }
      setCard(st, id, e, e.each > 0 ? `${e.text.split('.')[0]}. You collect ${money(total)}.` : `${e.text.split('.')[0]}. You pay ${money(-total)} in all.`); return endTurn(st);
    }
    case 'storm': if (p.insured) { p.insured = false; setCard(st, id, e, 'Storm Cover pays for everything! The cover is now used up.'); } else { spend(p, e.dmg); setCard(st, id, e, `No cover, so you pay ${money(e.dmg)} for repairs.`); } return endTurn(st);
    case 'wheel': { const v = rand(10) + 1, amt = wheelPick(e.table, v); pay(p, amt); setCard(st, id, e, `You spun ${v}: ${amt > 0 ? 'you win ' + money(amt) : amt < 0 ? 'you pay ' + money(-amt) : 'nothing happens'}.`, { spin: v }); return endTurn(st); }
    case 'gamble': { const v = rand(10) + 1, from = e.from || 6; if (v >= from) { const w = e.stake * (e.win - 1); gain(p, w); setCard(st, id, e, `You spun ${v}: a winner! You pocket ${money(w)}.`, { spin: v }); } else { spend(p, e.stake); setCard(st, id, e, `You spun ${v}: the stake of ${money(e.stake)} is gone.`, { spin: v }); } return endTurn(st); }
    case 'offer': st.phase = 'offer'; st.pend = { key }; setCard(st, id, e); return;
    case 'invest': st.phase = 'invest'; st.pend = { key }; setCard(st, id, e); return;
    case 'lawsuit': {
      if (!others(st, id).length) { setCard(st, id, e, 'There is nobody to sue. The judge sends you home.'); return endTurn(st); }
      st.phase = 'target'; st.pend = { key }; setCard(st, id, e); return;
    }
  }
  endTurn(st);
}
function applyOffer(st, id, accept) {
  const e = EV[st.pend.key], p = st.pl[id];
  if (!accept) { setCard(st, id, e, 'You politely decline.'); return endTurn(st); }
  spend(p, e.cost);
  if (e.gain.mem) p.mem += e.gain.mem;
  if (e.gain.kids) p.kids += e.gain.kids;
  if (e.gain.insured) p.insured = true;
  setCard(st, id, e, `Done! You pay ${money(e.cost)}.`); endTurn(st);
}

function newPlayer() { return { pos: START, branch: null, cash: START_CASH, loans: 0, auto: 0, college: false, career: null, house: null, partner: false, kids: 0, mem: 0, insured: false, invest: null, raise: 0, retired: false, retireRank: 0 }; }

function botAct(st, id) {
  const p = st.pl[id];
  const rich = (x) => st.pl[x].cash - st.pl[x].loans * LOAN_DUE;
  switch (st.phase) {
    case 'spin': if (p.loans > 0 && p.cash >= LOAN + 40000) return { type: 'repay' }; return { type: 'spin' };
    case 'fork': {
      const opts = SP[p.pos].opts;
      if (p.pos === START) return { type: 'fork', i: rand(3) === 0 ? 1 : 0 };
      if (opts[0].label === 'Safe Route') { const behind = st.order.some(o => o !== id && rich(o) > rich(id) + 60000); return { type: 'fork', i: behind ? 1 : 0 }; }
      return { type: 'fork', i: rand(2) };
    }
    case 'career': { const c = st.pend.cards.map((x, i) => [x.salary + x.bonus + x.mem * 8000, i]).sort((a, b) => b[0] - a[0]); return { type: 'pick', i: c[0][1] }; }
    case 'house': {
      const opts = st.pend.cards.map((h, i) => [h.sale - h.cost - (h.cost > p.cash + 40000 ? 90000 : 0), i]).sort((a, b) => b[0] - a[0]);
      return opts[0][0] > 0 ? { type: 'pick', i: opts[0][1] } : { type: 'skip' };
    }
    case 'offer': { const e = EV[st.pend.key]; return { type: e.cost <= p.cash || p.loans < 2 ? 'accept' : 'decline' }; }
    case 'invest': return p.cash >= INVEST_COST ? { type: 'number', n: rand(10) + 1 } : { type: 'skip' };
    case 'target': { const t = others(st, id).sort((a, b) => rich(b) - rich(a))[0]; return { type: 'target', id: t }; }
  }
  return { type: 'spin' };
}

module.exports = {
  id: 'lifepath',
  PACE: { SPIN_MS, STEP_MS, MOVE_PAD, CARD_READ },
  name: 'Life Path',
  blurb: 'Spin and roll through school or work, family or adventure, buy a house, and retire the richest.',
  help: [
    'Spin and drive your car along the road. At a fork you pick the way.',
    'Everyone stops at Career Day, the Wedding, House Hunting and Retirement.',
    'Pass a payday to get your salary. Land right on it for a $10,000 bonus.',
    'On your turn you can borrow $20,000 (up to 6 times). Each loan costs $25,000 at the end.',
    'Richest wins: cash, house, kids, memories, partner and retiring early all count.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3 players' }, { value: '0', label: 'None' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }] }],
    notes: { solo: 'One human plays against computer players (filled up to 3 at the table).', multi: 'Up to six players. Computer players are optional.' },
  },
  SP, EV, LAYOUT, tally, salaryOf, LOAN, LOAN_DUE,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Life Path needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.max(0, Math.min(nb, 6 - seats.length));
    if (seats.length + nb < 2) throw new Error('Life Path needs at least 2 players: add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { cardSeen: 0, readyAt: 0, choiceAt: 0, order, bots, pl: {}, turn: 0, phase: 'spin', pend: null, retiredCount: 0, seq: 0, cseq: 0, card: null, last: null, log: [], finished: false, tally: null, wakeAt: null,
      basicDeck: shuffle(BASIC_JOBS.map(c => ({ ...c }))), degreeDeck: shuffle(DEGREE_JOBS.map(c => ({ ...c }))), houseDeck: shuffle(HOUSES.map(h => ({ ...h }))) };
    for (const id of order) st.pl[id] = newPlayer();
    beginTurn(st); schedule(st, 3000); st.readyAt = st.choiceAt = Date.now();
    return st;
  },
  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    return module.exports.action(prev, cur, botAct(prev, cur));
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    const st = clone(prev), p = st.pl[pid];
    switch (a.type) {
      case 'loan':
        if (p.loans >= MAX_LOANS) throw new Error('The bank will not lend you more.');
        p.loans++; p.cash += LOAN; schedule(st, 800); return st;
      case 'repay':
        if (p.loans < 1) throw new Error('You have no loans.');
        if (p.cash < LOAN) throw new Error('You need $20,000 in cash to repay a loan.');
        p.loans--; p.cash -= LOAN; schedule(st, 800); return st;
      case 'spin': {
        if (st.phase !== 'spin') throw new Error('Not time to spin.');
        const v = rand(10) + 1;
        st.seq++;
        st.last = { seq: st.seq, pid, spin: v, path: [p.pos], pays: [], invest: [], from: p.pos };
        for (const o of st.order) if (st.pl[o].invest === v) { st.pl[o].cash += INVEST_PAY; st.last.invest.push({ id: o, amt: INVEST_PAY }); }
        st.card = null;
        const done = walk(st, pid, v, st.last.path);
        if (done) land(st, pid);
        st.last.anim = SPIN_MS + (st.last.path.length - 1) * STEP_MS + MOVE_PAD;
        pace(st, st.last.anim);
        return st;
      }
      case 'fork': {
        if (st.phase !== 'fork') throw new Error('No fork here.');
        const opts = SP[p.pos].opts, i = Number(a.i);
        if (!(i >= 0 && i < opts.length)) throw new Error('Pick a road.');
        p.branch = i;
        if (st.pend.start) { beginSpinAfterFork(st); schedule(st, 1500); st.readyAt = st.choiceAt = Date.now(); return st; }
        const rem = st.pend.rem; st.pend = null; st.phase = 'spin';
        st.seq++; st.last = { ...st.last, seq: st.seq, path: [p.pos], pays: [], invest: [], cont: true };
        const done = walk(st, pid, rem, st.last.path);
        if (done) land(st, pid);
        st.last.anim = (st.last.path.length - 1) * STEP_MS + MOVE_PAD;
        pace(st, st.last.anim);
        return st;
      }
      case 'pick': {
        if (st.phase === 'career') {
          const c = st.pend.cards[Number(a.i)]; if (!c) throw new Error('Pick a card.');
          p.career = c; p.mem += c.mem;
          setCard(st, pid, { k: 'career', ic: 'brief', title: 'New Job' }, `You are now a ${c.name} earning ${money(c.salary + c.bonus)} per payday.`);
          endTurn(st); return st;
        }
        if (st.phase === 'house') {
          const h = st.pend.cards[Number(a.i)]; if (!h) throw new Error('Pick a card.');
          spend(p, h.cost); p.house = h;
          setCard(st, pid, { k: 'house', ic: 'house', title: 'New Home' }, `You buy the ${h.name} for ${money(h.cost)}. It sells for ${money(h.sale)} at the end.`);
          endTurn(st); return st;
        }
        throw new Error('Nothing to pick.');
      }
      case 'skip': {
        if (st.phase === 'house') { setCard(st, pid, { k: 'house', ic: 'house', title: 'Renting On' }, 'You keep renting. No house, no mortgage.'); endTurn(st); return st; }
        if (st.phase === 'invest') { setCard(st, pid, EV[st.pend.key], 'You keep your money.'); endTurn(st); return st; }
        throw new Error('Nothing to skip.');
      }
      case 'accept': case 'decline':
        if (st.phase !== 'offer') throw new Error('No offer here.');
        applyOffer(st, pid, a.type === 'accept'); return st;
      case 'number': {
        if (st.phase !== 'invest') throw new Error('No stake to place.');
        const n = Number(a.n); if (!(n >= 1 && n <= 10)) throw new Error('Pick a number from 1 to 10.');
        spend(p, INVEST_COST); p.invest = n;
        setCard(st, pid, EV[st.pend.key], `Your lucky number is ${n}. Any spin of ${n} pays you ${money(INVEST_PAY)}.`);
        endTurn(st); return st;
      }
      case 'target': {
        if (st.phase !== 'target') throw new Error('No case to bring.');
        const t = a.id; if (t === pid || !st.pl[t]) throw new Error('Pick another player.');
        let x, y; do { x = rand(10) + 1; y = rand(10) + 1; } while (x === y);
        const w = x > y ? pid : t, l = w === pid ? t : pid;
        spend(st.pl[l], 20000); st.pl[w].cash += 20000;
        setCard(st, pid, EV[st.pend.key], `The player who sued spun ${x}, the rival spun ${y}. ${w === pid ? 'The player who sued' : 'The rival'} wins ${money(20000)}.`, { spin: x, spin2: y, target: t });
        endTurn(st); return st;
      }
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const players = {};
    for (const id of st.order) {
      const p = st.pl[id];
      players[id] = { pos: p.pos, cash: p.cash, loans: p.loans, college: p.college, career: p.career ? { name: p.career.name, salary: p.career.salary, bonus: p.career.bonus + p.raise } : null, house: p.house ? { name: p.house.name, sale: p.house.sale } : null, partner: p.partner, kids: p.kids, mem: p.mem, insured: p.insured, invest: p.invest, retired: p.retired, rank: p.retireRank };
    }
    const cur = st.finished ? null : st.order[st.turn];
    const v = { game: 'lifepath', board: LAYOUT, opts: OPTS, order: st.order, bots: st.bots, players, current: cur, phase: st.phase, pend: st.pend, card: st.card, last: st.last, seq: st.seq, log: st.log, finished: st.finished, hold: Math.max(0, (st.readyAt || 0) - Date.now()), choiceIn: Math.max(0, (st.choiceAt || 0) - Date.now()), thinking: !!cur && isBot(cur), constants: { loan: LOAN, due: LOAN_DUE, investCost: INVEST_COST, investPay: INVEST_PAY, kid: KID_BONUS, mem: MEM_BONUS } };
    if (st.finished) {
      v.tally = st.tally;
      const best = Math.max(...st.order.map(id => st.tally[id].total));
      v.resultTitle = null; v.resultNote = 'Final fortunes after selling houses, repaying loans and counting kids and memories';
      v.results = st.order.map(id => ({ id, score: st.tally[id].total, label: money(st.tally[id].total), win: st.tally[id].total === best })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
function beginSpinAfterFork(st) { st.pend = null; st.phase = 'spin'; }
