var esc=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
var LEVEL={start:["Start here","on"],option:["Optional","off"],care:["Test first","dup"]};
var KIND={update:["update","k"],review:["check","dup"],outdated:["outdated","rd"],add:["add","on"],replace:["replace","pk"],remove:["remove","rd"]};
var group="All",query="",D=null,N=null,shown=25;
var link=function(e){return '<a href="'+esc(e[1])+'" target="_blank" rel="noopener">'+esc(e[0])+'</a>'};
var mine=false,mode="",curId=null;
var TRI={};try{TRI=JSON.parse(localStorage.getItem("vk-triage"))||{}}catch(e){}  // per item: r read, p pinned, x dismissed (kept in this browser only)
var saveTri=function(){try{localStorage.setItem("vk-triage",JSON.stringify(TRI))}catch(e){}};
var tri=function(id){return TRI[id]||{}};
var setTri=function(id,k,v){var t=TRI[id]||(TRI[id]={});if(v)t[k]=1;else delete t[k];if(!Object.keys(t).length)delete TRI[id];saveTri()};
var dayLabel=function(d){var t=new Date(),iso=function(x){return x.toLocaleDateString("en-CA")},y=new Date(t.getTime()-864e5);return d===iso(t)?"Today":d===iso(y)?"Yesterday":d};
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
  if(on&&ql.length){qi=0;var det=ql[0].closest("details");if(det)det.open=true;ql[0].classList.add("qcur");var r=ql[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight)ql[0].scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")})}
  if(on)qShow()}
var rich=function(s){return esc(s).replace(/`([^`]+)`/g,"<code>$1</code>")};
var site=function(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return u}};
var srcName=function(u){var g=D.guides.find(function(x){return x.url===u});return g?g.by:site(u)};
var has=function(){return !query||[].join.call(arguments," ").toLowerCase().indexOf(query)>-1};
var cmd=function(l){return l&&l.length?'<div class="cmd"><pre>'+l.map(esc).join("\n")+'</pre><button type="button" data-copy>Copy</button></div>':""};
var stars=function(n){return n>=1000?(n/1000).toFixed(n<10000?1:0)+"k":String(n)};
function items(){
  var l=D.updates.filter(function(i){var t=tri(i.id);
    if(mode==="dismissed"?!t.x:t.x)return false;
    if(mode==="pinned"&&!t.p)return false;
    if(mode==="unread"&&t.r)return false;
    return (!mine||i.relevant)&&(group==="All"||i.group===group)&&has(i.title,i.what,i.label,i.points.join(" "))});
  var total=l.length,max=query?80:shown;l=l.slice(0,max);
  var today=new Date().toLocaleDateString("en-CA"),html="",day="";
  l.forEach(function(i){
    var t=tri(i.id),art=i.group==="Guides";
    if(i.date!==day){day=i.date;html+='<li class="day"><h3>'+esc(dayLabel(day))+(dayLabel(day)===day?"":' <small>'+esc(day)+'</small>')+'</h3></li>'}
    html+='<li class="card item'+(t.r?" read":"")+(t.p?" pin":"")+'" data-id="'+esc(i.id)+'"><div class="m">'+esc(i.group)+' · '+esc(i.label)+(i.relevant?' · <span class="pill on">in your toolkit</span>':"")+(i.group==="New tools"?' · <span class="pill dup">not reviewed</span> '+stars(i.stars)+' stars':"")+(!t.r&&i.first_seen===today?' · <span class="pill k">new</span>':"")+'</div><a href="'+esc(i.url)+'" target="_blank" rel="noopener">'+esc(i.title)+'</a>'+
      (i.what?'<span class="lb">'+(art?"What it is about":"What it is")+'</span><p class="what">'+rich(i.what)+'</p>':"")+
      (i.points.length?'<span class="lb">'+(art?(i.reviewed?"Main points":"What it covers"):"What changed")+'</span><ul class="pts">'+i.points.map(function(p){return "<li>"+rich(p)+"</li>"}).join("")+'</ul>':"")+
      '<div class="tbar"><button type="button" class="tb" data-t="p">'+(t.p?"Unpin":"Pin")+'</button><button type="button" class="tb" data-t="x">'+(t.x?"Restore":"Dismiss")+'</button><button type="button" class="tb" data-t="r">'+(t.r?"Mark unread":"Mark read")+'</button></div></li>'});
  document.getElementById("items").innerHTML=html;
  document.getElementById("itemsE").style.display=l.length?"none":"block";
  var mb=document.getElementById("more");mb.hidden=total<=max;mb.textContent="Show more ("+(total-max)+" left)";
  var c=curId&&document.querySelector('#items .item[data-id="'+CSS.escape(curId)+'"]');if(c)c.classList.add("qcur");
}
function toolCards(){
  var openIds=[].map.call(document.querySelectorAll("#tl details[open]"),function(d){return d.id}),n=0,rank={start:0,option:1,care:2};
  document.getElementById("tl").innerHTML=D.groups.map(function(g,gi){
    var l=D.tools.filter(function(t){return t.group===g.id&&has(t.name,t.repo,t.what,t.use,t.watch,g.name)}).sort(function(a,b){return rank[a.level]-rank[b.level]});
    if(!l.length)return "";n+=l.length;
    var id="g-"+g.id,open=query||openIds.indexOf(id)>-1||(gi===0&&!document.getElementById(id));
    return '<details class="cat" id="'+id+'"'+(open?" open":"")+'><summary>'+esc(g.name)+' <small>'+l.length+' tool'+(l.length>1?"s":"")+'</small></summary><p class="blurb">'+esc(g.cap)+'</p><div class="xg">'+l.map(function(t){
      var v=LEVEL[t.level];
      return '<article class="card hit"><div class="m"><span class="pill '+v[1]+'">'+v[0]+'</span>'+(t.installed?'<span class="pill k">in your toolkit</span>':"")+(t.archived?'<span class="pill rd">archived</span>':"")+(t.stars?'<span>'+stars(t.stars)+' stars</span>':"")+(t.pushed?'<span>changed '+esc(t.pushed)+'</span>':"")+'</div>'+
        '<h3><a href="'+esc(t.url||"https://github.com/"+t.repo)+'" target="_blank" rel="noopener">'+esc(t.name)+'</a></h3><p>'+rich(t.what)+'</p>'+
        '<span class="lb">Use it when</span><p>'+rich(t.use)+'</p>'+(t.watch?'<span class="lb">Watch out</span><p>'+rich(t.watch)+'</p>':"")+
        cmd(t.install)+'<div class="ev">'+(t.release?link(["Latest: "+t.release.tag,t.release.url]):"")+t.src.map(function(u){return link([srcName(u),u])}).join("")+'</div></article>'}).join("")+'</div></details>'}).join("");
  document.getElementById("tlE").style.display=n?"none":"block";
  document.getElementById("tech").innerHTML=D.techniques.filter(function(t){return has(t.name,t.what,t.how,t.cmd)}).map(function(t){
    return '<article class="card hit"><h3>'+esc(t.name)+'</h3><p>'+rich(t.what)+'</p><span class="lb">How</span><p>'+rich(t.how)+'</p>'+cmd([t.cmd])+'<div class="ev">'+t.src.map(function(u){return link([srcName(u),u])}).join("")+'</div></article>'}).join("");
}
function find(){items();toolCards();var l=document.querySelectorAll("#items .item, .hit");qFeedback(l.length,l,!!query)}
function render(d){
  D=d;
  var kpi=function(l,v,s,c){return '<div class="card kpi" style="--c:'+c+'"><div class="l">'+l+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div></div>'};
  var bad=d.sources.filter(function(s){return s.status!=="ok"}).length,when=new Date(d.generated_at);
  var stamp=when.toLocaleString("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false});
  document.getElementById("kpis").innerHTML=kpi("New in last check",d.counts.new_today,"of "+d.counts.updates+" updates","0,240,255")+kpi("Tools explained",d.counts.tools,d.tools.filter(function(t){return t.installed}).length+" in your toolkit","255,43,214")+
    kpi("Sources",d.sources.length-bad+"/"+d.sources.length,"reachable","57,255,136")+kpi("Last checked",stamp.split(", ")[0],(stamp.split(", ")[1]||"")+" IST","252,238,10");
  document.getElementById("foot").innerHTML="<b>agent-03</b> frontend news<br>"+esc(stamp)+" IST";
  var hrs=(Date.now()-when)/36e5,st=document.getElementById("stale");
  if(hrs>36){st.hidden=false;st.textContent="The daily refresh last ran "+Math.round(hrs/24)+" days ago. Check the \"Daily frontend news\" workflow under Actions on GitHub."}
  document.getElementById("gd").innerHTML=d.guides.map(function(g){return '<li class="card item"><div class="m">'+esc(g.by)+' · '+esc(g.date)+'</div>'+link([g.title,g.url])+'<p class="what">'+rich(g.what)+'</p><ul class="pts">'+g.points.map(function(p){return "<li>"+rich(p)+"</li>"}).join("")+'</ul></li>'}).join("");
  var groups=["All","Guides","Tools","New tools","Claude Code","Frameworks and web"].filter(function(g){return g==="All"||d.updates.some(function(i){return i.group===g})});
  var f=document.getElementById("flt"),cnt=function(fn){return D.updates.filter(fn).length};
  var draw=function(){
    var live=function(i){return !tri(i.id).x},btn=function(on,attr,text){return '<button type="button" '+attr+' aria-pressed="'+on+'">'+text+'</button>'};
    f.innerHTML=groups.map(function(g){return btn(g===group,'data-g="'+esc(g)+'"',esc(g)+" ("+cnt(function(i){return live(i)&&(g==="All"||i.group===g)})+")")}).join("")+'<span style="width:14px"></span>'+
      btn(mine,'data-m="1"','My toolkit ('+cnt(function(i){return i.relevant&&live(i)})+')')+btn(mode==="unread",'data-o="unread"','Unread')+btn(mode==="pinned",'data-o="pinned"','Pinned')+btn(mode==="dismissed",'data-o="dismissed"','Dismissed')};
  draw();
  f.onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.m)mine=!mine;else if(b.dataset.o)mode=mode===b.dataset.o?"":b.dataset.o;else group=b.dataset.g;shown=25;draw();items()};
  document.getElementById("more").onclick=function(){shown+=25;items()};
  var act=function(id,k){var t=tri(id);if(k==="x"){setTri(id,"x",!t.x);if(!t.x)setTri(id,"r",true)}else if(k==="p")setTri(id,"p",!t.p);else if(k==="r")setTri(id,"r",!t.r);draw();items()};
  var list=document.getElementById("items");
  list.addEventListener("click",function(e){var li=e.target.closest(".item");if(!li)return;var id=li.dataset.id,b=e.target.closest(".tb");
    if(b){curId=id;act(id,b.dataset.t);return}
    if(e.target.closest("a")&&!tri(id).r){setTri(id,"r",true);li.classList.add("read");draw()}});
  // keyboard triage while no search is active: j/k move, x dismiss, p pin, u unread, o open
  document.addEventListener("keydown",function(e){
    if(e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)||t.isContentEditable))return;
    if(document.querySelector("#vkp.on,#vkh.on"))return;var qn=document.getElementById("qn");if(qn&&qn.style.display==="flex")return;
    var k=e.key,els=[].slice.call(list.querySelectorAll(".item"));if(!els.length||"jkxpuo".indexOf(k)<0||k.length!==1)return;
    var at=els.findIndex(function(x){return x.dataset.id===curId});
    if(k==="j"||k==="k"){e.preventDefault();at=k==="j"?Math.min(els.length-1,at+1):Math.max(0,at<0?0:at-1);
      els.forEach(function(x){x.classList.remove("qcur")});curId=els[at].dataset.id;els[at].classList.add("qcur");
      els[at].scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")});return}
    if(at<0)return;e.preventDefault();
    if(k==="o"){var a=els[at].querySelector("a");if(a)a.click();return}
    var nxt=els[at+1]||els[at-1];if(k==="x"&&nxt)curId=nxt.dataset.id;act(els[at].dataset.id,k==="u"?"r":k);
  });
  find();
  document.getElementById("src").innerHTML=d.sources.map(function(s){return '<tr><td>'+link([s.label,s.url])+'</td><td><span class="pill '+(s.status==="ok"?"on":"dup")+'">'+esc(s.status)+'</span></td><td>'+(s.count==null?"":s.count)+'</td></tr>'}).join("");
}
function prompt(d){
  if(!d.advice.length)return "Agent 03 has no advice today. Nothing to apply.";
  return "In D:\\wamp\\www\\AI_Build\\ViZKiD-Cortex, apply Agent 03's advice for my toolkit (generated "+d.generated_at.slice(0,10)+"). Follow CLAUDE.md.\n\nFor each item: open its link, confirm it against the official page (never from memory), and skip it if it does not hold up.\n\n"+
  d.advice.map(function(a,i){return (i+1)+". ["+a.kind+"] "+a.title+" ("+a.target+")\n   Why: "+a.why+"\n   Source: "+a.evidence.map(function(e){return e[1]}).join(" ")}).join("\n")+
  "\n\nRules: on this PC, run the update or install commands for update and add items, and tell me before removing or replacing anything. Then add curated purposes, categories and checks to agent-02/curated.json, run agent-02/run-daily.ps1 and agent-03/run-daily.ps1, and report what changed and what you could not verify.";
}
function renderToolkit(d){
  N=d;
  document.getElementById("pr").textContent=prompt(d);
  document.getElementById("prompt").hidden=!d.advice.length;
  document.getElementById("adv").innerHTML=d.advice.map(function(a,ix){var k=KIND[a.kind]||[a.kind,"off"];
    return '<li class="card item"><div class="m"><span class="pill '+k[1]+'">'+esc(k[0])+'</span> '+esc(a.target)+'</div><b>'+esc(a.title)+'</b><p>'+esc(a.why)+'</p><div class="ev">'+a.evidence.map(link).join("")+'</div><button type="button" class="cp" data-ap="'+ix+'">Copy prompt</button></li>'}).join("");
  document.getElementById("advE").style.display=d.advice.length?"none":"block";
  document.getElementById("stk").innerHTML=(d.stack||[]).map(function(t){return '<a class="chip'+(t.behind?" old":"")+'" href="'+esc(t.url)+'" target="_blank" rel="noopener" title="Installed on this PC vs newest stable">'+esc(t.name)+' '+esc(t.local)+(t.behind?' → '+esc(t.latest):' ✓')+'</a>'}).join("");
  document.getElementById("cats").innerHTML=d.catalogs.map(function(c){
    if(!c.names)return '<p>'+esc(c.label)+': unreachable</p>';
    return '<details class="cat"><summary>'+esc(c.label)+' <small>'+c.total+' upstream, '+c.not_installed.length+' not installed'+(c.new.length?', '+c.new.length+' new':"")+(c.status==="stale"?", last known":"")+'</small></summary><p class="src-line">Not installed: '+(c.not_installed.length?c.not_installed.map(function(n){return '<code>'+esc(n)+'</code>'}).join(" "):"none")+'</p><p class="src-line"><a href="https://github.com/'+esc(c.repo)+'" target="_blank" rel="noopener">'+esc(c.repo)+'</a></p></details>'}).join("");
}
document.getElementById("prc").addEventListener("click",function(){var b=this;navigator.clipboard.writeText(document.getElementById("pr").textContent).then(function(){b.textContent="Copied";setTimeout(function(){b.textContent="Copy"},1500)})});
fetch("agent-03/advice-history.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():[]}).then(function(h){
  var P={open:["Open","k"],applied:["Applied","on"],resolved:["Resolved","off"]},day=function(a,b){return Math.max(0,Math.round(((b?Date.parse(b):Date.now())-Date.parse(a))/864e5))};
  document.getElementById("hist").innerHTML=h.map(function(x){var p=P[x.status]||[x.status,"off"];
    return "<tr><td>"+esc(x.first_seen)+'</td><td style="white-space:normal">'+esc(x.title)+"</td><td><span class=\"pill "+p[1]+'">'+p[0]+"</span></td><td>"+esc(x.closed||"–")+"</td><td>"+day(x.first_seen,x.closed)+"</td></tr>"}).join("");
  document.getElementById("histE").style.display=h.length?"none":"block";
}).catch(function(){});
document.getElementById("q").addEventListener("input",function(e){query=e.target.value.trim().toLowerCase();if(D)find()});
fetch("news-data.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).then(function(d){if(d)renderToolkit(d)}).catch(function(){});
fetch("explained-data.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){render(d);if(/^#(g-|news|tools|techniques|guides|advice|sources)/.test(location.hash)){var e=document.getElementById(location.hash.slice(1));if(e){if(e.tagName==="DETAILS")e.open=true;e.scrollIntoView()}}})
 .catch(function(err){document.getElementById("kpis").innerHTML='<div class="card kpi" style="--c:255,43,94"><div class="l">Error</div><div class="s">Could not load the news ('+esc(err.message)+'). Open this page from the site, not from a file.</div></div>'});
