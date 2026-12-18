var esc=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")};
var fmt=function(s){return esc(s).replace(/`([^`]+)`/g,"<code>$1</code>")};
var pill=function(t){var c=t==="Enabled"||t==="Active"?"on":t==="Disabled"?"off":"dup";return '<span class="pill '+c+'">'+esc(t)+'</span>'};
var rows=function(id,list,fn){document.getElementById(id).innerHTML=list.map(fn).join("")};
var cell=function(v){return "<td>"+v+"</td>"};


var BLURB={"Design and UI":"Make interfaces look designed: layout, type, color, components.","Animation and motion":"Add motion that feels right, and fix janky or pointless animation.","Frontend and React":"React and Next.js code quality, performance and deployment.","Writing and content":"Docs, copy and tone of voice.","Thinking and strategy":"Ways of reasoning about a problem before building.","Video":"Make videos from code with Remotion.","Testing and quality":"Find bugs, review work, test before shipping.","Planning and process":"Specs, task breakdown, git and release habits.","Security and compliance":"Security review and regulatory checks.","Skills tooling":"Helpers for finding and managing skills."};
function render(d){
  var when=new Date(d.generated_at);
  var ist=isNaN(when)?d.generated_at:when.toLocaleString("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})+" IST";
  var all=[];
  d.skills.forEach(function(g){g.skills.forEach(function(x){all.push({n:x.name,st:x.state,p:x.purpose,c:x.category||"Other",src:g.source})})});
  var active=all.filter(function(x){return x.st==="Active"}), off=all.filter(function(x){return x.st==="Disabled"});
  var dp=d.plugins.filter(function(p){return p.state==="Disabled"}), np=d.plugins.filter(function(p){return p.state==="Not installed"});
  var kpi=function(label,val,sub,rgb,sm){return '<div class="card kpi" style="--c:'+rgb+'"><div class="l">'+label+'</div><div class="v'+(sm?" sm":"")+'">'+val+'</div><div class="s">'+sub+'</div></div>'};
  document.getElementById("kpis").innerHTML=
    kpi("Skills ready",active.length,"across "+d.skills.length+" sources","252,238,10")+
    kpi("Plugins on",d.plugins.filter(function(p){return p.state==="Enabled"}).length,d.counts.cloud+" more from claude.ai","0,240,255")+
    kpi("Needs turning on",off.length+dp.length+np.length,"see section 09","255,43,214")+
    kpi("Updated",esc(ist),"refreshes daily, 9:30 AM IST","57,255,136",true);
  document.getElementById("foot").innerHTML="<b>agent-02</b> toolkit guide<br>"+d.counts.plugins+" plugins · "+d.counts.skills+" skills";

  var srcName=function(x){return x==="No recorded source"?"copied by hand":x};
  var cats={};all.forEach(function(x){(cats[x.c]=cats[x.c]||[]).push(x)});
  var order=Object.keys(cats).sort(function(a,b){return a==="Other"?1:b==="Other"?-1:cats[b].length-cats[a].length||a.localeCompare(b)});
  document.getElementById("skillcats").innerHTML=order.map(function(c){
    var list=cats[c].slice().sort(function(a,b){return (a.st==="Disabled")-(b.st==="Disabled")||a.n.localeCompare(b.n)});
    return '<details class="cat" open><summary>'+esc(c)+'<small>'+list.length+' skills</small></summary>'+(BLURB[c]?'<p class="blurb">'+esc(BLURB[c])+'</p>':"")+
      '<div class="card tw"><table data-filter><thead><tr><th>Skill</th><th>What it does</th><th>From</th></tr></thead><tbody>'+
      list.map(function(x){return "<tr><td>"+esc(x.n)+(x.st==="Disabled"?" "+pill("Disabled"):"")+"</td>"+cell(fmt(x.p))+cell("<code>"+esc(srcName(x.src))+"</code>")+"</tr>"}).join("")+'</tbody></table></div><p class="empty">no rows match</p></details>'}).join("");



  var F=d.freshness||{}, fchk=F.checks||[], fok=fchk.filter(function(c){return c.status==="ok"}).length;
  var fdate=F.checked_at?new Date(F.checked_at).toLocaleString("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})+" IST":"";
  var fline=fchk.length?'Checked against the official docs on '+esc(fdate)+': <b>'+fok+' of '+fchk.length+'</b> checks pass'+(fok<fchk.length?'. <b>Some pages have changed, so treat these steps with care until they are reviewed.</b>':'.'):"";
  ["fresh-setup","fresh-connect","fresh-ide"].forEach(function(id){var el=document.getElementById(id);if(el)el.innerHTML=fline});
  var rv=(F.reviewed||[]).map(function(r){return "<tr><td>"+esc(r.item)+"</td>"+cell(esc(r.date)+(r.stale?' <span class="pill dup">Review due</span>':""))+'<td style="white-space:normal">'+r.sources.map(function(x){return '<a href="'+esc(x[1])+'" target="_blank" rel="noopener">'+esc(x[0])+"</a>"}).join("<br>")+"</td></tr>"}).join("");
  var ck=fchk.map(function(c){var t=c.status==="ok"?'<span class="pill on">Matches</span>':c.status==="changed"?'<span class="pill dup">Page changed</span>':'<span class="pill off">Unreachable</span>';return "<tr><td>"+esc(c.label)+"</td>"+cell(t)+'<td style="white-space:normal"><a href="'+esc(c.url.replace(/\.md$/,""))+'" target="_blank" rel="noopener">'+esc(c.url.replace(/^https:\/\//,"").replace(/\.md$/,""))+"</a></td></tr>"}).join("");
  var ver=F.claude_latest?'<p>Newest Claude Code release: <code>'+esc(F.claude_latest)+'</code>'+(F.claude_local?'. Installed on the author\'s PC: <code>'+esc(F.claude_local)+"</code>"+(F.claude_local!==F.claude_latest?" (behind)":" (current)"):"")+".</p>":"";
  document.getElementById("verif").innerHTML=ver+'<h3>Judgment calls</h3><div class="card tw"><table><thead><tr><th>Advice</th><th>Last reviewed</th><th>Sources</th></tr></thead><tbody>'+rv+'</tbody></table></div><h3>Automatic checks</h3><div class="card tw"><table><thead><tr><th>Claim</th><th>Result</th><th>Page</th></tr></thead><tbody>'+ck+"</tbody></table></div>";
  var dg={"Required":"Required","Recommended":"Recommended","Optional":"Optional"};
  var deps=d.dependencies||[];
  var st=function(x){return x.installed?'<span class="pill on">Installed'+(x.version?" "+esc(x.version):"")+'</span>':'<span class="pill dup">Missing</span>'};
  document.getElementById("depgroups").innerHTML=["Required","Recommended","Optional"].map(function(g){
    var list=deps.filter(function(x){return x.group===g}); if(!list.length) return "";
    return '<h3>'+g+'</h3><div class="card tw"><table data-filter><thead><tr><th>Tool</th><th>What it is for</th><th>Used by</th><th>Install</th><th>On the author PC</th></tr></thead><tbody>'+
      list.map(function(x){return "<tr><td>"+esc(x.name)+'</td><td style="white-space:normal">'+fmt(x.purpose)+(x.extra?" "+fmt(x.extra):"")+'</td><td style="white-space:normal">'+esc(x.needed_by)+"</td>"+cell("<code>winget install "+esc(x.winget)+"</code>"+((F.winget||{})[x.name]===false?" <span class=\"pill dup\">ID not found</span>":""))+cell(st(x))+"</tr>"}).join("")+'</tbody></table></div><p class="empty">no rows match</p>'}).join("");
  rows("keys",d.api_keys||[],function(k){return "<tr><td>"+esc(k.name)+"</td>"+cell(esc(k.needed_by))+'<td style="white-space:normal">'+fmt(k.how)+"</td>"+cell(k.env?(k.set?'<span class="pill on">Set</span>':'<span class="pill off">Not set</span>'):"—")+"</tr>"});
  var ed=function(id,name){var x=deps.filter(function(y){return y.name===name})[0];document.getElementById(id).innerHTML=x?st(x):"Not checked"};
  ed("ed-vs","Visual Studio Code");ed("ed-ag","Antigravity");ed("ed-cu","Cursor");
  rows("plug",d.plugins,function(p){return "<tr><td>"+esc(p.name)+"</td>"+cell(pill(p.state))+cell(fmt(p.purpose))+"</tr>"});
  rows("cloudt",d.cloud,function(p){return "<tr><td>"+esc(p.name)+"</td>"+cell(p.skills)+cell(fmt(p.purpose))+"</tr>"});
  document.getElementById("figma").innerHTML=d.figma_groups.map(function(g){return '<div class="card"><h3>'+esc(g[0])+"</h3><ul>"+g[1].map(function(x){return "<li><code>"+esc(x)+"</code></li>"}).join("")+"</ul></div>"}).join("");
  rows("mcpt",d.mcp,function(p){return "<tr><td>"+esc(p.name)+"</td>"+cell(fmt(p.use))+cell(fmt(p.note))+"</tr>"});

  document.getElementById("srcs").innerHTML=d.skills.map(function(g,i){
    var note=g.source==="No recorded source"?"Copied in by hand. Copy the folder from the machine that has it.":g.note;
    var cmd=g.command?'<div class="cmd"><pre id="g'+i+'">'+esc(g.command)+'</pre><button data-c="g'+i+'">Copy</button></div>':"none";
    return "<tr><td>"+esc(srcName(g.source))+"</td>"+cell(g.skills.length)+'<td style="white-space:normal">'+fmt(note||"")+"</td>"+cell(cmd)+"</tr>"}).join("");

  var todo="", tbl=function(title,note,head,body){return '<h3>'+title+'</h3><p>'+note+'</p><div class="card tw"><table data-filter><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div><p class="empty">no rows match</p>'};
  if(dp.length) todo+=tbl("Plugins installed but off","Run the command, then restart Claude Code.","<th>Plugin</th><th>What it does</th><th>Turn on</th>",dp.map(function(p){return "<tr><td>"+esc(p.name)+"</td>"+cell(fmt(p.purpose))+cell("<code>"+esc(p.install)+"</code>")+"</tr>"}).join(""));
  if(np.length) todo+=tbl("Added but not installed","The marketplace is registered but no plugin was installed from it.","<th>Plugin</th><th>What it does</th><th>Install</th>",np.map(function(p){return "<tr><td>"+esc(p.name)+"</td>"+cell(fmt(p.purpose))+cell("<code>"+esc(p.install)+"</code>")+"</tr>"}).join(""));
  if(off.length) todo+=tbl("Skills parked in skills-disabled","Kept on disk but not loaded. Move the folder back to turn one on.","<th>Skill</th><th>What it does</th><th>Turn on</th>",off.map(function(x){return "<tr><td>"+esc(x.n)+"</td>"+cell(fmt(x.p))+cell("<code>mv ~/.claude/skills-disabled/"+esc(x.n)+" ~/.claude/skills/"+esc(x.n)+"</code>")+"</tr>"}).join(""));
  document.getElementById("todo").innerHTML=todo||"<p>Nothing waiting. Everything on this machine is switched on.</p>";

  rows("ov",d.overlaps,function(p){return '<tr><td style="white-space:normal;font-family:var(--sans);color:var(--text)">'+esc(p.job)+"</td>"+cell(fmt(p.tools))+cell(fmt(p.keep))+"</tr>"});
  var ch=d.changes||[];
  document.getElementById("chg").innerHTML=ch.length?ch.map(function(c){
    var parts=[["Added",c.added],["Removed",c.removed],["Changed",c.changed]].filter(function(x){return x[1]&&x[1].length})
      .map(function(x){return "<p><b>"+x[0]+"</b> "+x[1].map(function(n){return "<code>"+esc(n)+"</code>"}).join(" ")+"</p>"}).join("");
    return '<li class="card"><b>'+esc(c.date)+"</b>"+parts+"</li>"}).join(""):'<li class="card"><p>No changes recorded yet. New, removed or switched plugins and skills will appear here.</p></li>';
}

document.addEventListener("click",function(e){
  var b=e.target.closest("button[data-c]"); if(!b) return;
  var el=document.getElementById(b.dataset.c), done=function(t){b.textContent=t;setTimeout(function(){b.textContent="Copy"},1400)};
  var sel=function(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);done("Selected")};
  try{navigator.clipboard.writeText(el.textContent).then(function(){done("Copied")},sel)}catch(x){sel()}
});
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
document.getElementById("q").addEventListener("input",function(e){
  var v=e.target.value.trim().toLowerCase();
  if(v)document.querySelectorAll("details").forEach(function(x){x.open=true});
  var tot=0,first=[];
  document.querySelectorAll("table[data-filter]").forEach(function(t){
    var n=0; t.querySelectorAll("tbody tr").forEach(function(tr){var m=!v||tr.textContent.toLowerCase().indexOf(v)>-1;tr.hidden=!m;if(m){n++;first.push(tr)}});tot+=n;
    var em=t.parentElement.nextElementSibling;
    if(em&&em.classList.contains("empty")) em.style.display=n?"none":"block";
  });
  qFeedback(tot,first,!!v);
});

fetch("news-data.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).then(function(n){
  if(!n||!n.advice||!n.advice.length)return;
  document.getElementById("a3").hidden=false;window.dispatchEvent(new Event("scroll"));
  document.getElementById("a3list").innerHTML=n.advice.slice(0,8).map(function(a,i){return '<li class="card"><b>'+esc(a.kind)+" · "+esc(a.target)+'</b><p>'+esc(a.title)+". "+esc(a.why)+'</p><button type="button" class="cp" data-ap="'+i+'">Copy prompt</button></li>'}).join("");
}).catch(function(){});
/* Time travel: every daily scan is a git commit of toolkit-data.json, so any past day can be re-rendered from GitHub (public repo; one API call for the list). */
function timeTravel(){
  var REPO="vishalintersmart/ViZKiD-Cortex",cache={},days=[];
  fetch("https://api.github.com/repos/"+REPO+"/commits?path=toolkit-data.json&per_page=100").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(list){
    var seen={};list.forEach(function(c){var d=c.commit.committer.date.slice(0,10);if(!seen[d]){seen[d]=1;days.push({date:d,sha:c.sha})}});  // newest commit of each day
    days.reverse();if(days.length<2)return;
    var box=document.createElement("div");box.id="tt";box.className="card";
    box.innerHTML='<label for="ttr">Time travel</label><input id="ttr" type="range" min="0" max="'+(days.length-1)+'" value="'+(days.length-1)+'" aria-label="Pick a past day of the toolkit guide"><span id="ttd" aria-live="polite">now</span><button type="button" id="ttn" hidden>Back to now</button>';
    document.querySelector(".top").after(box);
    var r=document.getElementById("ttr"),lab=document.getElementById("ttd"),back=document.getElementById("ttn");
    var show=function(data,text){try{render(data)}catch(e){render(NOW);r.value=days.length-1;lab.textContent="that day is too old to display";back.hidden=true;return}
      lab.textContent=text;back.hidden=data===NOW;box.classList.toggle("past",data!==NOW);
      var q=document.getElementById("q");if(q.value)q.dispatchEvent(new Event("input",{bubbles:true}))};
    r.addEventListener("input",function(){var i=+r.value;lab.textContent=i===days.length-1?"now":days[i].date});
    r.addEventListener("change",function(){var i=+r.value;if(i===days.length-1){show(NOW,"now");return}
      var d=days[i];lab.textContent=d.date+" loading…";
      (cache[d.sha]?Promise.resolve(cache[d.sha]):fetch("https://raw.githubusercontent.com/"+REPO+"/"+d.sha+"/toolkit-data.json").then(function(x){if(!x.ok)throw new Error(x.status);return x.json()}).then(function(j){return cache[d.sha]=j}))
        .then(function(j){show(j,d.date+" · the guide as it stood that day, not today")}).catch(function(){lab.textContent="could not load "+d.date});});
    back.addEventListener("click",function(){r.value=days.length-1;show(NOW,"now")});
  }).catch(function(){});  // offline or rate-limited: the slider just does not appear
}
var NOW=null;
fetch("toolkit-data.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){NOW=d;render(d);timeTravel()})
 .catch(function(err){document.getElementById("kpis").innerHTML='<div class="card kpi" style="--c:255,43,94"><div class="l">Error</div><div class="s">Could not load toolkit-data.json ('+esc(err.message)+'). Open this page from the site, not from a file.</div></div>';});
