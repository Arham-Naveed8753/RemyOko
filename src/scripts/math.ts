export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const mix = (a: number, b: number, amount: number) => a + (b - a) * amount;
