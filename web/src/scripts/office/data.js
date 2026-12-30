// Reads the same JSON files as the dashboard and turns them into plain facts and sentences. No 3D in here.
const TZ = 'Asia/Kolkata', LATE_H = 30; // same limit as the dashboard (LATE_H in index.js)
const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
export const when = (iso) => { const d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleString('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never'; };
export function ago(iso) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
  if (!iso || isNaN(m)) return 'never';
  if (m < 2) return 'just now';
  if (m < 60) return m + ' minutes ago';
  if (m < 48 * 60) { const h = Math.round(m / 60); return h + (h === 1 ? ' hour ago' : ' hours ago'); }
  return Math.round(m / 1440) + ' days ago';
}
/** Next time one of these IST clock times comes round, as a Date. */
function next(times) {
  const nowIst = Date.now() + 330 * 6e4, day = Math.floor(nowIst / 864e5) * 864e5;
  const all = [0, 1].flatMap((d) => times.map((t) => { const [h, m] = t.split(':').map(Number); return day + d * 864e5 + (h * 60 + m) * 6e4; }));
  return new Date(Math.min(...all.filter((x) => x > nowIst)) - 330 * 6e4);
}
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

const JOBS = {
  a1: { place: 'the cloud', times: ['9:30'], link: ['Open the daily brief', 'index.html#brief-head'], job: 'I read the inbox every morning and email a short brief: what needs action, what moved, and what can wait.' },
  a2: { place: 'your PC', times: ['9:30'], link: ['Open the Toolkit Guide', 'toolkit-guide.html'], job: 'I scan the Claude Code setup on your PC and keep the Toolkit Guide correct. I can only work when that PC is on.' },
  a3: { place: 'the cloud', times: ['8:37', '17:37'], link: ['Open Frontend AI News', 'frontend-news.html'], job: 'I collect frontend and Claude Code news twice a day and sort it for the news page.' },
  a4: { place: 'the cloud', times: ['8:40', '17:40'], link: ['Open the agent cards', 'index.html#workers-head'], job: 'I compare today with last time and write one line about what changed.' },
};

export async function load() {
  const [ag, st, r2, r3, r4, ex] = await Promise.all([get('agents.json'), ...['status.json', 'agent-02/runs.json', 'agent-03/runs.json', 'agent-04/runs.json', 'explained-data.json'].map((u) => get(u).catch(() => null))]);
  const runs = { a1: ((st && st.history) || []).map((h, i) => ({ at: i ? null : st.last_run && st.last_run.finished_at, status: h.status, need: h.needs_action })), a2: r2 || [], a3: r3 || [], a4: r4 || [] };
  const agents = ag.agents.slice(0, 6).map((a, i) => {
    const job = JOBS[a.id], mine = runs[a.id] || [], last = a.id === 'a1' ? st && st.last_run && st.last_run.finished_at : a.parts ? Object.values(a.parts).sort((x, y) => (Date.parse(x) || 0) - (Date.parse(y) || 0))[0] : a.last_active; // two halves: the oldest counts
    const failed = a.status === 'error' || (mine[0] && mine[0].status === 'failed');
    const state = !a.source || !job ? 'free' : failed ? 'failed' : !last || Date.now() - Date.parse(last) > LATE_H * 36e5 ? 'late' : 'ok';
    return { id: a.id, no: String(i + 1).padStart(2, '0'), name: a.name, role: state === 'free' ? 'Free desk' : a.role, state, last, job, runs: mine, summary: a.summary, next: job && next(job.times) };
  });
  const by = Object.fromEntries(agents.map((a) => [a.id, a])), staff = agents.filter((a) => a.state !== 'free');
  const all = staff.flatMap((a) => a.runs.slice(0, 20)), // same window as the dashboard
     good = all.filter((r) => r.status === 'success').length;
  const soon = staff.slice().sort((x, y) => x.next - y.next)[0];

  // what each agent found, in one sentence
  const s = (st && st.last_run && st.last_run.summary) || {}, two = by.a2 && by.a2.runs[0], three = by.a3 && by.a3.runs[0];
  const found = {
    a1: s.needs_action == null ? 'I have no counts yet.' : `The last brief had ${plural(s.needs_action, 'item')} that need action, ${plural(s.key_updates, 'key update')} and ${s.fyi} for information. I only publish the counts here, never the content.`,
    a2: two ? `On the last scan, ${two.added} added, ${two.removed} removed and ${two.changed} changed.` : 'I have not scanned yet.',
    a3: ex ? `${plural(ex.counts.new_today, 'new item')} on the last check. The page now holds ${ex.counts.updates} updates and explains ${ex.counts.tools} tools.` : 'I could not read the news file.',
    a4: (by.a4 && by.a4.summary) || 'Nothing written yet.',
  };
  staff.forEach((a) => { a.found = found[a.id]; });

  const log = [];
  staff.forEach((a) => a.runs.slice(0, 4).forEach((r, i) => {
    if (!r.at) return;
    const ok = r.status === 'success';
    const text = !ok ? 'My run failed. The log has the reason.' : a.id === 'a1' ? 'The email brief is sent.' : a.id === 'a2' ? (r.added || r.removed || r.changed ? `Toolkit Guide rebuilt: ${r.added} added, ${r.removed} removed, ${r.changed} changed.` : 'Toolkit checked, no changes.')
      : a.id === 'a3' ? (r.new_items ? plural(r.new_items, 'new item') + ' on the news page.' : 'News checked, nothing new.') : i === 0 && a.summary ? a.summary.replace(/^\d+ \w+: ./, (x) => x.slice(-1).toUpperCase()) : 'Daily summary written.';
    log.push({ id: a.id, name: a.name, at: r.at, text, ok });
  }));
  log.sort((x, y) => Date.parse(y.at) - Date.parse(x.at));
  return { agents, by, staff, log: log.slice(0, 12), onTime: staff.filter((a) => a.state === 'ok').length, rate: all.length ? Math.round((good / all.length) * 100) : null, soon, newToday: ex && ex.counts.new_today, edges: ag.edges || [] };
}

export const STATE = { ok: 'On time', late: 'Late', failed: 'Failed', free: 'Free desk' };
export const QUESTIONS = [
  ['What is your job?', (a) => a.job.job],
  ['Did you run on time?', (a) => a.state === 'ok' ? `Yes. My last run finished ${ago(a.last)}, on ${when(a.last)}.` : a.state === 'late' ? `No. My last run was ${ago(a.last)}, on ${when(a.last)}.` + (a.id === 'a2' ? ' I need your PC to be on, with the ViZKiD task running.' : '') : `I ran ${ago(a.last)}, but it failed.`],
  ['What did you find?', (a) => a.found],
  ['When do you run next?', (a) => `On ${when(a.next.toISOString())}, on ${a.job.place}.`],
  ['Any problems?', (a) => { const bad = a.runs.filter((r) => r.status !== 'success').length; return (a.state === 'late' ? 'Yes, I am late. ' : a.state === 'failed' ? 'Yes, my last run failed. ' : 'Not right now. ') + (bad ? `${bad} of my last ${a.runs.length} runs failed.` : `All of my last ${a.runs.length} runs worked.`); }],
];
