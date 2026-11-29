import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { DEFAULT_THEME, THEMES, THEME_STORAGE_KEY, getTheme } from './src/theme/themes'

/*
  The boot script in `index.html` runs before any module and cannot import
  `THEMES`, so `src/theme/themes.ts` is the single manifest and this plugin
  serialises it into the page shell for both `serve` and `build`. The script
  stays inline and synchronous, in `<head>`, before the first paint.
*/
const THEME_MANIFEST_MARKER = '__THEME_MANIFEST__'

function themeManifestPlugin(): Plugin {
  const fallback = getTheme(DEFAULT_THEME)
  const manifest = JSON.stringify({
    storageKey: THEME_STORAGE_KEY,
    fallback: [fallback.paper, fallback.desk],
    themes: THEMES.map((theme) => [theme.key, theme.paper, theme.desk]),
  }).replace(/</g, '\\u003c')

  return {
    name: 'liferpg-theme-manifest',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes(THEME_MANIFEST_MARKER)) {
          throw new Error(`index.html is missing the ${THEME_MANIFEST_MARKER} marker`)
        }

        return html.replace(THEME_MANIFEST_MARKER, () => manifest)
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), themeManifestPlugin()],
  /*
    5173 is held by another local app and Vite's silent fallback would make
    the dev URL drift to whichever port is free. A fixed port keeps the URL
    in README/AGENTS true; `strictPort` fails loudly instead of moving the
    gallery to 5175.
  */
  server: {
    port: 5174,
    strictPort: true,
    /*
      Editors and scripts that rewrite a file in place truncate it first. Vite
      used to answer the invalidate while the file was still empty, cache the
      empty module by its new mtime and then serve it to every reload: the
      screen went blank with "does not provide an export named …" and only a
      server restart cleared it, which is the "hot reload is dead, I have to
      restart" report. `awaitWriteFinish` holds the event until the size is
      stable, so the read sees the whole file.
    */
    watch: {
      awaitWriteFinish: { stabilityThreshold: 80, pollInterval: 20 },
    },
  },
})
