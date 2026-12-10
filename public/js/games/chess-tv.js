import { make } from './boardgame-tv.js';
const g = make('chess');
export const render = g.render, hotkey = g.hotkey, resultsBehind = true;
