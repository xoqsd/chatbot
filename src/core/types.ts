export type Piece = 'I'|'O'|'T'|'S'|'Z'|'J'|'L';
export type Rotation = 0|1|2|3;
export type Board = (Piece|null)[];
export interface Active { piece: Piece; rotation: Rotation; x: number; y: number; lastKick: boolean }
export interface GameConfig { gravity: number; lockDelayMs: number; maxLockResets: number; hiddenRows: number }
export interface HandlingConfig { dasFrames: number; arrFrames: number; dcdFrames: number; sdf: number|'inf' }
export interface KeyMap { left:string; right:string; down:string; cw:string; ccw:string; rotate180:string; hard:string; hold:string; pause:string }
