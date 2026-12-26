import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url)), dmg = `${root}../desktop/release/Wildback.dmg`
export default defineConfig({
  root, base: './',
  server: { port: 5192, strictPort: true, fs: { allow: [`${root}..`] } },
  build: { outDir: `${root}../dist-site`, emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  plugins: [{
    // while the site only runs on this Mac, the download button hands over the dmg that was built here
    name: 'local-dmg',
    configureServer(s) {
      s.middlewares.use('/Wildback.dmg', (_q, r, next) => {
        if (!existsSync(dmg)) return next()
        r.setHeader('Content-Type', 'application/x-apple-diskimage'); r.setHeader('Content-Length', statSync(dmg).size)
        createReadStream(dmg).pipe(r)
      })
    },
  }, {
    // the dmg is too big for the site itself, so the published site points at the GitHub release
    name: 'release-link', apply: 'build',
    transformIndexHtml: (html) => html.replaceAll('./Wildback.dmg', 'https://github.com/Obliviex/wildback/releases/latest/download/Wildback.dmg'),
  }],
})
