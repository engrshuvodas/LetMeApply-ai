import { build } from 'esbuild'
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
writeFileSync(
  'dist/index.html',
  readFileSync('src/index.html', 'utf8').replace('<!-- landing -->', () => readFileSync('src/landing.html', 'utf8')),
)
cpSync('assets/site', 'dist', { recursive: true })
copyFileSync('assets/promo.mp4', 'dist/promo.mp4')
await build({
  entryPoints: ['src/app.js', 'src/start.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file', '.png': 'file' },
})
