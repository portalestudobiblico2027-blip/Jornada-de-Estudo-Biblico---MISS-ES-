
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command}) => {
  const buildId =
    command === 'build' ? Date.now().toString(36) : 'dev';

  return {
    base: './',

    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },

    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'version-favicon-html',
        transformIndexHtml(html: string): string {
          if (command !== 'build') {
            return html;
          }
          return html.replace(
            './assets/logo-missoes-hd.png',
            `./assets/logo-missoes-hd.png?v=${buildId}`
          );
        },
      },
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const cnameSrc = path.resolve(__dirname, 'CNAME');
          const cnameDest = path.resolve(distDir, 'CNAME');
          if (fs.existsSync(distDir) && fs.existsSync(cnameSrc)) {
            fs.copyFileSync(cnameSrc, cnameDest);
          }
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(
              path.resolve(distDir, 'version.json'),
              JSON.stringify(
                {
                  buildId,
                  builtAt: new Date().toISOString(),
                },
                null,
                2
              ),
              'utf-8'
            );
          }
        },
      },
    ],

    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },

    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },

    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
