// Keys the owner types in. They stay in this browser: for this tab only, or on this device if "Remember" is ticked. Never put a key in the code.
const NAME = 'cortex-voice-', box = (s) => { try { return window[s]; } catch { return null; } };
export const keep = {
  get(k) { for (const s of ['sessionStorage', 'localStorage']) { try { const v = box(s).getItem(NAME + k); if (v) return v; } catch { /* storage blocked */ } } return ''; },
  set(k, v, remember) { this.drop(k); try { box(remember ? 'localStorage' : 'sessionStorage').setItem(NAME + k, v); return true; } catch { return false; } },
  drop(k) { for (const s of ['sessionStorage', 'localStorage']) try { box(s).removeItem(NAME + k); } catch { /* storage blocked */ } },
};
