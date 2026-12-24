import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Produce one independently playable file. No module fetches on file:// origins.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    modulePreload: false,
    assetsInlineLimit: 9999999,
    chunkSizeWarningLimit: 1300,
  },
  plugins: [
    {
      // Opening the source folder directly must land on the same save URL as the launcher.
      // Vite serves and builds the actual game shell instead of the file-mode shortcut.
      name: 'game-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          if (resolve(ctx.filename) !== resolve('index.html')) return html
          return readFileSync(new URL('./src/shell.html', import.meta.url), 'utf8')
        },
      },
    },
    {
      name: 'offline',
      apply: 'build',
      enforce: 'post',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const entry = bundle['index.html']
          if (!entry || entry.type !== 'asset') this.error('Missing index.html')
          const inline = (url) => {
            const key = url.replace(/^\.\//, '')
            const item = bundle[key]
            if (!item) this.error('Missing local resource ' + key)
            const data = item.type === 'asset' ? item.source : item.code
            delete bundle[key]
            return String(data)
          }
          const licenses = readFileSync('THIRD_PARTY_NOTICES.txt', 'utf8')
          entry.source = String(entry.source)
            .replace(
              /<script [^>]*src="([^"]+)"[^>]*><\/script>/g,
              (_, src) =>
                '<script type="module">' + inline(src).replace(/<\/script/gi, '<\\/script') + '</script>'
            )
            .replace(
              /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
              (_, href) => '<style>' + inline(href) + '</style>'
            )
            .replace('</html>', '<!--\n' + licenses + '\n--></html>')
        },
      },
    },
  ],
})
