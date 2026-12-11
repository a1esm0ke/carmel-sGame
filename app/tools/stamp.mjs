// Prima di ogni pubblicazione (wrangler.toml, [build]) scrive in sw.js, tra "// <stamp>" e "// </stamp>":
//  - FILES: l'elenco completo dei file dell'app (la pagina, lo stile, tutti i moduli, le icone);
//  - CACHE: una versione che cambia da sola quando cambia un file qualunque (un'impronta del contenuto).
// Così il service worker apre l'app dalla copia salvata (subito, anche con poco segnale) e scarica ogni versione nuova tutta
// intera prima di usarla: mai file vecchi e nuovi mescolati, e nessuno deve più ricordarsi di cambiare la versione a mano.
// Uso, dalla cartella app:  node tools/stamp.mjs          (aggiorna sw.js)
//                           node tools/stamp.mjs --check  (controlla soltanto: esce con errore se sw.js è indietro)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOP = ['index.html', 'manifest.webmanifest'];
const DIRS = ['css', 'js', 'icons'];
const EXT = new Set(['.html', '.js', '.css', '.png', '.svg', '.webmanifest', '.json', '.woff2', '.jpg', '.webp']);

// I file che il telefono deve avere (percorsi come nel sito, con "/"). Le note .md dei moduli restano fuori.
export function appFiles(root = ROOT) {
  const out = [...TOP];
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir)).sort()) {
      const rel = `${dir}/${name}`;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else if (EXT.has(name.slice(name.lastIndexOf('.')))) out.push(rel);
    }
  };
  for (const d of DIRS) walk(d);
  return out;
}

// La versione e l'elenco. La pagina si chiede come "./" (index.html, su Cloudflare, rimanda lì).
export function stamp(root = ROOT) {
  const files = appFiles(root);
  const h = createHash('sha256');
  for (const f of files) { h.update(f); h.update('\0'); h.update(readFileSync(join(root, f))); h.update('\0'); }
  return { cache: `nido-${h.digest('hex').slice(0, 12)}`, files: files.map(f => (f === 'index.html' ? './' : f)) };
}

export function render({ cache, files }) {
  return `// <stamp> scritto da tools/stamp.mjs prima di ogni pubblicazione: non toccare a mano\n`
    + `const CACHE = '${cache}';\nconst FILES = [\n${files.map(f => `  '${f}',`).join('\n')}\n];\n// </stamp>`;
}

const MARK = /\/\/ <stamp>[\s\S]*?\/\/ <\/stamp>/;
export function apply(swText, st) {
  if (!MARK.test(swText)) throw new Error('sw.js: mancano i segni "// <stamp>" e "// </stamp>"');
  return swText.replace(MARK, () => render(st));
}

if ((process.argv[1] || '').replace(/\\/g, '/').endsWith('tools/stamp.mjs')) {
  const swPath = join(ROOT, 'sw.js');
  const st = stamp();
  const before = readFileSync(swPath, 'utf8');
  const after = apply(before, st);
  if (process.argv.includes('--check')) {
    if (after !== before) { console.error('sw.js è indietro: lancia "node tools/stamp.mjs" dalla cartella app.'); process.exit(1); }
    console.log(`sw.js è aggiornato (${st.cache}, ${st.files.length} file).`);
  } else {
    if (after !== before) writeFileSync(swPath, after);
    console.log(`sw.js: versione ${st.cache}, ${st.files.length} file.`);
  }
}
