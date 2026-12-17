export type ClearKind='none'|'single'|'double'|'triple'|'quad'|'tspin-mini'|'tspin-single'|'tspin-double'|'tspin-triple';
export interface AttackState { b2b:number; surge:number; combo:number; lastClear:ClearKind; sent:number; pendingGarbage:number }
export interface AttackConfig { clearAttack:Record<number,number>; combo:number[]; b2bBonus:number; allClear:number; surgeThreshold:number }
export const DEFAULT_ATTACK:AttackConfig={clearAttack:{0:0,1:0,2:1,3:2,4:4},combo:[0,1,1,2,2,3,3,4,4,4,5],b2bBonus:1,allClear:5,surgeThreshold:4};
export function isB2b(kind:ClearKind):boolean { return kind==='quad'||kind==='tspin-single'||kind==='tspin-double'||kind==='tspin-triple'; }
export function applyClear(state:AttackState,kind:ClearKind,allClear:boolean,cfg=DEFAULT_ATTACK):AttackState {
  if(kind==='none') return {...state,lastClear:'none'};
  const hard=isB2b(kind);
  let b2b=state.b2b, surge=state.surge;
  if(hard||allClear){b2b+=1;if(b2b>=cfg.surgeThreshold)surge=b2b;}else{b2b=0;surge=0;}
  const lines=kind==='quad'?4:kind==='tspin-triple'?3:kind==='tspin-double'?2:kind==='tspin-single'?1:kind==='single'?1:kind==='double'?2:kind==='triple'?3:0;
  let attack=cfg.clearAttack[lines]??0;
  if(kind.startsWith('tspin'))attack=kind==='tspin-triple'?6:kind==='tspin-double'?4:kind==='tspin-single'?2:0;
  if(hard||allClear)attack+=cfg.b2bBonus;
  if(allClear)attack+=cfg.allClear;
  const combo=state.combo+1; attack+=cfg.combo[Math.min(combo,cfg.combo.length-1)]??0;
  return {...state,b2b,surge,combo,lastClear:kind,sent:state.sent+attack};
}
export function releaseSurge(state:AttackState):{state:AttackState;packets:number[]} {
  if(state.surge<=0)return {state,packets:[]};
  const v=state.surge; const packets=[Math.ceil(v/3),Math.floor(v/3),v-Math.ceil(v/3)-Math.floor(v/3)];
  return {state:{...state,surge:0,b2b:0},packets};
}
