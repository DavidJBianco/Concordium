// Native HP deltas alone lose both overkill and hits absorbed by temporary HP.
// Use the amount reported by the matching completion hook before HP clamping.
type HP = { value: number; max: number; temp: number };
export function reviewDamage(before: HP, after: HP, amount: number, character: boolean,
  concentrating: boolean, modern: boolean) {
  // At zero HP the threshold is the hit itself, not excess damage on a drop.
  const remaining = before.value === 0 ? amount : Math.max(0, amount - before.temp - before.value);
  const atZero = character && after.value === 0 && amount > 0;
  const zeroHP = !atZero ? undefined
    : remaining >= before.max ? "massiveDamage"
    : before.value === 0 ? "damageAtZero" : "droppedToZero";
  const concentrationDC = concentrating && amount > 0 && after.value > 0
    ? Math.min(modern ? 30 : Infinity, Math.max(10, Math.floor(amount / 2))) : undefined;
  return { zeroHP, concentrationDC, checkConcentrationEnd: concentrating && amount > 0 && after.value === 0 };
}
