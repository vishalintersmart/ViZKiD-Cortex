(function () {
  var NS = "http://www.w3.org/2000/svg";
  var TZ = "Asia/Kolkata";
  var CW = 1000, CH = 520, NW = 230, NH = 92;
  var HUB_POS = [30, 214];
  var DEF_POS = [[385, 40], [385, 214], [385, 388], [745, 40], [745, 214], [745, 388]];
  function st(a, b, c, d, e) {
    return { active: { label: "Running", rgb: a }, working: { label: "Working", rgb: b },
             idle: { label: "Idle", rgb: c }, error: { label: "Error", rgb: d }, offline: { label: "Offline", rgb: e } };
  }
  var PALS = {
    y2k: {
      colors: ["255,43,214", "0,240,255", "252,238,10", "138,92,255", "57,255,136", "255,120,40"],
      status: st("57,255,136", "0,240,255", "168,152,208", "255,43,94", "90,75,136"),
      kpi: ["0,240,255", "255,43,214", "252,238,10", "57,255,136"],
      hub: "252,238,10",
      brief: { success: ["Success", "57,255,136"], running: ["Running", "0,240,255"],
               failed: ["Failed", "255,43,94"], scheduled: ["Scheduled", "252,238,10"] }
    }
  };
  var COLORS, STATUS, KPI, HUB, BL;
  (function (p) { COLORS = p.colors; STATUS = p.status; KPI = p.kpi; HUB = p.hub; BL = p.brief; })(PALS.y2k);
  var ICONS = {
    net: "M12 12V3M12 12l7.8-4.5M12 12l7.8 4.5M12 12v9M12 12l-7.8 4.5M12 12 4.2 7.5",
    users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
    layers: "M12 3 3 8l9 5 9-5zM3 13l9 5 9-5",
    target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
    clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    hex: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    hub: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3"
  };
  var FALLBACK = {
    system: { name: "Agent Web", updated_at: null },
    hub: { name: "Orchestrator", status: "idle", queue: 0 },
    agents: [1,2,3,4,5,6].map(function (n) {
      return { id: "a" + n, name: "Agent 0" + n, role: "Role to be defined", status: "idle",
               task: null, tags: [], last_active: null, tasks_done: 0, tasks_total: 0 };
    })
  };
  var data = FALLBACK, brief = null, selected = -1, query = "", zoom = 1;

  function el(id) { return document.getElementById(id); }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function h(tag, text, cls) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  }
  function s(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function icon(name) {
    var svg = s("svg", { "class": "ic", viewBox: "0 0 24 24", "aria-hidden": "true" });
    s("path", { d: ICONS[name] }, svg);
    return svg;
  }
  function stat(a) { var k = a && a.status; return STATUS[k] ? k : "idle"; }
  function fmt(iso) {
    if (!iso) return "–";
    var d = new Date(iso);
    if (isNaN(d)) return "–";
    return d.toLocaleString("en-IN", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function tile(i, name) {
    var t = h("div", null, "tile");
    t.style.setProperty("--c", COLORS[i % COLORS.length]);
    t.appendChild(icon(name || "hex"));
    return t;
  }

  /* ---------- sidebar ---------- */
  var NAV = [["Overview", "top"], ["Topology", "network"], ["Toolkit health", "health-head"], ["Workers", "workers-head"], ["Daily brief", "brief-head"], ["Toolkit guide", "toolkit-guide.html"], ["Frontend news", "frontend-news.html"], ["Git & deploy guide", "git-guide.html"]];
  function buildNav() {
    var nav = el("nav"); clear(nav);
    NAV.forEach(function (n, i) {
      var a = h("a"); a.href = /\.html$/.test(n[1]) ? n[1] : "#" + n[1];
      if (i === 0) a.className = "on";
      a.appendChild(h("i", "0" + (i + 1)));
      a.appendChild(document.createTextNode(n[0]));
      a.addEventListener("click", function () {
        nav.querySelectorAll("a").forEach(function (x) { x.className = ""; });
        a.className = "on";
      });
      nav.appendChild(a);
    });
  }

  /* ---------- KPIs ---------- */
  function spark(values, rgb) {
    var svg = s("svg", { "class": "spark", viewBox: "0 0 96 38", "aria-hidden": "true" });
    if (!values || values.length < 2) {
      s("line", { x1: 2, y1: 30, x2: 94, y2: 30, stroke: "rgba(126,141,152,.4)", "stroke-width": 1.5, "stroke-dasharray": "3 5" }, svg);
      return svg;
    }
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1, step = 92 / (values.length - 1);
    var pts = values.map(function (v, i) { return [2 + i * step, 34 - ((v - min) / span) * 28]; });
    var d = "M" + pts.map(function (p) { return p[0] + " " + p[1]; }).join(" L");
    s("path", { d: d + " L94 38 L2 38 Z", fill: "rgba(" + rgb + ",.12)" }, svg);
    s("path", { d: d, fill: "none", stroke: "rgb(" + rgb + ")", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    return svg;
  }
  function kpiCard(rgb, ic, label, value, sub, sp) {
    var c = h("div", null, "card kpi");
    c.style.setProperty("--c", rgb);
    var t = h("div", null, "tile"); t.style.setProperty("--c", rgb); t.appendChild(icon(ic));
    c.appendChild(t);
    var b = h("div", null, "body");
    b.appendChild(h("div", label, "l"));
    b.appendChild(h("div", value, "v" + (String(value).length > 8 ? " lg" : "")));
    b.appendChild(h("div", sub, "s"));
    c.appendChild(b);
    c.appendChild(sp);
    return c;
  }
  function drawKpis() {
    var box = el("kpis"); clear(box);
    var ag = data.agents.slice(0, 6);
    var active = ag.filter(function (a) { var k = stat(a); return k === "active" || k === "working"; }).length;
    var done = ag.reduce(function (t, a) { return t + (Number(a.tasks_done) || 0); }, 0);
    var hist = (brief && brief.history) || [];
    var ok = hist.filter(function (r) { return r.status === "success"; }).length;
    var rate = hist.length ? Math.round(ok / hist.length * 100) + "%" : "–";
    var flags = hist.slice(0, 14).reverse().map(function (r) { return r.status === "success" ? 1 : 0; });
    var next = brief && brief.next_run ? fmt(brief.next_run) : "–";
    box.appendChild(kpiCard(KPI[0], "users", "active_agents", active, "of " + ag.length + " provisioned", spark(null, KPI[0])));
    box.appendChild(kpiCard(KPI[1], "layers", "tasks_completed", done, "across all agents", spark(null, KPI[1])));
    box.appendChild(kpiCard(KPI[2], "target", "brief_success", rate, hist.length ? "last " + hist.length + " runs" : "no runs yet", spark(flags, KPI[2])));
    box.appendChild(kpiCard(KPI[3], "clock", "next_brief", next, "daily at 9:30 AM IST", spark(null, KPI[3])));
  }

  /* ---------- flow canvas ---------- */
  var nodeBox = {};
  function nodeEl(id, pos, rgb, iconName, title, sub, meta, sc, isHub, idx) {
    var n = h("div", null, "fn" + (isHub ? " hub" : "") + (idx === selected && !isHub ? " sel" : ""));
    n.style.left = pos[0] + "px"; n.style.top = pos[1] + "px";
    n.style.setProperty("--c", rgb);
    if (sc) n.style.setProperty("--sc", "rgb(" + sc + ")");
    var hd = h("div", null, "hd");
    var ico = h("div", null, "ico"); ico.appendChild(icon(iconName)); hd.appendChild(ico);
    hd.appendChild(h("div", title, "nm"));
    hd.appendChild(h("span", null, "sd"));
    n.appendChild(hd);
    n.appendChild(h("div", sub, "sb"));
    n.appendChild(h("div", meta, "mt"));
    if (!isHub) n.appendChild(h("span", null, "port l"));
    n.appendChild(h("span", null, "port r"));
    if (!isHub) {
      n.tabIndex = 0; n.setAttribute("role", "button");
      n.addEventListener("click", function () { select(idx); });
      n.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(idx); }
      });
    }
    nodeBox[id] = { x: pos[0], y: pos[1] };
    return n;
  }
  function ago(iso) {
    var m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago";
  }
  function drawFlow() {
    var nodes = el("nodes"), edges = el("edges");
    clear(nodes); clear(edges); nodeBox = {};
    var ag = data.agents.slice(0, 6);
    var hub = data.hub || {};
    var hubPos = Array.isArray(hub.pos) ? hub.pos : HUB_POS;
    nodes.appendChild(nodeEl("hub", hubPos, HUB, "hub", hub.name || "Orchestrator",
      "Dispatches tasks to agents", "queue: " + (hub.queue || 0), null, true, -1));
    ag.forEach(function (a, i) {
      var pos = Array.isArray(a.pos) ? a.pos : DEF_POS[i];
      var k = stat(a);
      var meta = STATUS[k].label.toLowerCase() + ((a.tags && a.tags[0]) ? " · " + a.tags[0] : "");
      var nel = nodeEl(a.id, pos, COLORS[i % COLORS.length], "hex", a.name,
        a.task || a.role || "Role to be defined", meta, STATUS[k].rgb, false, i);
      if (k === "active" || k === "working") nel.className += " act";
      nodes.appendChild(nel);
    });

    var ids = ag.map(function (a) { return a.id; });
    var list = Array.isArray(data.edges) ? data.edges : [
      ["hub", ids[0]], ["hub", ids[1]], ["hub", ids[2]], [ids[0], ids[3]], [ids[1], ids[4]], [ids[2], ids[5]]
    ];
    var byId = {}; ag.forEach(function (a) { byId[a.id] = a; });
    list.forEach(function (e) {
      var a = nodeBox[e[0]], b = nodeBox[e[1]];
      if (!a || !b) return;
      var sx = a.x + NW, sy = a.y + NH / 2, tx = b.x, ty = b.y + NH / 2;
      var dx = Math.max(60, Math.abs(tx - sx) / 2);
      var ks = [byId[e[0]], byId[e[1]]].filter(Boolean).map(stat);
      var src = byId[e[0]], fresh = src && src.last_active && Date.now() - Date.parse(src.last_active) < 30 * 60000;  // source ran in the last 30 min
      if (fresh) ks.push("working");
      var cls = "edge" + (ks.indexOf("active") > -1 ? " on" : ks.indexOf("working") > -1 ? " work" : "");
      var pd = "M" + sx + " " + sy + " C" + (sx + dx) + " " + sy + " " + (tx - dx) + " " + ty + " " + tx + " " + ty;
      s("path", { "class": cls, d: pd }, edges);
      addPackets(edges, pd, ks);
      if (e[2]) {  // a real hand-off: name the file and say when its writer last ran
        var mx = (sx + tx) / 2, my = (sy + ty) / 2;
        var t1 = s("text", { "class": "elb", x: mx, y: my - 9, "text-anchor": "middle" }, edges); t1.textContent = e[2];
        var t2 = s("text", { "class": "elb sub", x: mx, y: my + 15, "text-anchor": "middle" }, edges); t2.textContent = src && src.last_active ? "written " + ago(src.last_active) : "no run yet";
      }
    });

    var act = ag.filter(function (a) { var k = stat(a); return k === "active" || k === "working"; }).length;
    var run = ag.filter(function (a) { return a.task; }).length;
    el("netSub").textContent = "Fig. 1 — " + ag.length + " agents · " + act + " active · " + run +
      " tasks running. Lines are real hand-offs; a label names the file and when it was last written. Agents with no line are not connected yet.";
  }
  function fit() {
    var frame = el("frame");
    var k = Math.min(1.25, Math.max(0.6, frame.clientWidth / CW));
    frame.style.height = Math.round(CH * k) + "px";
    var sc = k * zoom;
    el("canvas").style.transform = "scale(" + sc + ")";
    var sz = el("sizer");
    sz.style.width = Math.round(CW * sc) + "px";
    sz.style.height = Math.round(CH * sc) + "px";
    el("zpct").textContent = Math.round(zoom * 100) + "%";
  }

  /* ---------- workers ---------- */
  function matches(a) {
    if (!query) return true;
    var hay = [a.name, a.role, a.task].concat(a.tags || []).join(" ").toLowerCase();
    return hay.indexOf(query) > -1;
  }
var qi=-1,ql=[];
function qGo(d){if(!ql.length)return;if(ql[qi])ql[qi].classList.remove("qcur");qi=(qi+d+ql.length)%ql.length;var e=ql[qi];e.classList.add("qcur");e.scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")});qShow()}
function qShow(){document.getElementById("qn").firstChild.textContent=ql.length?(qi+1)+"/"+ql.length:"no matches"}
function qPin(on){var q=document.getElementById("q"),l=q.closest("label"),ph=document.getElementById("qph");
  if(on&&!l.classList.contains("pin")){ph.style.cssText="display:block;flex:none;width:"+l.offsetWidth+"px;height:"+l.offsetHeight+"px";l.classList.add("pin")}
  if(!on){l.classList.remove("pin");ph.style.cssText="display:none"}}
(function(){var q=document.getElementById("q"),l=q.closest("label"),s=document.createElement("span"),ph=document.createElement("span");
  ph.id="qph";ph.style.display="none";l.before(ph);
  s.id="qn";s.style.cssText="display:none;align-items:center;gap:4px;font:12px var(--mono);color:#7cf6ff;white-space:nowrap;margin-left:8px";
  s.innerHTML='<span aria-live="polite"></span><button type="button" class="qb" aria-label="Previous match">&#9650;</button><button type="button" class="qb" aria-label="Next match">&#9660;</button>';
  var b=s.querySelectorAll("button");b[0].onclick=function(){qGo(-1)};b[1].onclick=function(){qGo(1)};l.appendChild(s);
  q.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();qGo(e.shiftKey?-1:1)}else if(e.key==="Escape"){q.value="";q.dispatchEvent(new Event("input",{bubbles:true}));q.blur()}});
  q.addEventListener("blur",function(){if(!q.value)qPin(false)});
  document.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==="f"||e.key==="F")){e.preventDefault();qPin(true);q.focus();q.select()}})})();
function qFeedback(n,list,on){var q=document.getElementById("q"),s=document.getElementById("qn");
  if(ql[qi])ql[qi].classList.remove("qcur");
  ql=on?Array.prototype.slice.call(list):[];qi=-1;
  qPin(on||document.activeElement===q);
  s.style.display=on?"flex":"none";
  if(on&&ql.length){qi=0;ql[0].classList.add("qcur");var r=ql[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight)ql[0].scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")})}
  if(on)qShow()}
  function drawWorkers() {
    var box = el("workers"); clear(box);
    var shown = 0;
    data.agents.slice(0, 6).forEach(function (a, i) {
      if (!matches(a)) return;
      shown++;
      var k = stat(a), c = h("article", null, "card wk" + (i === selected ? " sel" : ""));
      c.style.setProperty("--c", COLORS[i % COLORS.length]);
      var top = h("div", null, "wk-top");
      top.appendChild(tile(i, "hex"));
      var tx = h("div"); tx.style.minWidth = 0;
      var nm = h("div", null, "nm");
      nm.appendChild(h("span", a.name));
      var bd = h("span", STATUS[k].label, "badge"); bd.style.setProperty("--c3", STATUS[k].rgb);
      nm.appendChild(bd);
      tx.appendChild(nm);
      tx.appendChild(h("div", a.task || a.role || "Role to be defined", "ds"));
      top.appendChild(tx);
      c.appendChild(top);

      var total = Number(a.tasks_total) || 0, done = Number(a.tasks_done) || 0;
      var pct = total > 0 ? Math.min(100, Math.round(done / total * 100)) : 0;
      var pr = h("div", null, "prog");
      pr.appendChild(h("span", total > 0 ? done + "/" + total + " tasks" : "no tasks assigned"));
      pr.appendChild(h("span", total > 0 ? pct + "%" : "–"));
      c.appendChild(pr);
      var segs = h("div", null, "segs"), filled = Math.round(pct / 5);
      for (var j = 0; j < 20; j++) segs.appendChild(h("i", null, j < filled ? "f" : ""));
      c.appendChild(segs);
      var rr = RUNS[a.id];
      if (rr && rr.length) {
        var st = h("div", null, "runs"), bad = rr.filter(function (x) { return x !== "success"; }).length;
        st.title = "Last " + rr.length + " runs: " + (rr.length - bad) + " ok, " + bad + " failed";
        rr.forEach(function (x) { st.appendChild(h("i", null, x === "success" ? "" : "bad")); });
        st.appendChild(h("span", bad ? bad + " failed of " + rr.length : "all " + rr.length + " ok"));
        c.appendChild(st);
      }

      var tg = h("div", null, "tags");
      var tags = (a.tags && a.tags.length) ? a.tags : ["role_pending"];
      tags.slice(0, 4).forEach(function (t) { tg.appendChild(h("span", "#" + t, "tg")); });
      c.appendChild(tg);
      if (a.summary) c.appendChild(h("div", a.summary, "wk-sum"));
      c.appendChild(h("div", "last_active: " + fmt(a.last_active), "wk-foot"));
      c.addEventListener("click", function () { select(i); });
      box.appendChild(c);
    });
    if (!shown) box.appendChild(h("div", "// no agents match your search", "none"));
    qFeedback(shown, box.querySelectorAll(".wk"), !!query);
  }

  function select(i) { selected = (selected === i) ? -1 : i; drawFlow(); drawWorkers(); }
  function applyBrief() {
    if (!brief) return;
    data.agents.forEach(function (a) {
      if (a.source !== "brief") return;
      var lr = brief.last_run, hist = brief.history || [];
      a.status = brief.state === "running" ? "working" : brief.state === "failed" ? "error" : "idle";
      a.task = brief.state === "running" ? "Building today's brief" : null;
      a.last_active = lr ? (lr.finished_at || lr.started_at) : null;
      a.tasks_done = hist.filter(function (r) { return r.status === "success"; }).length;
      a.tasks_total = hist.length;
    });
  }
  function renderAgents() { applyBrief(); drawKpis(); drawFlow(); drawWorkers(); drawTicker(); fit(); }

  /* ---------- daily brief ---------- */
  var MARK = { done: "[ok]", running: "[..]", failed: "[!!]", pending: "[  ]", skipped: "[--]" };

  function statGrid(pairs) {
    var g = h("div", null, "st-grid");
    pairs.forEach(function (p) {
      var d = h("div", null, "st-stat");
      d.appendChild(h("div", p[0] == null ? "–" : p[0], "v"));
      d.appendChild(h("div", p[1], "l"));
      g.appendChild(d);
    });
    return g;
  }
  function renderBrief(b) {
    brief = b;
    if (b.schedule) el("stSchedule").textContent = "Table 1 — " + b.schedule;
    var st = BL[b.state] ? b.state : "scheduled";
    el("stState").style.setProperty("--c3", BL[st][1]);
    el("stStateText").textContent = BL[st][0];
    var lr = b.last_run;
    el("stLast").textContent = lr ? fmt(lr.finished_at || lr.started_at) : "–";
    el("stNext").textContent = fmt(b.next_run);
    el("stUpdated").textContent = fmt(b.updated_at);

    var latest = el("stLatest"); clear(latest);
    if (lr) {
      latest.className = "";
      latest.appendChild(statGrid([[lr.threads_reviewed, "threads_reviewed"], [lr.unread, "unread"], [lr.delivered_to || "–", "delivered_to"]]));
      if (lr.steps && lr.steps.length) {
        var ol = h("ol", null, "st-steps");
        lr.steps.forEach(function (step) {
          var li = h("li");
          li.appendChild(h("span", MARK[step.status] || "[  ]", "st-mark"));
          li.appendChild(h("span", step.label));
          ol.appendChild(li);
        });
        latest.appendChild(ol);
      }
    } else {
      latest.className = "st-empty"; latest.textContent = "// waiting for the first run";
    }

    var sum = el("stSummary"); clear(sum);
    var sm = lr && lr.summary;
    if (sm) {
      sum.className = "";
      sum.appendChild(statGrid([[sm.needs_action, "needs_action"], [sm.key_updates, "key_updates"], [sm.fyi, "fyi_automated"]]));
    } else {
      sum.className = "st-empty"; sum.textContent = "// no brief yet";
    }

    var hist = el("stHistory"); clear(hist);
    if (b.history && b.history.length) {
      hist.className = "";
      var t = h("table", null, "st-table"), hr = h("tr");
      ["Date", "Status", "Threads", "Action"].forEach(function (x) { hr.appendChild(h("th", x)); });
      t.appendChild(hr);
      b.history.slice(0, 14).forEach(function (r) {
        var tr = h("tr");
        tr.appendChild(h("td", r.date));
        tr.appendChild(h("td", BL[r.status] ? BL[r.status][0] : r.status));
        tr.appendChild(h("td", r.threads_reviewed == null ? "–" : r.threads_reviewed));
        tr.appendChild(h("td", r.needs_action == null ? "–" : r.needs_action));
        t.appendChild(tr);
      });
      hist.appendChild(t);
    } else {
      hist.className = "st-empty"; hist.textContent = "// no runs yet";
    }
    renderAgents();
  }

  /* ---------- live bits ---------- */
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var nextRefresh = Date.now() + 30000;
  function addPackets(parent, d, ks) {
    if (REDUCED) return;
    var on = ks.indexOf("active") > -1, work = !on && ks.indexOf("working") > -1;
    var dur = on ? 1.8 : work ? 2.4 : 4.2;
    var cls = "pk" + (on ? " on" : work ? " work" : "");
    [0, 1].forEach(function (k) {
      var c = s("circle", { "class": cls, r: (on || work) ? 3.6 : 2.8 }, parent);
      s("animateMotion", { dur: dur + "s", repeatCount: "indefinite", path: d, begin: (-k * dur / 2) + "s" }, c);
    });
  }
  function tick() {
    var t = new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour12: false });
    var c = el("clock"); clear(c);
    c.appendChild(document.createTextNode("IST "));
    c.appendChild(h("b", t));
    var left = Math.max(0, Math.round((nextRefresh - Date.now()) / 1000));
    el("liveTxt").textContent = "live · refresh in " + left + "s";
  }
  function drawTicker() {
    var ag = data.agents.slice(0, 6);
    var act = ag.filter(function (a) { var k = stat(a); return k === "active" || k === "working"; }).length;
    var run = ag.filter(function (a) { return a.task; }).length;
    var lr = brief && brief.last_run;
    var items = [["system", "online"], ["agents", ag.length], ["active", act], ["tasks running", run],
                 ["queue", (data.hub && data.hub.queue) || 0],
                 ["last brief", lr ? fmt(lr.finished_at || lr.started_at) : "–"],
                 ["next brief", brief && brief.next_run ? fmt(brief.next_run) : "–"]];
    var sm = ag.filter(function (a) { return a.summary; })[0];
    if (sm) items.push(["latest change", sm.summary.replace(/^\d+ \w+: /, "")]);
    var tr = el("tkTrack"); clear(tr);
    for (var r = 0; r < 6; r++) items.forEach(function (it) {
      var sp = h("span");
      sp.appendChild(document.createTextNode(it[0] + ": "));
      sp.appendChild(h("b", it[1]));
      tr.appendChild(sp);
    });
  }

  /* ---------- loading ---------- */
  function getJson(url) {
    return fetch(url + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  /* ---------- toolkit health: 100 minus weighted deductions, all computed in the browser from the generated JSON ---------- */
  var HTK = null, HNW = null;
  var HL_RULES = ["Claude Code behind the newest release: 5", "Guide claim no longer on the official page: 8 each (page unreachable: 2)",
    "Judgment call over 30 days old: 5 each", "Skill with no curated purpose: 2 each (max 16)", "winget ID not found: 4 each",
    "Required tool not installed: 8 each (optional tools are not counted)", "Open advice: 3 each (max 15); 'check' items: 1 each (max 5)",
    "Toolkit data older than 36 h: 10", "Last Agent 02 or Agent 03 run failed: 5 each"];
  function scoreHealth(tk, nw) {
    var it = [], add = function (pen, label, why, href) { if (pen > 0) it.push({ pen: pen, label: label, why: why || "", href: href || "" }); };
    var fr = tk.freshness || {};
    if (fr.claude_latest && fr.claude_local && fr.claude_latest !== fr.claude_local) add(5, "Claude Code is behind", fr.claude_local + " → " + fr.claude_latest + ". Run claude update.", "frontend-news.html#advice");
    (fr.checks || []).forEach(function (c) {
      if (c.status === "changed") add(8, "Guide claim changed upstream", c.label, "toolkit-guide.html#more");
      else if (c.status !== "ok") add(2, "Could not verify a guide claim", c.label, "toolkit-guide.html#more");
    });
    (fr.reviewed || []).forEach(function (r) { if (r.stale) add(5, "Judgment call needs a re-check", r.item, "toolkit-guide.html#more"); });
    var un = (tk.uncurated || []).length; add(Math.min(16, un * 2), un + " skill" + (un > 1 ? "s" : "") + " with no curated purpose", "Add a one-line purpose in agent-02/curated.json.", "toolkit-guide.html#skills");
    Object.keys(fr.winget || {}).forEach(function (k) { if (fr.winget[k] === false) add(4, "winget ID not found", k, "toolkit-guide.html#deps"); });
    (tk.dependencies || []).forEach(function (d) { if (d.installed === false && d.group === "Required") add(8, "Required tool not installed", d.name, "toolkit-guide.html#deps"); });  // optional tools are your choice, so they cost nothing
    var adv = (nw && nw.advice) || [], act = adv.filter(function (a) { return a.kind !== "review"; }), rv = adv.length - act.length;
    add(Math.min(15, act.length * 3), act.length + " open piece" + (act.length > 1 ? "s" : "") + " of advice", act.slice(0, 2).map(function (a) { return a.title; }).join("; "), "frontend-news.html#advice");
    add(Math.min(5, rv), rv + " item" + (rv > 1 ? "s" : "") + " to check", "", "frontend-news.html#advice");
    if (tk.generated_at && Date.now() - Date.parse(tk.generated_at) > 36 * 3600e3) add(10, "Toolkit data is stale", "Agent 02 has not refreshed it for over 36 hours.", "");
    ["a2", "a3"].forEach(function (id) { var r = RUNS[id]; if (r && r.length && r[r.length - 1] !== "success") add(5, "Last " + (id === "a2" ? "Agent 02" : "Agent 03") + " run failed", "", ""); });
    var total = it.reduce(function (t, x) { return t + x.pen; }, 0);
    it.sort(function (a, b) { return b.pen - a.pen; });
    return { score: Math.max(0, 100 - total), items: it };
  }
  function drawHealth() {
    var box = el("health"); if (!HTK) return; clear(box);
    el("hlSub").textContent = "Fig. 2 — one score for how up to date and complete the toolkit is. Based on the toolkit scan from " + (HTK.generated_at ? ago(HTK.generated_at) : "an unknown time") + "; after you apply a fix, run agent-02/run-daily.ps1 to refresh it.";
    var r = scoreHealth(HTK, HNW), g = r.score >= 85 ? ["Healthy", "57,255,136"] : r.score >= 65 ? ["Needs attention", "252,238,10"] : ["At risk", "255,43,94"];
    var left = h("div"), n = h("div", null, "hl-n"); n.style.color = "rgb(" + g[1] + ")"; n.style.textShadow = "0 0 18px rgba(" + g[1] + ",.6)";
    n.appendChild(document.createTextNode(String(r.score))); n.appendChild(h("small", "/100")); left.appendChild(n);
    var gl = h("div", g[0], "hl-g"); gl.style.color = "rgb(" + g[1] + ")"; left.appendChild(gl);
    var segs = h("div", null, "segs"); segs.style.setProperty("--c", g[1]);
    for (var j = 0; j < 20; j++) segs.appendChild(h("i", null, j < Math.round(r.score / 5) ? "f" : ""));
    left.appendChild(segs); box.appendChild(left);
    var right = h("div"), ul = h("ul");
    if (!r.items.length) ul.appendChild(h("li", "Nothing to deduct. Every check passes."));
    r.items.forEach(function (x) {
      var li = h("li"); li.appendChild(h("b", "−" + x.pen));
      var tx = h("span"); var a = h(x.href ? "a" : "span", x.label); if (x.href) a.href = x.href; tx.appendChild(a);
      if (x.why) tx.appendChild(h("span", " · " + x.why, "why")); li.appendChild(tx); ul.appendChild(li);
    });
    right.appendChild(ul);
    var dt = h("details"); dt.appendChild(h("summary", "How the score works"));
    HL_RULES.forEach(function (t) { dt.appendChild(h("div", "• " + t)); }); right.appendChild(dt);
    box.appendChild(right);
  }
  function loadHealth() {
    Promise.all([getJson("toolkit-data.json").catch(function () { return null; }), getJson("news-data.json").catch(function () { return null; })])
      .then(function (a) { if (a[0]) { HTK = a[0]; HNW = a[1]; drawHealth(); } });
  }
  var RUNS = {};
  function loadRuns() {  // newest-first logs -> oldest-first strips of the last 20 runs
    var put = function (id, list) { RUNS[id] = list.slice(0, 20).reverse().map(function (r) { return r.status; }); };
    getJson("agent-02/runs.json").then(function (l) { put("a2", l); }).catch(function () {})
      .then(function () { return getJson("agent-03/runs.json").then(function (l) { put("a3", l); }).catch(function () {}); })
      .then(function () { return getJson("status.json").then(function (b) { if (b && b.history) put("a1", b.history); }).catch(function () {}); })
      .then(function () { if (data) drawWorkers(); drawHealth(); });
  }
  function loadAgents() {
    getJson("agents.json").then(function (d) {
      if (d && Array.isArray(d.agents) && d.agents.length) { data = d; renderAgents(); }
    }).catch(function () {});
  }
  function loadBrief() {
    getJson("status.json").then(renderBrief)
      .catch(function () { el("stStateText").textContent = "Status unavailable"; });
  }

  buildNav();
  el("q").addEventListener("input", function (e) { query = e.target.value.trim().toLowerCase(); drawWorkers(); });
  el("zin").addEventListener("click", function () { zoom = Math.min(1.6, Math.round((zoom + 0.1) * 10) / 10); fit(); });
  el("zout").addEventListener("click", function () { zoom = Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10); fit(); });
  window.addEventListener("resize", fit);
  tick();
  setInterval(tick, 1000);
  renderAgents();
  loadAgents();
  loadBrief();
  loadRuns();
  loadHealth();
  setInterval(function () { nextRefresh = Date.now() + 30000; loadAgents(); loadBrief(); loadRuns(); loadHealth(); }, 30000);
})();
