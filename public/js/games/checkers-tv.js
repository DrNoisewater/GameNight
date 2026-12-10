import { make } from './boardgame-tv.js';
const g = make('checkers');
export const render = g.render, hotkey = g.hotkey, resultsBehind = true;
