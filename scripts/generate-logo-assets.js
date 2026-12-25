/**
 * Renders the logo SVG masters to the PNG assets Expo needs.
 * Run: node scripts/generate-logo-assets.js
 */
const fs = require("fs");
const path = require("path");
const { Resvg } = require("@resvg/resvg-js");

const INK = "#09090a";
const LIME = "#f5f5f7";

const dumbbell = (fill = LIME) => `
  <rect x="10" y="18" width="7" height="28" rx="3" fill="${fill}"/>
  <rect x="19" y="24" width="6" height="16" rx="2.5" fill="${fill}"/>
  <rect x="25" y="30" width="14" height="4" rx="2" fill="${fill}"/>
  <rect x="39" y="24" width="6" height="16" rx="2.5" fill="${fill}"/>
  <rect x="47" y="18" width="7" height="28" rx="3" fill="${fill}"/>`;

// Full-bleed squircle artwork for the general icon.
const iconSvg = `<svg width="1024" height="1024" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" rx="16" fill="${INK}"/>
  ${dumbbell()}
</svg>`;

// Adaptive icon foreground: transparent canvas, badge centered at 52% —
// Android masks to the central ~66% safe zone, so the artwork must sit inside it.
const adaptiveSvg = `<svg width="1024" height="1024" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(24 24) scale(0.8125)">
    <rect width="64" height="64" rx="16" fill="${INK}"/>
    ${dumbbell()}
  </g>
</svg>`;

// Splash artwork: the badge alone on transparency, rendered large.
const splashSvg = `<svg width="512" height="512" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" rx="16" fill="${INK}"/>
  ${dumbbell()}
</svg>`;

function render(svg, width, outFile) {
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: width } });
  fs.writeFileSync(outFile, resvg.render().asPng());
  console.log(`wrote ${outFile} (${width}px)`);
}

const out = (name) => path.join(__dirname, "..", "assets", name);
render(iconSvg, 1024, out("icon.png"));
render(adaptiveSvg, 1024, out("adaptive-icon.png"));
render(splashSvg, 512, out("splash-icon.png"));
render(iconSvg, 64, out("favicon.png"));
