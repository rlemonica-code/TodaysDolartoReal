// Gera index.html (arquivo único, React embutido) a partir de src/.
// Uso: node build.mjs   (precisa de esbuild, react e react-dom instalados)
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const nodePaths = [process.env.DEPS || '/opt/npm-tools/node_modules'];
let esbuild;
try { esbuild = require('esbuild'); } catch { esbuild = require(nodePaths[0] + '/esbuild'); }

const out = await esbuild.build({
  entryPoints: ['src/main.jsx'],
  bundle: true, minify: true, write: false, format: 'iife', target: ['safari15'],
  jsx: 'automatic', nodePaths,
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync('src/template.html', 'utf8');
const i = tpl.indexOf('/*APP*/');
fs.writeFileSync('index.html', tpl.slice(0, i) + js + tpl.slice(i + 7));
console.log('index.html', (fs.statSync('index.html').size / 1024).toFixed(0), 'KB');
