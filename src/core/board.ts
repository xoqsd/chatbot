import { Active, Board, Piece } from './types';
import { cells } from './tetromino';

export const WIDTH=10, VISIBLE=20, HIDDEN=20, HEIGHT=40;
export function emptyBoard():Board { return Array(WIDTH*HEIGHT).fill(null); }
export function inBounds(x:number,y:number):boolean { return x>=0&&x<WIDTH&&y>=0&&y<HEIGHT; }
export function collides(board:Board,a:Active):boolean {
  return cells(a.piece,a.rotation).some(([dx,dy])=>{const x=a.x+dx,y=a.y+dy; return !inBounds(x,y)||board[y*WIDTH+x]!==null;});
}
export function merge(board:Board,a:Active):Board {
  const b=[...board]; for(const [dx,dy] of cells(a.piece,a.rotation)){b[(a.y+dy)*WIDTH+a.x+dx]=a.piece;} return b;
}
export function clearLines(board:Board):{board:Board;count:number} {
  const rows:number[]=[]; for(let y=0;y<HEIGHT;y++){if(Array.from({length:WIDTH},(_,x)=>board[y*WIDTH+x]).every(Boolean))rows.push(y);}
  const kept=board.filter((_,i)=>!rows.includes(Math.floor(i/WIDTH)));
  const newRows=Array(rows.length*WIDTH).fill(null);
  return {board:[...newRows,...kept],count:rows.length};
}
export function toppedOut(board:Board):boolean {
  return board.slice(0,HIDDEN).some(v=>v!==null);
}
