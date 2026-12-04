// Crops a picked photo to a square and shrinks it on the device before it goes on the network.
const SIZE = 128;

export async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas not available');
  context.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();

  for (const quality of [0.8, 0.6, 0.4]) {
    const webp = canvas.toDataURL('image/webp', quality);
    // Some browsers (older Safari) ignore WebP and return PNG; fall back to JPEG.
    const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
    if (url.length < 50_000) return url;
  }
  throw new Error('Não foi possível reduzir a foto.');
}
