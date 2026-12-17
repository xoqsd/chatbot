import { Piece, Rotation } from './types';

export const PIECES: Piece[] = ['I','O','T','S','Z','J','L'];
export const COLORS: Record<Piece,string> = { I:'#43d9ff', O:'#ffd84a', T:'#b86cff', S:'#58df72', Z:'#ff5c73', J:'#4f80ff', L:'#ff9f43' };

const SHAPES: Record<Piece,string[]> = {
  I:['....','IIII','....','....'],
  O:['OO','OO'],
  T:['TTT','.T.'],
  S:['.SS','SS.'],
  Z:['ZZ.','.ZZ'],
  J:['J..','JJJ'],
  L:['..L','LLL']
};
export function shape(piece:Piece): number[][] {
  return SHAPES[piece].map(r=>[...r].map(c=>c==='.'?0:1));
}
export function cells(piece:Piece, rotation:Rotation): [number,number][] {
  let m=shape(piece);
  for(let i=0;i<rotation;i++) m=m[0].map((_,x)=>m.map(row=>row[x]).reverse());
  const out:[number,number][]=[];
  m.forEach((row,y)=>row.forEach((v,x)=>{if(v)out.push([x,y])}));
  return out;
}
export function rotateState(r:Rotation, delta:number):Rotation { return ((r+delta+4)%4) as Rotation; }
