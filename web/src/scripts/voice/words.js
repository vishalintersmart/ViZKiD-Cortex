// Turns a spoken or typed sentence into one action, without any AI. Order matters: the first rule that fits wins.
const NUM = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4 }, two = (n) => '0' + n;
const agentIn = (t) => { const m = t.match(/\bagents? (?:number )?0?([1-4]|one|two|to|too|three|four|for)\b/); if (m) return two(NUM[m[1]] || +m[1]); };
const ROOM = [[/kitchen|coffee/, 'kitchen'], [/lounge|sofa|living/, 'lounge'], [/meeting|conference/, 'meeting room'], [/machine|server/, 'machine room'], [/work ?space|desks?\b/, 'workspace'], [/\b(my|your|boss).{0,8} (office|room|cabin)/, 'your office'], [/whole|overview|entire|outside/, 'whole office']];
const PAGE = [[/dash ?board|home/, 'dashboard'], [/toolkit|tool kit/, 'toolkit guide'], [/news/, 'news'], [/\bgit|deploy/, 'git guide'], [/gemini/, 'gemini guide'], [/office/, 'office']];
const find = (list, t) => (list.find(([r]) => r.test(t)) || [])[1];
export function understand(raw) {
  const t = ' ' + raw.toLowerCase().replace(/[.,!?'’]/g, '').replace(/\b(please|hey|ok|okay|cortex|can you|could you)\b/g, ' ').replace(/\s+/g, ' ').trim() + ' ', is = (r) => r.test(t), agent = agentIn(t), room = find(ROOM, t), page = find(PAGE, t);
  if (is(/^ (stop|cancel|bye|goodbye|close|stop listening|thats all) $/)) return ['stop'];
  if (is(/^ (help|commands) $|what can (you|i) (do|say)/)) return ['help'];
  if (is(/\block\b.*\b(pc|computer|screen|laptop)\b|^ lock $/)) return ['pc_lock'];
  if (is(/\b(volume up|louder|turn (it|the volume) up|increase.*volume)\b/)) return ['pc_sound', { change: 'louder' }];
  if (is(/\b(volume down|quieter|softer|turn (it|the volume) down|(decrease|reduce|lower).*volume)\b/)) return ['pc_sound', { change: 'quieter' }];
  if (is(/\b(un)?mute\b/)) return ['pc_sound', { change: 'mute' }];
  if (is(/\bnext (song|track)\b/)) return ['pc_sound', { change: 'next' }];
  if (is(/\b(previous|last) (song|track)\b/)) return ['pc_sound', { change: 'previous' }];
  if (is(/^ (play|pause|resume)( (the )?(music|song|video))? $/)) return ['pc_sound', { change: 'play or pause' }];
  if (is(/(refresh|news).*(done|finished|working|worked|running|status)|\bis the (news )?refresh/)) return ['news_refresh_status'];
  if (is(/\b(refresh|update|fetch|collect|get)\b.*\bnews\b|\b(run|start)\b.*\bnews (refresh|update|job)\b/)) return ['refresh_news'];
  if (is(/\b(run|start|scan)\b/) && !is(/\b(when|did|does|has|will|was)\b/)) { if (is(/toolkit|tool kit/) || agent === '02') return ['pc_run_agent', { agent: '02' }]; if (is(/advice|versions?/) || agent === '03') return ['pc_run_agent', { agent: '03' }]; if (is(/summary/) || agent === '04') return ['pc_run_agent', { agent: '04' }]; }
  if (is(/\b(open|start|launch|show)\b.*\b(on|in) (my |the )?(pc|computer|laptop)\b/)) return ['pc_open', { name: t.replace(/.*?\b(open|start|launch|show)\b (the |my )?/, '').replace(/ (on|in) (my |the )?(pc|computer|laptop).*/, '').trim() }];
  let m = t.match(/\b(?:search|find|look)(?: for| up)? (?:the word )?(.+?) $/); if (m && !room) return ['search_page', { text: m[1] }];
  if (agent && is(/\b(talk|speak|chat|visit|go to|meet|see)\b/)) return ['talk_to_agent', { agent }];
  if (is(/\b(late|on time|status|how (is|are)|doing|report|working|what did|when (does|will|do))\b/) && (agent || is(/agents?|everyone|every ?body|team|they|things/))) return ['agent_status', agent ? { agent } : {}];
  if (is(/\b(whats new|what is new|latest|headlines?|new today|read.*news)\b/)) return ['latest_news'];
  if (is(/\bnight|dark\b/)) return ['set_light', { light: 'night' }];
  if (is(/\b(day|day ?light|morning|bright)\b/)) return ['set_light', { light: 'day' }];
  if (is(/\bwalk\b/) && room) return ['go_to_room', { room, walk: 'yes' }];
  if (room && is(/\b(go|show|take|open|see|visit|enter|look)\b|^ \w+( \w+)? $/)) return ['go_to_room', { room }];
  if (page && is(/\b(go|show|take|open|back|visit|see)\b|^ \w+( \w+)? $/)) return ['open_page', { page }];
  if (agent) return ['agent_status', { agent }];
  m = t.match(/^ (?:open|launch) (?:the |my )?(.+?) $/); if (m) return ['pc_open', { name: m[1] }];
  return null;
}
