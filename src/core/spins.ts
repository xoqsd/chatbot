import { Active, Board } from './types';
import { cells } from './tetromino';
export type SpinKind='none'|'mini'|'normal';
export function detectSpin(board:Board,a:Active,lastRotation:boolean):SpinKind {
  if(!lastRotation)return 'none';
  if(a.piece==='T'){
    const cx=a.x+1,cy=a.y+1;
    const corners=[[cx-1,cy-1],[cx+1,cy-1],[cx-1,cy+1],[cx+1,cy+1]];
    const filled=corners.filter(([x,y])=>x<0||x>=10||y>=40||board[y*10+x]!=null).length;
    return filled>=3?'normal':filled>=2?'mini':'none';
  }
  return 'mini';
}
