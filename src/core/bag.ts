import { Piece } from './types';
import { PIECES } from './tetromino';

export type Random = () => number;
export class SevenBag {
  private bag:Piece[]=[];
  constructor(private random:Random=Math.random){}
  private refill(){ this.bag=[...PIECES]; for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];} }
  next():Piece { if(!this.bag.length)this.refill(); return this.bag.shift()!; }
}
export function seededRandom(seed:number):Random {
  let s=seed>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
}
