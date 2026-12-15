const fs = require('fs'),
  esbuild = require('esbuild');
const read = (f) => fs.readFileSync(f, 'utf8');
async function build() {
  const installLink = 'https://ulush.samadovozod54.workers.dev/?install=1';
  const qr = await require('qrcode').toDataURL(installLink, {
    width: 360,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: { dark: '#231d44', light: '#ffffff' },
  });
  const icons = Object.fromEntries(
    ['32', '180', '192', '512', 'maskable'].map((n) => {
      const path = '/ulush-' + n + '.png';
      return [path, fs.readFileSync('pwa' + path).toString('base64')];
    }),
  );
  const js = (
    await esbuild.build({
      entryPoints: ['main.jsx'],
      external: ['/bank-pdf.mjs'],
      write: false,
      bundle: true,
      jsx: 'automatic',
      minify: true,
      target: 'es2020',
      legalComments: 'inline',
      define: { INSTALL_QR: JSON.stringify(qr), 'process.env.NODE_ENV': '"production"' },
    })
  ).outputFiles[0].text;
  const styles = await require('postcss')([require('tailwindcss')({ content: ['./*.jsx'] })]).process(
    read('app.css'),
    { from: 'app.css' },
  );
  const font = fs
    .readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')
    .toString('base64');
  const license = ['react', 'react-dom', 'lucide-react', 'tailwindcss', '@fontsource-variable/manrope']
    .map((x) => read('node_modules/' + x + '/LICENSE'))
    .join('\n');
  const html = `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#f4f5ff"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="icon" type="image/png" sizes="32x32" href="/ulush-32.png"><link rel="apple-touch-icon" sizes="180x180" href="/ulush-180.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Ulush"><meta name="apple-mobile-web-app-status-bar-style" content="default"><title>Ulush — Uy xarajatlari</title><style>@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${font});font-weight:200 800;font-display:swap}${styles.css}</style></head><body><div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`;
  fs.mkdirSync('dist/server', { recursive: true });
  fs.cpSync('drizzle', 'dist/drizzle', { recursive: true });
  await esbuild.build({
    entryPoints: ['worker.mjs'],
    format: 'esm',
    platform: 'browser',
    bundle: true,
    target: 'es2022',
    outfile: 'dist/server/index.js',
    define: {
      BANK_PDF: JSON.stringify(read('node_modules/pdfjs-dist/build/pdf.min.mjs')), BANK_WORKER: JSON.stringify(read('node_modules/pdfjs-dist/build/pdf.worker.min.mjs')),
      PWA_ICONS: JSON.stringify(icons),
      PWA_SW: JSON.stringify(read('pwa/sw.js')),
      PWA_MANIFEST: JSON.stringify(read('pwa/manifest.webmanifest')),
      APP_HTML: JSON.stringify(html + '\n<!--\n' + license + '\n-->'),
    },
  });
}
build().catch((e) => {
  console.error(e);
  process.exit(1);
});
