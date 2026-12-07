// Buddy app icon, splash and Play Store graphics, all from ONE existing render: Blokbek's new look
// (public/characters/blokbek_idle_half.png, 600×600). Run from the repo: `node mobile/scripts/make-assets.mjs`
// (needs `sharp`, which the web app already installs). It only resizes images: light, no Gradle.
//
// Writes (and the outputs are committed, so CI never runs this):
//   android res  mipmap-*/ic_launcher{,_round,_foreground}.png   legacy + adaptive launcher icon
//                drawable-*/splash_icon.png                       Android 12+ system splash icon (Theme.SplashScreen)
//                drawable*/splash.png (every existing size)        pre-Android-12 splash background
//   docs/play-store/graphics/icon-512.png                         Play listing icon (512×512, 32-bit PNG)
//   docs/play-store/graphics/feature-graphic.png                  Play feature graphic (1024×500)
//
// The source is only 600 px, so the biggest splash buckets are slightly upscaled. TODO(team): a 1024+ px Blender
// render of the same pose (public/characters/blender/) would make the splash and the 512 store icon sharper.
import sharp from "sharp";
import { readdirSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const BLUE = "#2563eb";
const GOLD = "#fbbf24";
const root = fileURLToPath(new URL("../../", import.meta.url));
const res = join(root, "mobile/android/app/src/main/res");
const graphics = join(root, "docs/play-store/graphics");
const SRC = join(root, "public/characters/blokbek_idle_half.png");

// head + headphones + hoodie collar: a square crop of the 600×600 half-body render
const CROP = { left: 110, top: 70, width: 390, height: 390 };
const head = (px) =>
  sharp(SRC).extract(CROP).resize(px, px, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" }).png().toBuffer();
// the same crop with the cut hoodie fading out at the bottom, for places where the crop floats (splash)
const headFaded = async (px) =>
  sharp(await head(px))
    .composite([{
      input: svg(px, px, `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.72" stop-color="#fff" stop-opacity="1"/><stop offset="0.95" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="${px}" height="${px}" fill="url(#g)"/>`),
      blend: "dest-in",
    }])
    .png().toBuffer();

const blue = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: BLUE } });
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
// rounded-square / circle masks for the legacy launcher icons
const mask = (px, shape) =>
  svg(px, px, shape === "circle" ? `<circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}"/>` : `<rect width="${px}" height="${px}" rx="${px * 0.18}"/>`);
// "Buddy" wordmark: white "Bud" + gold "dy" (brand.wordmark), system heavy font
const word = (w, h, size) =>
  svg(w, h, `<text x="50%" y="76%" text-anchor="middle" font-family="Segoe UI Black, Arial Black, Arial, sans-serif" font-weight="900" font-size="${size}" fill="#fff">Bud<tspan fill="${GOLD}">dy</tspan></text>`);

async function iconSquare(px, shape) {
  const h = px; // crop edges = icon edges, so the cut hoodie never shows as a hard line
  const img = await blue(px, px)
    .composite([{ input: await head(h), top: px - h, left: Math.round((px - h) / 2) }])
    .png().toBuffer();
  if (shape === "square") return img; // Play store icon: full square, Play applies its own mask
  return sharp(img).composite([{ input: mask(px, shape), blend: "dest-in" }]).png().toBuffer();
}

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

// 1) launcher icons
for (const [d, k] of Object.entries(DENS)) {
  const dir = join(res, `mipmap-${d}`);
  const legacy = Math.round(48 * k);
  await sharp(await iconSquare(legacy, "rounded")).toFile(join(dir, "ic_launcher.png"));
  await sharp(await iconSquare(legacy, "circle")).toFile(join(dir, "ic_launcher_round.png"));
  // adaptive foreground: 108 dp canvas; the face stays inside the 66 dp safe zone, hoodie may be clipped by the mask
  const fg = Math.round(108 * k);
  const h = Math.round(fg * 0.64);
  await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await head(h), top: Math.round((fg - h) / 2 + fg * 0.04), left: Math.round((fg - h) / 2) }])
    .png().toFile(join(dir, "ic_launcher_foreground.png"));
  // the old PNG background layer is replaced by @color/ic_launcher_background (blue)
  rmSync(join(dir, "ic_launcher_background.png"), { force: true });
}
// ldpi devices don't exist any more (minSdk 24); drop the old To2-wordmark icons there
rmSync(join(res, "mipmap-ldpi"), { recursive: true, force: true });

// 2) Android 12+ splash icon: 288 dp canvas, content inside the 192 dp circle
for (const [d, k] of Object.entries(DENS)) {
  const px = Math.round(288 * k);
  const h = Math.round(px * 0.62);
  const dir = join(res, `drawable-${d}`);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  await sharp({ create: { width: px, height: px, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await headFaded(h), top: Math.round((px - h) / 2), left: Math.round((px - h) / 2) }])
    .png().toFile(join(dir, "splash_icon.png"));
}

// 3) pre-Android-12 splash: rewrite every existing drawable*/splash.png at its own size
for (const dir of readdirSync(res).filter((n) => n.startsWith("drawable"))) {
  const f = join(res, dir, "splash.png");
  if (!existsSync(f)) continue;
  const { width: w, height: h } = await sharp(f).metadata();
  const s = Math.min(w, h);
  const face = Math.round(s * 0.5);
  const wordH = Math.round(s * 0.2);
  const top = Math.round((h - face - wordH) / 2);
  const out = await blue(w, h)
    .composite([
      { input: await headFaded(face), top, left: Math.round((w - face) / 2) },
      { input: word(Math.round(s * 0.8), wordH, Math.round(s * 0.15)), top: top + face, left: Math.round((w - s * 0.8) / 2) },
    ])
    .png().toBuffer();
  await sharp(out).toFile(f);
}

// 4) Play Store listing graphics
if (!existsSync(graphics)) mkdirSync(graphics, { recursive: true });
// Play: 512×512 32-bit PNG (alpha channel present, fully opaque)
await sharp(await iconSquare(512, "square")).removeAlpha().ensureAlpha().png().toFile(join(graphics, "icon-512.png"));
const fgW = 1024, fgH = 500;
await blue(fgW, fgH)
  .composite([
    // the whole half-body render (shoulders included), standing on the bottom edge
    { input: await sharp(await sharp(SRC).resize(520, 520).png().toBuffer()).extract({ left: 0, top: 0, width: 520, height: 480 }).png().toBuffer(), top: fgH - 480, left: fgW - 520 },
    { input: word(560, 200, 150), top: 70, left: 20 },
    {
      input: svg(560, 160, `<text x="50%" y="40%" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="40" fill="#fff">Matematika — o'zbek tilida,</text><text x="50%" y="80%" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="40" fill="#fff">ovoz va doska bilan</text>`),
      top: 270, left: 20,
    },
  ])
  // Play: 1024×500 JPEG or 24-bit PNG (no alpha)
  .png().toBuffer()
  .then((b) => sharp(b).removeAlpha().png().toFile(join(graphics, "feature-graphic.png")));

console.log("icons, splash and Play graphics written");
