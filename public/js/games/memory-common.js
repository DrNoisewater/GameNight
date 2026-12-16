// Memory Match — original vector pictures (three themes x 18), the card back, shared CSS.
import { el } from '../net.js';

const K = '#2b2118'; // outline
const S = `stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eyes = (y = 52, dx = 12, r = 4.2) => `<circle cx="${50 - dx}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${50 + dx}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${50 - dx + 1.5}" cy="${y - 1.5}" r="1.4" fill="#fff"/><circle cx="${50 + dx + 1.5}" cy="${y - 1.5}" r="1.4" fill="#fff"/>`;
const head = (c, r = 31, cy = 57) => `<circle cx="50" cy="${cy}" r="${r}" fill="${c}" ${S}/>`;
const nose = (c = '#e86f8c', y = 62) => `<ellipse cx="50" cy="${y}" rx="5" ry="3.6" fill="${c}" ${S} stroke-width="2"/>`;
const smile = (y = 66) => `<path d="M42 ${y}q8 8 16 0" fill="none" ${S} stroke-width="2.4"/>`;

const CRITTERS = [
  // cat
  `<path d="M22 44L24 14l22 16zM78 44L76 14L54 30z" fill="#f2a65a" ${S}/>${head('#f2a65a')}<path d="M27 26l4 8-9 2zM73 26l-4 8 9 2z" fill="#f6b8c0"/>${eyes()}<path d="M46 60h8l-4 5z" fill="#e86f8c" ${S} stroke-width="2"/>${smile(68)}<path d="M20 60l14 3M20 70l14-3M80 60l-14 3M80 70l-14-3" fill="none" ${S} stroke-width="2"/>`,
  // dog
  `<ellipse cx="22" cy="54" rx="11" ry="22" fill="#8a5a3a" ${S} transform="rotate(12 22 54)"/><ellipse cx="78" cy="54" rx="11" ry="22" fill="#8a5a3a" ${S} transform="rotate(-12 78 54)"/>${head('#e3b27c')}<ellipse cx="50" cy="66" rx="14" ry="11" fill="#f6dfc0" ${S} stroke-width="2"/>${eyes(50)}<ellipse cx="50" cy="60" rx="6" ry="4.4" fill="${K}"/><path d="M46 72q4 9 8 0" fill="#e86f8c" ${S} stroke-width="2"/>`,
  // bunny
  `<ellipse cx="36" cy="22" rx="9" ry="22" fill="#f5f0ea" ${S}/><ellipse cx="64" cy="22" rx="9" ry="22" fill="#f5f0ea" ${S}/><ellipse cx="36" cy="24" rx="4" ry="15" fill="#f6b8c0"/><ellipse cx="64" cy="24" rx="4" ry="15" fill="#f6b8c0"/>${head('#f5f0ea', 29, 62)}${eyes(58)}${nose('#f08aa0', 66)}<path d="M50 70v4M44 76q6 4 12 0" fill="none" ${S} stroke-width="2.2"/>`,
  // bear
  `<circle cx="26" cy="30" r="12" fill="#9a6b45" ${S}/><circle cx="74" cy="30" r="12" fill="#9a6b45" ${S}/><circle cx="26" cy="30" r="5.5" fill="#d9a77f"/><circle cx="74" cy="30" r="5.5" fill="#d9a77f"/>${head('#9a6b45')}<ellipse cx="50" cy="66" rx="13" ry="10" fill="#e7c9a6" ${S} stroke-width="2"/>${eyes(50)}<ellipse cx="50" cy="62" rx="5.5" ry="4" fill="${K}"/><path d="M50 66v4M45 71q5 4 10 0" fill="none" ${S} stroke-width="2"/>`,
  // mouse
  `<circle cx="24" cy="32" r="16" fill="#b7bcc4" ${S}/><circle cx="76" cy="32" r="16" fill="#b7bcc4" ${S}/><circle cx="24" cy="32" r="9" fill="#f6b8c0"/><circle cx="76" cy="32" r="9" fill="#f6b8c0"/>${head('#c9ced6', 28, 58)}${eyes(54, 11)}${nose('#f08aa0', 64)}<path d="M18 62l14 2M18 70l14-2M82 62l-14 2M82 70l-14-2" fill="none" ${S} stroke-width="2"/>`,
  // owl
  `<path d="M24 40l-6-22 20 12zM76 40l6-22-20 12z" fill="#8a6a4d" ${S}/>${head('#8a6a4d', 33, 58)}<circle cx="37" cy="52" r="13" fill="#f7efe0" ${S} stroke-width="2.4"/><circle cx="63" cy="52" r="13" fill="#f7efe0" ${S} stroke-width="2.4"/><circle cx="38" cy="53" r="6" fill="${K}"/><circle cx="62" cy="53" r="6" fill="${K}"/><circle cx="40" cy="51" r="2" fill="#fff"/><circle cx="64" cy="51" r="2" fill="#fff"/><path d="M44 64h12l-6 12z" fill="#f2a23a" ${S} stroke-width="2.4"/>`,
  // frog
  `<circle cx="30" cy="30" r="14" fill="#6cc070" ${S}/><circle cx="70" cy="30" r="14" fill="#6cc070" ${S}/><ellipse cx="50" cy="60" rx="38" ry="28" fill="#6cc070" ${S}/><circle cx="30" cy="30" r="7" fill="#fff" ${S} stroke-width="2"/><circle cx="70" cy="30" r="7" fill="#fff" ${S} stroke-width="2"/><circle cx="31" cy="31" r="3.4" fill="${K}"/><circle cx="69" cy="31" r="3.4" fill="${K}"/><path d="M26 62q24 20 48 0" fill="none" ${S}/><circle cx="44" cy="52" r="1.8" fill="${K}"/><circle cx="56" cy="52" r="1.8" fill="${K}"/><circle cx="24" cy="64" r="5" fill="#f08aa0" opacity=".6"/><circle cx="76" cy="64" r="5" fill="#f08aa0" opacity=".6"/>`,
  // pig
  `<path d="M22 42L18 18l22 12zM78 42l4-24-22 12z" fill="#f08aa0" ${S}/>${head('#f4a6b8')}<ellipse cx="50" cy="64" rx="15" ry="11" fill="#f08aa0" ${S}/><ellipse cx="45" cy="64" rx="2.6" ry="4" fill="${K}"/><ellipse cx="55" cy="64" rx="2.6" ry="4" fill="${K}"/>${eyes(48)}`,
  // fox
  `<path d="M16 50L20 12l28 22zM84 50L80 12L52 34z" fill="#e8742c" ${S}/><path d="M24 30l2 10 8-5zM76 30l-2 10-8-5z" fill="#2b2118"/><path d="M50 26C30 26 16 42 18 58c4 14 20 28 32 28s28-14 32-28C84 42 70 26 50 26z" fill="#e8742c" ${S}/><path d="M18 58c10 4 22 8 32 16 10-8 22-12 32-16-4 14-20 28-32 28S22 72 18 58z" fill="#fff6ea"/>${eyes(50, 13)}<ellipse cx="50" cy="74" rx="5" ry="3.8" fill="${K}"/>`,
  // panda
  `<circle cx="26" cy="30" r="12" fill="${K}"/><circle cx="74" cy="30" r="12" fill="${K}"/>${head('#fbf8f2')}<ellipse cx="36" cy="52" rx="8" ry="11" fill="${K}" transform="rotate(20 36 52)"/><ellipse cx="64" cy="52" rx="8" ry="11" fill="${K}" transform="rotate(-20 64 52)"/><circle cx="37" cy="52" r="3" fill="#fff"/><circle cx="63" cy="52" r="3" fill="#fff"/><ellipse cx="50" cy="64" rx="5.5" ry="4" fill="${K}"/><path d="M44 70q6 5 12 0" fill="none" ${S} stroke-width="2.2"/>`,
  // lion
  `<circle cx="50" cy="54" r="40" fill="#c4781f" ${S}/><circle cx="50" cy="56" r="29" fill="#f2c055" ${S}/><circle cx="26" cy="30" r="9" fill="#f2c055" ${S}/><circle cx="74" cy="30" r="9" fill="#f2c055" ${S}/>${eyes(52, 11)}<path d="M44 60h12l-6 7z" fill="#a34b2c" ${S} stroke-width="2"/><path d="M50 67v4M43 72q7 5 14 0" fill="none" ${S} stroke-width="2.2"/>`,
  // penguin
  `<ellipse cx="50" cy="54" rx="32" ry="36" fill="#2f3b4c" ${S}/><ellipse cx="50" cy="62" rx="22" ry="26" fill="#f6f2ea"/>${eyes(44, 11)}<path d="M42 54h16l-8 11z" fill="#f2a23a" ${S} stroke-width="2.4"/><path d="M18 56q-8 12 2 24M82 56q8 12-2 24" fill="none" ${S}/>`,
  // fish
  `<path d="M70 50L92 30v40z" fill="#f2a65a" ${S}/><ellipse cx="46" cy="50" rx="32" ry="22" fill="#4aa8d8" ${S}/><path d="M40 28l8-10 8 10M40 72l8 10 8-10" fill="#2f87b8" ${S}/><circle cx="32" cy="44" r="5.5" fill="#fff" ${S} stroke-width="2"/><circle cx="31" cy="44" r="2.6" fill="${K}"/><path d="M44 36q8 14 0 28M56 38q6 12 0 24" fill="none" stroke="#2f87b8" stroke-width="2.4"/><path d="M20 56q6 4 12 0" fill="none" ${S} stroke-width="2.2"/>`,
  // bee
  `<ellipse cx="34" cy="30" rx="16" ry="11" fill="#d8eefc" ${S} stroke-width="2.4" transform="rotate(-24 34 30)"/><ellipse cx="62" cy="28" rx="16" ry="11" fill="#d8eefc" ${S} stroke-width="2.4" transform="rotate(20 62 28)"/><ellipse cx="50" cy="58" rx="30" ry="26" fill="#f6c93a" ${S}/><path d="M42 33q-6 25 0 50M58 33q6 25 0 50" fill="none" stroke="${K}" stroke-width="7"/>${eyes(50, 12)}<path d="M43 63q7 6 14 0" fill="none" ${S} stroke-width="2.2"/><path d="M40 16q-4 8 2 12M60 16q4 8-2 12" fill="none" ${S} stroke-width="2.4"/>`,
  // turtle
  `<circle cx="22" cy="62" r="9" fill="#7ec97a" ${S}/><circle cx="78" cy="62" r="9" fill="#7ec97a" ${S}/><path d="M50 14c24 0 34 16 34 38H16c0-22 10-38 34-38z" fill="#4e9a5a" ${S}/><path d="M50 14v38M30 24l8 28M70 24l-8 28" fill="none" ${S} stroke-width="2.2"/><ellipse cx="50" cy="70" rx="28" ry="10" fill="#7ec97a" ${S}/><circle cx="40" cy="70" r="2.4" fill="${K}"/><circle cx="60" cy="70" r="2.4" fill="${K}"/><path d="M45 76q5 3 10 0" fill="none" ${S} stroke-width="2"/>`,
  // duck
  `<circle cx="50" cy="48" r="32" fill="#fbd23b" ${S}/><path d="M26 12q24-12 48 0" fill="none" ${S} stroke-width="0"/><ellipse cx="50" cy="66" rx="22" ry="11" fill="#f2863a" ${S}/><path d="M32 66h36" ${S} stroke-width="2"/>${eyes(42, 14)}<path d="M44 20q6-12 12 0" fill="none" ${S} stroke-width="3"/>`,
  // elephant
  `<ellipse cx="20" cy="50" rx="17" ry="26" fill="#a9b3c0" ${S}/><ellipse cx="80" cy="50" rx="17" ry="26" fill="#a9b3c0" ${S}/><ellipse cx="20" cy="50" rx="9" ry="17" fill="#f0b6bf"/><ellipse cx="80" cy="50" rx="9" ry="17" fill="#f0b6bf"/>${head('#bcc5d0', 29, 46)}${eyes(40, 12)}<path d="M40 56q-2 30 10 32q8 0 8-12" fill="none" stroke="${K}" stroke-width="15" stroke-linecap="round"/><path d="M40 56q-2 30 10 32q8 0 8-12" fill="none" stroke="#bcc5d0" stroke-width="9" stroke-linecap="round"/>`,
  // koala
  `<circle cx="22" cy="36" r="17" fill="#9ca3ad" ${S}/><circle cx="78" cy="36" r="17" fill="#9ca3ad" ${S}/><circle cx="22" cy="36" r="9" fill="#f1ece6"/><circle cx="78" cy="36" r="9" fill="#f1ece6"/>${head('#aeb5bf', 30, 56)}${eyes(50, 12)}<ellipse cx="50" cy="62" rx="8" ry="11" fill="${K}"/><path d="M42 74q8 6 16 0" fill="none" ${S} stroke-width="2.2"/>`,
];

const leaf = (x, y, rot = 0) => `<path d="M0 0q10-14 22-8q-4 14-22 8z" fill="#58b368" ${S} stroke-width="2.4" transform="translate(${x} ${y}) rotate(${rot})"/>`;
const TREATS = [
  // apple
  `<path d="M50 30C30 18 12 34 16 58c4 20 20 30 34 24 14 6 30-4 34-24 4-24-14-40-34-28z" fill="#e0483a" ${S}/><path d="M50 30q0-12 6-18" fill="none" ${S}/>${leaf(52, 18, -20)}<path d="M28 44q-4 8-2 16" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`,
  // cherry
  `<path d="M30 66Q36 30 62 14M72 70Q66 34 62 14" fill="none" ${S}/>${leaf(62, 14, 10)}<circle cx="30" cy="70" r="16" fill="#d12c3f" ${S}/><circle cx="72" cy="74" r="16" fill="#d12c3f" ${S}/><circle cx="25" cy="65" r="4" fill="#fff" opacity=".55"/><circle cx="67" cy="69" r="4" fill="#fff" opacity=".55"/>`,
  // banana
  `<path d="M22 30C20 62 44 86 80 78c4-1 4-6 0-6C52 70 38 52 36 26c0-5-14-6-14 4z" fill="#f7d44a" ${S}/><path d="M22 26l14-2" ${S}/><path d="M80 78l6-2" stroke="#6b4a2a" stroke-width="5" stroke-linecap="round"/>`,
  // orange
  `<circle cx="50" cy="56" r="33" fill="#f4922c" ${S}/>${leaf(50, 24, -30)}<path d="M50 24v-6" ${S}/><circle cx="40" cy="48" r="1.6" fill="#c46410"/><circle cx="58" cy="58" r="1.6" fill="#c46410"/><circle cx="46" cy="68" r="1.6" fill="#c46410"/><path d="M30 48q-2 8 2 16" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`,
  // strawberry
  `<path d="M50 88C26 74 14 52 18 36c3-10 14-12 32-6 18-6 29-4 32 6 4 16-8 38-32 52z" fill="#e8344e" ${S}/><path d="M34 30l16-10 16 10-16 4zM44 22l6-8 6 8" fill="#58b368" ${S} stroke-width="2.4"/><g fill="#fbe08a"><ellipse cx="36" cy="48" rx="2" ry="3"/><ellipse cx="50" cy="46" rx="2" ry="3"/><ellipse cx="64" cy="48" rx="2" ry="3"/><ellipse cx="42" cy="62" rx="2" ry="3"/><ellipse cx="58" cy="62" rx="2" ry="3"/><ellipse cx="50" cy="74" rx="2" ry="3"/></g>`,
  // grapes
  `<path d="M50 28q0-10 10-14" fill="none" ${S}/>${leaf(52, 20, -10)}<g fill="#8a4fc4" ${S} stroke-width="2.4"><circle cx="34" cy="42" r="12"/><circle cx="58" cy="42" r="12"/><circle cx="46" cy="58" r="12"/><circle cx="70" cy="58" r="12"/><circle cx="22" cy="58" r="12"/><circle cx="34" cy="74" r="12"/><circle cx="58" cy="74" r="12"/><circle cx="46" cy="88" r="9"/></g><circle cx="30" cy="38" r="3" fill="#fff" opacity=".5"/>`,
  // pear
  `<path d="M50 20c14 0 14 18 18 28 14 14 8 40-18 40S18 62 32 48c4-10 4-28 18-28z" fill="#a9d056" ${S}/><path d="M50 20q0-8 6-12" fill="none" ${S}/>${leaf(52, 14, -20)}<path d="M34 60q-2 8 4 14" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`,
  // lemon
  `<path d="M12 50q0-22 38-22t38 22q0 22-38 22T12 50zM8 50l6-3v6zM92 50l-6-3v6z" fill="#f7e04a" ${S}/><path d="M30 44q6-8 18-8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>`,
  // watermelon
  `<path d="M10 40a40 40 0 0080 0z" fill="#e8445a" ${S}/><path d="M10 40a40 40 0 0080 0" fill="none" stroke="#58b368" stroke-width="7"/><path d="M10 40h80" ${S}/><g fill="${K}"><ellipse cx="34" cy="52" rx="2.4" ry="4"/><ellipse cx="50" cy="60" rx="2.4" ry="4"/><ellipse cx="66" cy="52" rx="2.4" ry="4"/><ellipse cx="50" cy="48" rx="2.4" ry="4"/></g>`,
  // pineapple
  `<path d="M50 30L38 8l10 8 2-12 2 12 10-8z" fill="#58b368" ${S} stroke-width="2.4"/><ellipse cx="50" cy="60" rx="24" ry="30" fill="#f6b83a" ${S}/><path d="M32 42l36 36M44 32l30 30M26 54l26 26M68 42L32 78M56 32L26 62M74 54L48 80" fill="none" stroke="#b97f17" stroke-width="2"/>`,
  // cupcake
  `<path d="M26 54h48l-6 32H32z" fill="#e9a35a" ${S}/><path d="M38 54l2 30M50 54v32M62 54l-2 30" stroke="#b97f17" stroke-width="2"/><path d="M22 54c-6-14 8-18 12-22 2-14 30-14 32 0 4 4 18 8 12 22z" fill="#f6a6c4" ${S}/><circle cx="50" cy="20" r="6" fill="#d12c3f" ${S} stroke-width="2.4"/>`,
  // ice cream
  `<path d="M30 52h40L50 92z" fill="#e3b06a" ${S}/><path d="M38 52l12 30M50 52l-8 30M62 52L50 84" stroke="#b97f17" stroke-width="2"/><circle cx="50" cy="40" r="22" fill="#f6a6c4" ${S}/><circle cx="50" cy="22" r="14" fill="#fbf0d6" ${S}/><circle cx="50" cy="8" r="0"/><circle cx="52" cy="10" r="5" fill="#d12c3f" ${S} stroke-width="2"/>`,
  // donut
  `<path fill-rule="evenodd" d="M50 14a36 36 0 100 72 36 36 0 000-72zm0 28a8 8 0 110 16 8 8 0 010-16z" fill="#e9a35a" ${S}/><path fill-rule="evenodd" d="M50 20a30 30 0 00-27 42c4-6 8-4 12 0 4-6 8-6 12 0 4-6 8-6 12 0 4-6 8-4 12 0A30 30 0 0050 20zm0 24a6 6 0 110 12 6 6 0 010-12z" fill="#f08aa8" stroke="${K}" stroke-width="2"/><g stroke-width="3" stroke-linecap="round"><path d="M34 34l5-3" stroke="#fff"/><path d="M62 30l5 3" stroke="#6cc0f0"/><path d="M72 48l5 1" stroke="#fff"/><path d="M26 52l1-5" stroke="#f7d44a"/><path d="M52 68l-1 5" stroke="#6cc0f0"/></g>`,
  // pizza
  `<path d="M50 90L12 22q38-16 76 0z" fill="#f6c453" ${S}/><path d="M12 22q38-16 76 0" fill="none" stroke="#c4781f" stroke-width="8" stroke-linecap="round"/><circle cx="38" cy="38" r="7" fill="#d1383a" ${S} stroke-width="2.2"/><circle cx="62" cy="36" r="7" fill="#d1383a" ${S} stroke-width="2.2"/><circle cx="50" cy="60" r="7" fill="#d1383a" ${S} stroke-width="2.2"/>`,
  // carrot
  `<path d="M50 28L36 86q14 8 28 0z" fill="#f4822c" ${S} transform="rotate(-6 50 56)"/><path d="M38 52l8 2M42 66l8 2M52 44l8 2" stroke="#c4561a" stroke-width="2.2" stroke-linecap="round"/><path d="M50 26q-14-6-14-16 14 0 14 16zM50 26q0-14 8-18 6 12-8 18zM50 26q14-4 20-14-14-4-20 14z" fill="#58b368" ${S} stroke-width="2.4"/>`,
  // mushroom
  `<path d="M36 52h28l4 34H32z" fill="#f3e8d2" ${S}/><path d="M10 54C10 26 30 14 50 14s40 12 40 40z" fill="#d1383a" ${S}/><circle cx="32" cy="34" r="6" fill="#fff"/><circle cx="56" cy="28" r="7" fill="#fff"/><circle cx="72" cy="42" r="5" fill="#fff"/><circle cx="46" cy="44" r="4" fill="#fff"/>`,
  // cookie
  `<circle cx="50" cy="50" r="38" fill="#d9a05b" ${S}/><g fill="#5a3a22"><circle cx="36" cy="38" r="5.5"/><circle cx="62" cy="34" r="5"/><circle cx="68" cy="58" r="6"/><circle cx="42" cy="62" r="5"/><circle cx="52" cy="48" r="3.6"/><circle cx="30" cy="56" r="3.4"/></g><path d="M80 30q4 6 4 12" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="4" stroke-linecap="round"/>`,
  // popsicle
  `<rect x="43" y="64" width="14" height="28" rx="5" fill="#e3b06a" ${S}/><path d="M26 66V34a24 24 0 0148 0v32z" fill="#6cc0f0" ${S}/><path d="M26 50h48v16H26z" fill="#f6a6c4"/><path d="M26 50h48M26 66V34a24 24 0 0148 0v32z" fill="none" ${S}/><path d="M36 34q2-10 10-12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`,
];

const SHAPE_PATH = [
  (c) => `<circle cx="50" cy="50" r="32" fill="${c}" ${S}/>`,
  (c) => `<rect x="20" y="20" width="60" height="60" rx="8" fill="${c}" ${S}/>`,
  (c) => `<path d="M50 16L86 80H14z" fill="${c}" ${S}/>`,
  (c) => `<path d="M50 12l11 25 27 3-20 19 6 27-24-14-24 14 6-27-20-19 27-3z" fill="${c}" ${S}/>`,
  (c) => `<path d="M50 84C20 62 12 46 12 34a20 20 0 0138-8 20 20 0 0138 8c0 12-8 28-38 50z" fill="${c}" ${S}/>`,
  (c) => `<path d="M50 10l34 40-34 40-34-40z" fill="${c}" ${S}/>`,
  (c) => `<path d="M30 14h40l22 36-22 36H30L8 50z" fill="${c}" ${S}/>`,
  (c) => `<path d="M38 12h24v26h26v24H62v26H38V62H12V38h26z" fill="${c}" ${S}/>`,
  (c) => `<path d="M68 14A38 38 0 1068 86 30 30 0 0168 14z" fill="${c}" ${S}/>`,
];
const WARM = ['#e8503a', '#3a7bd5', '#2fa66a', '#f2b632', '#e0609a', '#8a55c8', '#f08a2c', '#27a7b8', '#6b7a8f'];
const SHAPES = [];
for (let i = 0; i < 9; i++) SHAPES.push(SHAPE_PATH[i](WARM[i]) + `<circle cx="50" cy="50" r="6" fill="#fff" opacity=".85"/>`);
for (let i = 0; i < 9; i++) SHAPES.push(SHAPE_PATH[i](WARM[(i + 4) % 9]) + `<path d="M50 30v40M30 50h40" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>`);

export const THEMES = { critters: CRITTERS, treats: TREATS, shapes: SHAPES };
export const THEME_NAME = { critters: 'Critters', treats: 'Treats', shapes: 'Shapes' };
export function pictureSvg(theme, idx) {
  const inner = (THEMES[theme] || CRITTERS)[idx % 18];
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;
}

export const CSS = `
@keyframes mm-flip { from { transform: scaleX(.04); } to { transform: none; } }
@keyframes mm-hit { 0%,100% { transform: none; } 40% { transform: scale(1.1); } }
.mm-grid { display: grid; }
.mm-cell { position: relative; border: 0; padding: 0; background: none; border-radius: 14%; font-family: var(--sans); }
.mm-face, .mm-back { position: absolute; inset: 0; border-radius: 14%; display: flex; align-items: center; justify-content: center; }
.mm-back { background: radial-gradient(circle at 20% 25%, #fff 0 1.5px, transparent 2px), radial-gradient(circle at 75% 20%, #fff 0 1px, transparent 1.6px), radial-gradient(circle at 60% 78%, #fff 0 1.6px, transparent 2px), radial-gradient(circle at 18% 80%, #ffe9a8 0 1.2px, transparent 1.8px), radial-gradient(circle at 85% 65%, #ffe9a8 0 1.4px, transparent 2px), linear-gradient(160deg, #8a6ee0, #5b3fb8); box-shadow: inset 0 0 0 4px #e8dcff, 0 3px 0 rgba(0,0,0,.3), 0 6px 12px rgba(0,0,0,.28); color: #ffe27a; font-family: var(--serif); font-weight: 800; }
.mm-back svg { filter: drop-shadow(0 0 3px rgba(255,226,122,.8)); }
.mm-back svg { width: 38%; height: 38%; }
.mm-face { background: linear-gradient(#fffdfa, #f3ecff); box-shadow: 0 3px 0 rgba(0,0,0,.18), 0 6px 12px rgba(0,0,0,.3); padding: 9%; }
.mm-face svg { width: 100%; height: 100%; }
.mm-cell.new .mm-face { animation: mm-flip .3s ease both; }
.mm-cell.mine .mm-face { box-shadow: 0 0 0 4px var(--gold), 0 6px 14px rgba(0,0,0,.4); }
.mm-cell.done .mm-face { background: linear-gradient(#f3ecff, #e2d6fa); box-shadow: 0 0 0 4px var(--own, #888), 0 2px 6px rgba(0,0,0,.3); }
.mm-cell.done.hit .mm-face { animation: mm-hit .45s ease; }
.mm-cell.done::before { content: '\\2605'; position: absolute; right: -6%; top: -8%; z-index: 2; width: 30%; height: 30%; border-radius: 50%; background: var(--own, #888); color: #fff; font-size: 10px; line-height: 1; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 2px #fff; }
.mm-cell.done.hit::after { content: '\\2728'; position: absolute; left: 50%; top: 50%; z-index: 3; font-size: 56px; line-height: 1; margin: -28px 0 0 -28px; pointer-events: none; animation: mm-spark .9s ease-out both; }
@keyframes mm-spark { 0% { transform: scale(.2) rotate(0); opacity: 1; } 100% { transform: scale(2.2) rotate(90deg); opacity: 0; } }
.mm-cell.pickable { cursor: pointer; }
.mm-cell:disabled { opacity: 1; }
`;
export const STAR = `<svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.3 6.8.5-5.2 4.4 1.7 6.6L12 16l-5.9 3.8 1.7-6.6L2.6 8.8l6.8-.5z" fill="currentColor"/></svg>`;
export function cellNode(v, i, { onClick, size, ownerColor, isNew, hit, mineFlip }) {
  const val = v.cells[i], owner = v.owner[i];
  const up = val != null;
  const cls = `mm-cell${up ? '' : ' pickable'}${owner != null ? ' done' : ''}${isNew ? ' new' : ''}${hit ? ' hit' : ''}${mineFlip ? ' mine' : ''}`;
  return el('button', { class: cls, type: 'button', 'aria-label': up ? `Card ${i + 1}, face up` : `Card ${i + 1}, face down`, disabled: !onClick || up, style: { width: `${size}px`, height: `${size}px`, '--own': ownerColor || '#888' }, onclick: onClick },
    up ? el('span', { class: 'mm-face', html: pictureSvg(v.theme, val) }) : el('span', { class: 'mm-back', html: STAR }));
}
