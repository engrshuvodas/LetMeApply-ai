import { build } from 'esbuild'
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
copyFileSync('src/index.html', 'dist/index.html')
await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file', '.png': 'file' },
})
