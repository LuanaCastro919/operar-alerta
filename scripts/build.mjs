import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'web', 'dist');
const watch = process.argv.includes('--watch');
fs.mkdirSync(out, { recursive: true });
const opts = {
  entryPoints: { app: path.join(root, 'web/src/main.tsx') },
  bundle: true, outdir: out, format: 'esm', target: 'es2020', jsx: 'automatic',
  minify: !watch, sourcemap: watch, loader: { '.svg': 'dataurl' },
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' }, logLevel: 'info',
};
const copyHtml = () => fs.copyFileSync(path.join(root, 'web/index.html'), path.join(out, 'index.html'));
if (watch) { const ctx = await esbuild.context(opts); copyHtml(); await ctx.watch(); console.log('observando alterações...'); }
else { await esbuild.build(opts); copyHtml(); }
