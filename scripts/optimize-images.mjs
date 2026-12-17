import { readdir, stat, rename, unlink, readFile, writeFile } from "node:fs/promises";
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
  if (before < 700 * 1024) continue;
  const tmp = file + ".tmp";
  let pipeline = sharp(file).resize({ width: 1920, withoutEnlargement: true });
  if (ext === ".png") pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 90 });
  else pipeline = pipeline.jpeg({ quality: 86, mozjpeg: true, progressive: true });
  await pipeline.toFile(tmp);
  const after = (await stat(tmp)).size;
  if (after < before) { await rename(tmp, file); console.log(file, Math.round(before/1024) + "KB -> " + Math.round(after/1024) + "KB"); }
  else await unlink(tmp);
}
for await (const file of walk(root)) {
  if (path.extname(file).toLowerCase() !== ".svg") continue;
  const before = (await stat(file)).size;
  if (before < 100 * 1024) continue;
  let svg = await readFile(file, "utf8");
  const matches = [...svg.matchAll(/data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)/g)];
  for (const m of matches) {
    const buf = Buffer.from(m[2], "base64");
    const out = await sharp(buf).resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer();
    svg = svg.replace(m[0], "data:image/png;base64," + out.toString("base64"));
  }
  if (matches.length) {
    await writeFile(file, svg);
    const after = (await stat(file)).size;
    console.log(file, Math.round(before/1024) + "KB -> " + Math.round(after/1024) + "KB");
  }
}
console.log("Done!");
