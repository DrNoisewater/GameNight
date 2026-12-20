// 20 Questions (solo mode): yes/no trait questions and the answers for every bank item.
// Values: 1 = yes, 0 = no, 2 = sometimes / it depends. Each category has defaults, then per-item overrides.
'use strict';
const { MORE } = require('./twentyq-more');

const BASE_GROUP = {
  alive: 'What is it?', person: 'What is it?', animal: 'What is it?', fictional: 'What is it?', food: 'What is it?', made: 'What is it?', wear: 'What is it?', tool: 'What is it?',
  big: 'Shape & feel', hand: 'Shape & feel', soft: 'Shape & feel',
  home: 'Where is it?', outdoors: 'Where is it?', water: 'Where is it?',
  sound: 'What does it do?', wheels: 'What does it do?', fly: 'What does it do?', elec: 'What does it do?', moves: 'What does it do?', fun: 'What does it do?',
  legs: 'What is it like?', sweet: 'What is it like?', daily: 'What is it like?',
};

const TRAITS = [
  ['alive', 'Is it alive, or was it once alive?'], ['person', 'Is it a person?'], ['animal', 'Is it an animal?'], ['fictional', 'Is it from a story or imagination?'],
  ['food', 'Can you eat or drink it?'], ['sweet', 'Is it sweet?'], ['home', 'Would you find it inside a house?'], ['outdoors', 'Would you usually find it outdoors?'],
  ['big', 'Is it bigger than a person?'], ['hand', 'Can you hold it in one hand?'], ['made', 'Was it made by people?'], ['wear', 'Can you wear it?'],
  ['sound', 'Does it make a sound?'], ['wheels', 'Does it have wheels?'], ['legs', 'Does it have legs?'], ['fly', 'Can it fly?'],
  ['water', 'Is it found in or on water?'], ['soft', 'Is it soft?'], ['elec', 'Does it use electricity?'], ['daily', 'Do lots of people see or use it every day?'],
  ['fun', 'Is it for playing or having fun?'], ['tool', 'Is it a tool or a machine?'], ['moves', 'Can it move by itself?'],
].map(([id, q]) => ({ id, q, g: BASE_GROUP[id] }));

// The extra questions: "yes" and "sometimes" lists, everything else "no".
const SETS = MORE.map(m => ({ id: m.id, yes: new Set((m.yes || '').split(',').filter(Boolean)), some: new Set((m.some || '').split(',').filter(Boolean)) }));
TRAITS.push(...MORE.map(m => ({ id: m.id, q: m.q, g: m.g })));
const GROUPS = ['What is it?', 'Shape & feel', 'Made of', 'Where is it?', 'What does it do?', 'What is it like?'];

const CATS = {
  Animal: { def: { alive: 1, animal: 1, outdoors: 1, legs: 1, sound: 2, moves: 1, home: 0, daily: 0, soft: 2 }, ov: {
    fly: { 1: 'owl,butterfly,bee,parrot,bat,seagull,duck,ladybird' },
    water: { 1: 'shark,goldfish,whale,dolphin,octopus', 2: 'crab,frog,duck,turtle,seagull' },
    legs: { 0: 'dolphin,snake,snail,shark,whale,goldfish,octopus' },
    big: { 1: 'elephant,giraffe,horse,camel,whale,cow,zebra,shark,ostrich', 2: 'tiger,lion,wolf,panda,sheep' },
    hand: { 1: 'spider,frog,snail,bee,butterfly,ladybird,goldfish,hedgehog,turtle,squirrel,crab,bat', 2: 'rabbit,owl,cat,duck,parrot,monkey,fox' },
    home: { 2: 'cat,dog,goldfish,rabbit,hedgehog,spider' }, daily: { 2: 'cat,dog,seagull,squirrel,bee' },
    sound: { 0: 'snail,butterfly,spider,goldfish,ladybird,turtle,shark,octopus,crab', 1: 'dog,cat,owl,parrot,cow,horse,duck,sheep,monkey,lion,wolf,elephant,frog,bee,seagull,dolphin' },
    soft: { 1: 'cat,rabbit,sheep,panda,hedgehog,squirrel,fox', 0: 'crab,shark,snail,turtle,snake,spider,frog,goldfish,octopus,ladybird,ostrich' },
    fun: { 2: 'cat,dog,dolphin,monkey' },
  } },
  Food: { def: { alive: 2, food: 1, home: 2, hand: 1, made: 2, daily: 2, soft: 2, outdoors: 0 }, ov: {
    sweet: { 1: 'banana,chocolate bar,pancake,ice cream,apple,pineapple,cookie,honey,strawberry,muffin,marshmallow,jam,birthday cake,lollipop,pumpkin pie,orange,grapes,coconut', 2: 'popcorn,cereal,watermelon,lemon,tomato' },
    made: { 1: 'pizza,chocolate bar,pancake,popcorn,spaghetti,cheese,bread,ice cream,hamburger,cookie,sandwich,soup,cereal,sausage,pretzel,muffin,marshmallow,noodles,jam,toast,birthday cake,lollipop,pumpkin pie', 0: 'banana,carrot,watermelon,egg,apple,pineapple,lemon,potato,strawberry,tomato,orange,grapes,coconut,garlic,corn on the cob' },
    alive: { 1: 'banana,carrot,watermelon,apple,pineapple,lemon,potato,strawberry,tomato,orange,grapes,coconut,garlic,corn on the cob,egg,honey', 0: 'chocolate bar,lollipop,marshmallow,jam,pretzel' },
    hand: { 0: 'watermelon,pineapple,pumpkin pie,birthday cake,soup,spaghetti,noodles,rice,cheese' },
    soft: { 1: 'pancake,ice cream,marshmallow,muffin,bread,toast,cheese', 0: 'chocolate bar,lollipop,pretzel,carrot,apple,cookie,coconut' },
    sound: { 2: 'popcorn,cereal,pretzel' }, outdoors: { 2: 'popcorn' },
  } },
  'Around the house': { def: { home: 1, made: 1, daily: 2, hand: 2, soft: 0, elec: 0, sound: 0, big: 0 }, ov: {
    hand: { 1: 'toothbrush,spoon,towel,scissors,candle,key,remote control,umbrella,frying pan,light bulb,photo frame,hairbrush,soap,calendar,door handle,saucepan,alarm clock,plug', 0: 'sofa,bookshelf,fridge,bathtub,vacuum cleaner,washing machine,curtain,staircase,window,rug,ironing board' },
    big: { 1: 'staircase', 2: 'bookshelf,fridge,bathtub,window,curtain,rug,sofa,ironing board' },
    elec: { 1: 'lamp,fridge,toaster,remote control,vacuum cleaner,washing machine,light bulb,alarm clock,kettle', 2: 'clock,plug' },
    soft: { 1: 'pillow,towel,blanket,curtain,rug,sofa', 2: 'doormat' },
    sound: { 1: 'alarm clock,vacuum cleaner,washing machine,kettle', 2: 'clock,toaster' },
    tool: { 1: 'scissors,broom,vacuum cleaner,washing machine,key,toaster,kettle,frying pan,saucepan', 2: 'ironing board' },
    outdoors: { 2: 'umbrella,doormat,bin' }, wear: { 2: 'towel' }, water: { 2: 'bathtub,soap' }, moves: { 0: 'sofa' },
  } },
  'Out and about': { def: { made: 1, outdoors: 1, big: 1, daily: 2, home: 0, hand: 0, sound: 2, elec: 2 }, ov: {
    big: { 0: 'post box,campfire', 2: 'bicycle,park bench,sandcastle,bus stop,tent,market stall,street lamp,traffic light' },
    wheels: { 1: 'bicycle,school bus,ice cream van,train,tractor,caravan,rollercoaster', 2: 'helicopter' },
    fly: { 1: 'helicopter,hot air balloon' }, water: { 1: 'rowing boat,canal,fountain,swimming pool', 2: 'beach,bridge,lighthouse' },
    moves: { 1: 'bicycle,school bus,ice cream van,train,helicopter,rowing boat,hot air balloon,tractor,rollercoaster,cable car', 2: 'caravan' },
    elec: { 1: 'traffic light,street lamp,cinema,supermarket,hospital,library,airport,rollercoaster,helicopter,cable car,fire station', 0: 'bicycle,park bench,tent,beach,farm,sandcastle,campfire,rowing boat,hot air balloon,fountain,bridge,canal,tunnel,market stall,playground slide,treehouse' },
    sound: { 0: 'park bench,bridge,sandcastle,tent,library,canal,beach', 1: 'school bus,ice cream van,train,tractor,helicopter,fire station,rollercoaster,airport' },
    fun: { 1: 'playground slide,swimming pool,zoo,skate park,rollercoaster,cinema,beach,sandcastle,treehouse,ice cream van', 2: 'bicycle,campfire,tent' },
    home: { 2: 'library' }, tool: { 2: 'tractor,helicopter' }, alive: { 0: 'sandcastle' },
  } },
  'Nature & space': { def: { made: 0, outdoors: 1, big: 2, hand: 0, home: 0, daily: 2, sound: 0, elec: 0, alive: 0 }, ov: {
    alive: { 1: 'sunflower,oak tree,mushroom,cactus,rose,fern,dandelion,leaf,acorn,pine cone,meadow', 2: 'feather,coral reef' },
    hand: { 1: 'seashell,pebble,acorn,rose,dandelion,pine cone,leaf,feather,snowflake', 2: 'cloud' },
    big: { 1: 'moon,volcano,mountain,waterfall,tornado,oak tree,sun,planet Mars,river,iceberg,desert,glacier,cave,island,star,ocean,meadow,galaxy,sand dune,comet,meteor', 0: 'snowflake,seashell,pebble,acorn,rose,mushroom,dandelion,pine cone,leaf,feather,puddle,fern,rainbow,lightning,cactus', 2: 'cloud,sunflower,thunder,rainbow' },
    sound: { 1: 'thunder,waterfall,tornado,river,ocean,lightning', 2: 'volcano' },
    water: { 1: 'waterfall,river,ocean,puddle,iceberg,coral reef,glacier', 2: 'island,cloud,rainbow' },
    soft: { 2: 'cloud,feather,meadow,sunflower,leaf' }, fly: { 2: 'feather,comet,meteor,star' },
    moves: { 1: 'tornado,river,waterfall,comet,meteor,lightning' , 2: 'cloud,ocean,volcano,planet Mars,moon,sun'},
    outdoors: { 1: 'moon,sun,star,comet,galaxy,meteor,planet Mars' }, fictional: { 0: 'moon' }, daily: { 1: 'sun,moon,cloud', 0: 'volcano,glacier,tornado,iceberg,comet,galaxy,meteor,planet Mars,cave,pebble' },
  } },
  'Toys & fun': { def: { made: 1, fun: 1, hand: 2, home: 2, sound: 0, soft: 0, elec: 0, daily: 0 }, ov: {
    hand: { 1: 'kite,yo-yo,bubble wand,marbles,whistle,crayon,paper plane,snow globe,magic wand,confetti,party hat,sparkler,comic book,dominoes,frisbee,puppet,jump rope,toy train', 0: 'trampoline,swing,sandpit,rocking horse,piano,drum,treasure chest,hula hoop,skateboard,jigsaw puzzle,board game,roller skates,building blocks', 2: 'football,teddy bear,guitar,telescope,trumpet,chess set,paintbrush,music box' },
    sound: { 1: 'drum,guitar,piano,trumpet,whistle,music box,football', 2: 'yo-yo,roller skates,skateboard,toy train,puppet' },
    soft: { 1: 'teddy bear,puppet,balloon', 2: 'sandpit' }, outdoors: { 1: 'kite,swing,trampoline,sandpit,frisbee,football,skateboard,hula hoop,roller skates,sparkler', 2: 'bubble wand,jump rope,snow globe,balloon' },
    home: { 0: 'swing,trampoline,sandpit' }, wheels: { 1: 'skateboard,roller skates,toy train', 2: 'rocking horse' },
    big: { 2: 'trampoline,swing,sandpit,rocking horse,piano,treasure chest' }, wear: { 1: 'party hat,roller skates', 2: 'puppet' },
    fly: { 1: 'kite,paper plane,balloon', 2: 'frisbee,football' }, elec: { 2: 'music box,toy train' },
    legs: { 2: 'teddy bear,puppet' }, tool: { 2: 'telescope,paintbrush' }, fictional: { 2: 'teddy bear,puppet,magic wand,treasure chest' },
    food: { 2: 'confetti' }, moves: { 2: 'toy train,yo-yo,skateboard' },
  } },
  'Clothes & things you wear': { def: { made: 1, wear: 1, home: 2, hand: 1, soft: 2, daily: 2, sound: 0 }, ov: {
    soft: { 1: 'sock,hat,glove,scarf,pajamas,sweater,mitten,slipper,beanie,tutu,cape,wig,apron', 0: 'sunglasses,watch,necklace,ring,button,zip,helmet,tiara,crown,bracelet,sneakers,boot,wellington boot,sandal' },
    outdoors: { 1: 'raincoat,wellington boot,sunglasses,backpack,umbrella hat,helmet', 2: 'hat,glove,scarf,sandal,boot,sneakers,belt,jeans,mitten,beanie,swimsuit,overalls' },
    big: { 0: 'sock,hat,glove,scarf,sunglasses' }, fun: { 2: 'costume,wig,tutu,cape,crown,tiara,bow tie,ribbon' },
    wear: { 0: 'button,zip,pocket,ribbon', 2: 'backpack' }, fictional: { 2: 'crown,tiara,cape,costume' }, tool: { 0: 'sock' },
    elec: { 2: 'watch' }, sound: { 2: 'sandal,sneakers,boot' }, legs: { 2: 'jeans,overalls' },
  } },
  'People & jobs': { def: { alive: 1, person: 1, legs: 1, home: 2, outdoors: 2, big: 0, hand: 0, sound: 1, moves: 1, daily: 2, made: 0 }, ov: {
    fictional: { 1: 'pirate,knight,wizard,superhero,mermaid,king', 2: 'detective,magician,clown' },
    outdoors: { 1: 'farmer,lifeguard,sailor,gardener,firefighter,pilot,bus driver,knight,pirate,mail carrier', 0: 'librarian,dentist,teacher,chef,baker,scientist' },
    water: { 1: 'lifeguard,sailor,pirate,mermaid' }, fly: { 2: 'pilot,astronaut,superhero' }, wheels: { 2: 'bus driver,mechanic' }, wear: { 0: 'astronaut' },
    fun: { 2: 'clown,magician,artist' }, tool: { 2: 'mechanic' },
  } },
  'Machines & tools': { def: { made: 1, tool: 1, hand: 2, home: 2, daily: 1, elec: 2, sound: 2, moves: 0 }, ov: {
    hand: { 1: 'hammer,compass,screwdriver,torch,magnet,camera,phone,calculator,saw', 0: 'ladder,wheelbarrow,submarine,rocket,crane,bulldozer,washing line,clock tower,drone,robot,sewing machine,printer,windmill pump,wheel,anchor,microscope,typewriter,computer' },
    big: { 1: 'submarine,rocket,crane,bulldozer,clock tower', 2: 'ladder,wheelbarrow,robot,windmill pump' },
    elec: { 1: 'torch,camera,computer,phone,calculator,drone,robot,sewing machine,printer', 0: 'hammer,ladder,wheelbarrow,compass,screwdriver,washing line,magnet,saw,anchor,wheel,paint roller,microscope' },
    wheels: { 1: 'wheelbarrow,bulldozer,wheel', 2: 'crane,rocket' }, outdoors: { 1: 'ladder,wheelbarrow,submarine,rocket,crane,bulldozer,washing line,clock tower,windmill pump,anchor,drone', 0: 'typewriter,computer,printer,calculator,sewing machine,phone' },
    fly: { 1: 'rocket,drone' }, water: { 1: 'submarine,anchor' }, moves: { 1: 'submarine,rocket,bulldozer,drone,robot', 2: 'crane,wheelbarrow' },
    daily: { 1: 'phone,computer,camera,clock tower', 0: 'submarine,rocket,crane,bulldozer,anchor,windmill pump,typewriter' }, sound: { 0: 'hammer,ladder,compass,magnet,washing line,anchor,wheel,paint roller', 1: 'rocket,bulldozer,drone,printer,phone,crane,saw,sewing machine,robot,submarine' },
    fictional: { 2: 'robot' }, fun: { 2: 'camera,drone,robot' }, legs: { 2: 'robot,ladder' },
  } },
  'Fantasy & stories': { def: { fictional: 1, made: 2, home: 0, outdoors: 2, big: 2, hand: 0, sound: 0, daily: 0 }, ov: {
    alive: { 1: 'dragon,unicorn,fairy,troll,ghost,genie,giant,phoenix,mermaid queen,talking tree,monster under the bed,sea serpent,elf,snowman,gingerbread man,scarecrow', 2: 'robot butler' },
    animal: { 1: 'dragon,unicorn,phoenix,sea serpent', 2: 'monster under the bed' }, person: { 1: 'fairy,elf,giant,mermaid queen,genie,troll', 2: 'ghost,scarecrow,snowman' },
    fly: { 1: 'dragon,fairy,phoenix,magic carpet,flying broomstick,ghost', 2: 'genie' }, big: { 1: 'dragon,giant,sea serpent,troll,pirate ship,castle tower', 0: 'fairy,elf,crystal ball,wishing well,treasure map,genie,gingerbread man' },
    legs: { 1: 'dragon,unicorn,fairy,troll,giant,elf,mermaid queen,scarecrow,snowman,gingerbread man,robot butler', 0: 'ghost,genie,sea serpent,magic carpet' },
    sound: { 1: 'dragon,unicorn,troll,giant,talking tree,ghost,monster under the bed,robot butler', 2: 'fairy,elf,genie' },
    water: { 1: 'sea serpent,pirate ship,mermaid queen', 2: 'wishing well' }, moves: { 1: 'dragon,unicorn,fairy,troll,giant,ghost,genie,phoenix,sea serpent,elf,robot butler,gingerbread man,magic carpet,flying broomstick,monster under the bed', 2: 'talking tree,snowman,scarecrow' },
    elec: { 2: 'robot butler,time machine' }, home: { 1: 'monster under the bed', 2: 'ghost,robot butler,crystal ball' }, hand: { 1: 'treasure map,crystal ball', 2: 'gingerbread man' },
    made: { 1: 'treasure map,crystal ball,castle tower,pirate ship,time machine,flying broomstick,magic carpet,robot butler,wishing well', 0: 'dragon,unicorn,troll,giant,phoenix,sea serpent,fairy,elf,ghost' },
    food: { 2: 'gingerbread man' }, wheels: { 0: 'pirate ship' }, tool: { 2: 'time machine,robot butler,flying broomstick' },
  } },
};
const cache = new Map();
function spec(cat) { return CATS[cat] || null; }
function traitsOf(item) {
  const key = item.cat + '|' + item.thing;
  if (cache.has(key)) return cache.get(key);
  const c = spec(item.cat), t = {};
  for (const tr of TRAITS) t[tr.id] = 0;
  if (c) {
    Object.assign(t, c.def);
    for (const [tr, groups] of Object.entries(c.ov)) for (const [val, list] of Object.entries(groups)) if (list.split(',').includes(item.thing)) t[tr] = Number(val);
  }
  // sensible cross-trait fixes
  if (t.animal) { t.person = 0; t.alive = 1; }
  if (t.food === 1) { t.wear = 0; t.sweet = t.sweet || 0; }
  if (t.made === 1 && t.alive !== 1) t.animal = 0;
  if (!t.fly) t.fly = t.fly || 0;
  for (const m of SETS) {
    const has = (set) => set.has(item.thing) || set.has('@' + item.cat);
    t[m.id] = has(m.yes) ? 1 : has(m.some) ? 2 : 0;
  }
  cache.set(key, t);
  return t;
}
function allNames(item) { return [item.thing]; }
module.exports = { TRAITS, GROUPS, CATS, traitsOf, allNames };
