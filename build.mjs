// npm run build  ->  sunlap.html, one file that needs nothing else
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), nm = process.env.MODULES || path.join(here, 'node_modules'), esbuild = createRequire(nm + '/')('esbuild');
const face = (name, pkg, w, style) => `@font-face{font-family:"${name}";font-weight:${w};font-style:${style};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`${nm}/@fontsource/${pkg}/files/${pkg}-latin-${w}-${style}.woff2`).toString('base64')}) format("woff2")}`;
const code = esbuild.buildSync({ entryPoints: [path.join(here, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false }).outputFiles[0].text;
const rays = Array.from({ length: 8 }, (_, i) => `<rect x="-5" y="-46" width="10" height="15" rx="4" transform="rotate(${i * 45})"/>`).join('');
const html = fs.readFileSync(path.join(here, 'src/page.html'), 'utf8').replace('/*FONTS*/', () => face('Barlow Condensed', 'barlow-condensed', 800, 'italic') + face('Barlow Condensed', 'barlow-condensed', 700, 'italic') + face('Barlow', 'barlow', 600, 'normal')).replace('<!--RAYS-->', () => rays).replace('/*CODE*/', () => code.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(path.join(here, 'sunlap.html'), html); console.log('sunlap.html', (html.length / 1024).toFixed(0) + ' KB');
