// The daily agents write their JSON at the repo root. Copy it into public/ so Astro serves it at the same URLs.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const root = new URL('../../', import.meta.url), pub = new URL('../public/', import.meta.url);
const files = ['agents.json', 'status.json', 'toolkit-data.json', 'news-data.json', 'explained-data.json', 'agent-02/runs.json', 'agent-03/runs.json', 'agent-03/advice-history.json', 'agent-04/runs.json'];
for (const f of files) {
  const from = new URL(f, root);
  if (!existsSync(from)) { console.warn('sync: missing', f); continue; }
  mkdirSync(new URL('./', new URL(f, pub)), { recursive: true });
  cpSync(from, new URL(f, pub));
}
console.log('sync: copied', files.length, 'data files');
