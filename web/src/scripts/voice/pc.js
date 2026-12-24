// Talks to pc-helper/helper.mjs on the same computer. A phone cannot reach it: 127.0.0.1 always means "this device".
import { keep } from './keep.js';
const URL = 'http://127.0.0.1:47600/';
async function call(body, code = keep.get('pc')) {
  let r; try { r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cortex-Code': code }, body: JSON.stringify(body), targetAddressSpace: 'loopback', signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error('The PC helper did not answer. It only works on the PC itself: check that it is running there and that the browser was allowed to reach it.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.text || 'The PC helper answered with error ' + r.status + '.'); return d;
}
export const pc = { linked: () => !!keep.get('pc'), test: (code) => call({ do: 'hello' }, code), send: async (what, name) => (await call({ do: what, name: String(name ?? '') })).text };
