export function garbageHole(seed:number,index:number):number {
  let s=(seed+index*9973)>>>0; s=(s*1664525+1013904223)>>>0; return s%10;
}
export function applyGarbage(board:(string|null)[],lines:number,seed:number): (string|null)[] {
  const width=10,height=40; const hole=garbageHole(seed,lines); const incoming=Array.from({length:lines},(_,i)=>Array.from({length:width},(_,x)=>x===hole?null:'G'));
  return [...board.slice(lines*width),...incoming.flat()];
}
