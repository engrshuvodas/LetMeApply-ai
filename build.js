import { build } from 'esbuild'
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
copyFileSync('src/index.html', 'dist/index.html')
copyFileSync('assets/promo.mp4', 'dist/promo.mp4')
await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file', '.png': 'file' },
})
