import { Active, GameConfig, HandlingConfig, KeyMap, Piece, Rotation } from './types';
import { clearLines, collides, emptyBoard, merge, toppedOut, WIDTH, VISIBLE, HEIGHT } from './board';
import { SevenBag, seededRandom } from './bag';
import { attemptRotation } from './rotation';
import { createDas, updateDas } from './handling';
import { AttackState, applyClear, ClearKind, releaseSurge } from './attack';

export interface GameState {
  board:ReturnType<typeof emptyBoard>; active:Active|null; queue:Piece[]; hold:Piece|null; holdUsed:boolean;
  status:'ready'|'playing'|'paused'|'over'; overReason:string; gravity:number; lockTimer:number; lockResets:number;
  attack:AttackState; pendingGarbage:number; sent:number;
}
export const DEFAULT_GAME_CONFIG:GameConfig={gravity:1,lockDelayMs:500,maxLockResets:15,hiddenRows:20};
export function createGame(seed=1):GameState {
  const bag=new SevenBag(seededRandom(seed)); const queue=Array.from({length:5},()=>bag.next());
  return {board:emptyBoard(),active:null,queue,hold:null,holdUsed:false,status:'ready',overReason:'',gravity:0,lockTimer:0,lockResets:0,
    attack:{b2b:0,surge:0,combo:-1,lastClear:'none',sent:0,pendingGarbage:0},pendingGarbage:0,sent:0};
}
export function spawn(state:GameState,bag=new SevenBag()):GameState {
  const piece=state.queue.shift()??bag.next(); const queue=[...state.queue,bag.next()];
  const active:Active={piece,rotation:0,x:piece==='O'?4:3,y:VISIBLE-2,lastKick:false};
  if(collides(state.board,active))return {...state,status:'over',overReason:'Spawn blocked',active:null,queue};
  return {...state,active,queue,lockTimer:0,lockResets:0};
}
export function hold(state:GameState,bag=new SevenBag()):GameState {
  if(state.holdUsed||!state.active)return state;
  const old=state.active.piece; const piece=state.hold??state.queue.shift()??bag.next();
  const queue=state.hold?[...state.queue]:[...state.queue,bag.next()];
  const active:Active={piece,rotation:0,x:piece==='O'?4:3,y:VISIBLE-2,lastKick:false};
  if(collides(state.board,active))return {...state,status:'over',overReason:'Hold spawn blocked'};
  return {...state,active,queue,hold:old,holdUsed:true,lockTimer:0,lockResets:0};
}
export function move(state:GameState,dx:number):GameState {
  if(!state.active)return state; const next={...state.active,x:state.active.x+dx}; if(collides(state.board,next))return state;
  return {...state,active:next};
}
export function rotate(state:GameState,delta:number):GameState {
  if(!state.active)return state; const r=attemptRotation(state.board,state.active,delta); return r.success?{...state,active:r.active}:state;
}
export function lock(state:GameState):GameState {
  if(!state.active)return state;
  const merged=merge(state.board,state.active); const above=state.active.cells??0;
  const result=clearLines(merged); const allClear=result.board.every(v=>v===null);
  let kind:ClearKind=result.count===0?'none':result.count===1?'single':result.count===2?'double':result.count===3?'triple':'quad';
  if(state.active.piece==='T'&&state.active.lastKick) kind=result.count===1?'tspin-single':result.count===2?'tspin-double':result.count===3?'tspin-triple':'tspin-mini';
  const attack=applyClear(state.attack,kind,allClear);
  const released=releaseSurge(attack);
  const pending=Math.max(0,state.pendingGarbage-released.packets.reduce((a,b)=>a+b,0));
  return {...state,board:result.board,active:null,holdUsed:false,attack:released.state,pendingGarbage:pending,sent:state.sent+attack.sent-state.attack.sent};
}
export function step(state:GameState,dtMs:number,cfg=DEFAULT_GAME_CONFIG,handling:HandlingConfig={dasFrames:8,arrFrames:2,dcdFrames:0,sdf:1}):GameState {
  if(state.status!=='playing'||!state.active)return state;
  let s={...state}; let gravity=handling.sdf==='inf'?1e9:cfg.gravity*handling.sdf;
  let distance=gravity*dtMs/1000;
  if(handling.sdf==='inf'){distance=HEIGHT;}
  const steps=Math.floor(distance); for(let i=0;i<steps;i++){const next={...s.active!,y:s.active!.y+1};if(!collides(s.board,next))s.active=next;else break;}
  const grounded=!collides(s.board,{...s.active!,y:s.active!.y+1});
  if(!grounded){s.lockTimer+=dtMs;if(s.lockTimer>=cfg.lockDelayMs){return lock(s);} }else{s.lockTimer=0;}
  return s;
}
