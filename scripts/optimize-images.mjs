import { readdir, stat, rename, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = "public";
async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else yield p;
  }
}
for await (const file of walk(root)) {
  const ext = path.extname(file).toLowerCase();
  if (![".jpg", ".jpeg", ".png"].includes(ext)) continue;
  const before = (await stat(file)).size;
  const tmp = file + ".tmp";
  let pipeline = sharp(file).resize({ width: 1920, withoutEnlargement: true });
  if (ext === ".png") pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 90 });
  else pipeline = pipeline.jpeg({ quality: 86, mozjpeg: true, progressive: true });
  await pipeline.toFile(tmp);
  const after = (await stat(tmp)).size;
  if (after < before) {
    await rename(tmp, file);
    console.log(file, Math.round(before/1024) + "KB -> " + Math.round(after/1024) + "KB");
  } else {
    await unlink(tmp);
  }
}
console.log("Done!");
