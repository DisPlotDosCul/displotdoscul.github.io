// Dessine les icônes PNG à partir des SVG (icones/icone.svg et outils/icone-masquable.svg).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  // Usage : node outils/icones.cjs (depuis nutristrat/). Demande Playwright et Chromium.
  const dir = 'icones', src0 = 'outils';
  for (const [src, out, size] of [['icone.svg','icone-192.png',192],['icone.svg','icone-512.png',512],['icone-masquable.svg','icone-masquable-512.png',512]]) {
    const svg = fs.readFileSync((src === 'icone.svg' ? dir : src0) + '/' + src, 'utf8');
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: dir + '/' + out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  await b.close();
})();
