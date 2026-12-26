// Turning products: 36 frames each, on three sheets of 4 x 3. They are unpacked off the main thread.
export const FRAMES = 36;
export const FRAME_SIZE = 560;
const KEEP = 3; // sets held in memory

interface Reel { sheets: ImageBitmap[]; ready: Promise<void> }

const reels = new Map<string, Reel>();

const close = (sheets: ImageBitmap[]) => sheets.forEach((sheet) => sheet.close());

/** Loads a product's frames, or marks them as recently used. Resolves when there is nothing left to wait for. */
export function loadFrames(id: string): Promise<void> {
  const known = reels.get(id);
  reels.delete(id);
  const reel: Reel = known ?? { sheets: [], ready: Promise.resolve() };
  reels.set(id, reel);
  if (known) return known.ready;

  const sheets = [0, 1, 2].map(async (n) => {
    const response = await fetch(`/img/turn_${id}_${n}.webp`);
    if (!response.ok) throw new Error(`${response.url}: ${response.status}`);
    return createImageBitmap(await response.blob());
  });
  reel.ready = Promise.all(sheets).then(
    (loaded) => {
      if (reels.get(id) === reel) reel.sheets = loaded;
      else close(loaded); // dropped while it was loading
    },
    () => { if (reels.get(id) === reel) reels.delete(id); }, // the still stays; the next stop here tries again
  );

  for (const [oldest, { sheets: old }] of reels) {
    if (reels.size <= KEEP) break;
    reels.delete(oldest);
    close(old);
  }
  return reel.ready;
}

/** Draws one frame. Any whole number works; it wraps round. Returns false if the frames aren't in yet. */
export function drawFrame(ctx: CanvasRenderingContext2D, id: string, number: number): boolean {
  const sheets = reels.get(id)?.sheets;
  if (!sheets?.length) return false;
  const i = ((number % FRAMES) + FRAMES) % FRAMES;
  const cell = i % 12;
  ctx.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
  ctx.drawImage(
    sheets[Math.floor(i / 12)],
    (cell % 4) * FRAME_SIZE, Math.floor(cell / 4) * FRAME_SIZE, FRAME_SIZE, FRAME_SIZE,
    0, 0, FRAME_SIZE, FRAME_SIZE,
  );
  return true;
}
