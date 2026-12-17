import { Active, Board, Rotation } from './types';
import { collides } from './board';
import { rotateState } from './tetromino';

export type Kick=[number,number];
// Coordinates are in gameplay y-down. Reference tables are converted to y-down by negating y.
const JLSTZ:Record<string,Kick[]>={
 '0>1':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]], '1>0':[[0,0],[1,0],[1,1],[0,-2],[1,-2]],
 '1>2':[[0,0],[1,0],[1,1],[0,-2],[1,-2]], '2>1':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
 '2>3':[[0,0],[1,0],[1,-1],[0,2],[1,2]], '3>2':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
 '3>0':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]], '0>3':[[0,0],[1,0],[1,-1],[0,2],[1,2]]
};
const I:Record<string,Kick[]>={
 '0>1':[[0,0],[-2,0],[1,0],[-2,1],[1,-2]], '1>0':[[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
 '1>2':[[0,0],[-1,0],[2,0],[-1,-2],[2,1]], '2>1':[[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
 '2>3':[[0,0],[2,0],[-1,0],[2,-1],[-1,2]], '3>2':[[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
 '3>0':[[0,0],[1,0],[-2,0],[1,2],[-2,-1]], '0>3':[[0,0],[-1,0],[2,0],[-1,-2],[2,1]]
};
const I180:Record<string,Kick[]>={'0>2':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'2>0':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'1>3':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'3>1':[[0,0],[0,-1],[-1,0],[1,0],[0,1]]};
const NORMAL180:Record<string,Kick[]>={'0>2':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'2>0':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'1>3':[[0,0],[0,-1],[-1,0],[1,0],[0,1]],'3>1':[[0,0],[0,-1],[-1,0],[1,0],[0,1]]};
export function attemptRotation(board:Board,a:Active,delta:number):{active:Active;success:boolean;kick:boolean} {
  const from=a.rotation,to=rotateState(from,delta);
  if(a.piece==='O') return {active:{...a,rotation:to},success:true,kick:false};
  const table=Math.abs(delta)==2?(a.piece==='I'?I180:NORMAL180):(a.piece==='I'?I:JLSTZ);
  const tests=table[`${from}>${to}`]??[[0,0]];
  for(const [dx,dy] of tests){const next={...a,rotation:to,x:a.x+dx,y:a.y+dy,lastKick:dx!==0||dy!==0};if(!collides(board,next))return {active:next,success:true,kick:next.lastKick};}
  return {active:a,success:false,kick:false};
}
