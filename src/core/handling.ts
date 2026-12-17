import { HandlingConfig } from './types';
export interface DasState { direction:-1|0|1; charge:number; repeat:number; dcd:number; lastDirection:-1|1 }
export function createDas():DasState { return {direction:0,charge:0,repeat:0,dcd:0,lastDirection:1}; }
export function updateDas(state:DasState, left:boolean,right:boolean, config:HandlingConfig, dtFrames:number):{state:DasState;move:number} {
  let direction:left&&right?0:(left?-1:right?1:0);
  let s={...state};
  if(direction!==0&&direction!==s.direction){s.direction=direction;s.lastDirection=direction;s.charge=0;s.repeat=0;}
  if(direction===0){s.direction=0;s.charge=0;s.repeat=0;return {state:s,move:0};}
  s.charge+=dtFrames;
  let move=0;
  if(s.charge>=config.dasFrames&&s.repeat<=0){
    move=direction;
    if(config.arrFrames===0){move=direction*1000;s.repeat=0;}else{s.repeat=config.arrFrames;}
  }
  s.repeat-=dtFrames;
  if(s.repeat<0)s.repeat=0;
  return {state:s,move};
}
