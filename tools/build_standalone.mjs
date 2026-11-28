#!/usr/bin/env node
// Bundles SKYBREAKER + Three.js r160 into a single 100% self-contained zero-network HTML file.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outFile = process.argv[2] || path.join(rootDir, 'dist', 'skybreaker_standalone.html');

const threeRaw = fs.readFileSync(path.join(rootDir, 'vendor/three.module.min.js'), 'utf8');
const exportIdx = threeRaw.lastIndexOf('export{');
if (exportIdx === -1) {
  throw new Error('Could not locate export{...} in three.module.min.js');
}
const threeBody = threeRaw.slice(0, exportIdx);
const exportClause = threeRaw
  .slice(exportIdx)
  .replace(/^export\s*\{/, '')
  .replace(/\}\s*;?\s*$/, '');

const mappings = exportClause.split(',').map((pair) => {
  const parts = pair.trim().split(/\s+as\s+/);
  if (parts.length === 2) return `${JSON.stringify(parts[1].trim())}:${parts[0].trim()}`;
  return `${JSON.stringify(parts[0].trim())}:${parts[0].trim()}`;
});

const threeIIFE = `const THREE = (() => {\n${threeBody}\nreturn {${mappings.join(',')}};\n})();\n`;

const moduleOrder = [
  'src/sim/rng.js',
  'src/sim/constants.js',
  'src/sim/tricks.js',
  'src/sim/course.js',
  'src/sim/rivals.js',
  'src/sim/game.js',
  'src/sim/bot.js',
  'src/render/riderMesh.js',
  'src/render/camera.js',
  'src/render/world.js',
  'src/render/fx.js',
  'src/ui/audio.js',
  'src/ui/input.js',
  'src/ui/hud.js',
  'src/main.js',
];

const bundledModules = moduleOrder
  .map((relPath) => {
    let code = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
    // Remove ES import statements (multiline & single-line)
    code = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
    // Strip export keywords from declarations
    code = code.replace(/^\s*export\s+(class|function|const|let|var)\s+/gm, '$1 ');
    return `\n// === ${relPath} ===\n{\n` ? `\n// === ${relPath} ===\n${code}\n` : code;
  })
  .join('\n');

const css = fs.readFileSync(path.join(rootDir, 'style.css'), 'utf8');
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

html = html.replace(
  /<link\s+rel="stylesheet"\s+href="\.\/style\.css"\s*\/?>/,
  () => `<style>\n${css}\n</style>`
);
html = html.replace(
  /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/,
  () => `<script>\n(() => {\n${threeIIFE}\n${bundledModules}\n})();\n</script>`
);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built standalone SKYBREAKER HTML: ${outFile} (${(fs.statSync(outFile).size / 1024).toFixed(1)} KB)`);
