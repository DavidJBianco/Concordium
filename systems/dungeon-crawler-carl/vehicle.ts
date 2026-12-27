// Current Move is measured in feet. The sheet's integer Speed rating cannot
// represent every vehicle or a halved Move after a collision.
export function vehicleValues(size: number, move: number) {
  if (!Number.isSafeInteger(size) || size < 1 || size > 8 || !Number.isSafeInteger(move) || move < 0 || move > 1000)
    throw Error("Review size and current Move.");
  return {
    stopDifficulty: 10 + Math.floor(move / 5),
    moveBonus: Math.floor(move / 10),
    ramDice: size + Math.floor(move / 10),
    capacity: 10,
    pointsPerSlot: size,
  };
}
