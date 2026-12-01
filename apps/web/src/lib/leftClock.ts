/**
 * What is left of a minimum, as the focus sheet's progress pill says it
 * (2026-11-30): m:ss with unpadded minutes, rounded UP — so it reads 0:00
 * only once the minimum is met, never for the last half second before.
 * Shared by the listen and the play sheet, which count the same way.
 */
export function leftClock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
