var esc=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
var KIND={update:["update","k"],review:["check","dup"],outdated:["outdated","rd"],add:["add","on"],replace:["replace","pk"],remove:["remove","rd"]};
var group="All",query="",D=null;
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
  if(on&&ql.length){qi=0;ql[0].classList.add("qcur");var r=ql[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight)ql[0].scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")})}
  if(on)qShow()}
function items(){
  var q=function(i){return !query||(i.title+" "+i.summary+" "+i.label).toLowerCase().indexOf(query)>-1};
  var l=D.items.map(function(i,n){return [i,n]}).filter(function(x){var i=x[0],t=tri(i.id);
    if(mode==="dismissed"?!t.x:t.x)return false;
    if(mode==="pinned"&&!t.p)return false;
    if(mode==="unread"&&t.r)return false;
    return (!mine||i.relevant)&&(group==="All"||i.group===group)&&q(i)});
  l.sort(function(a,b){return a[0].date<b[0].date?1:a[0].date>b[0].date?-1:((b[0].security||0)-(a[0].security||0))||(b[0].relevant-a[0].relevant)||(a[1]-b[1])});  // newest day first; security, then your toolkit, first within a day
  l=l.slice(0,80).map(function(x){return x[0]});
  var today=new Date().toLocaleDateString("en-CA"),html="",day="";
  l.forEach(function(i){
    var t=tri(i.id);
    if(i.date!==day){day=i.date;html+='<li class="day"><h3>'+esc(dayLabel(day))+(dayLabel(day)===day?"":' <small>'+esc(day)+'</small>')+'</h3></li>'}
    var pts=i.points&&i.points.length?'<ul class="pts">'+i.points.map(function(p){return "<li>"+esc(p)+"</li>"}).join("")+"</ul>":(i.summary&&i.summary!==i.title?"<p>"+esc(i.summary)+"</p>":"");
    html+='<li class="card item'+(t.r?" read":"")+(t.p?" pin":"")+'" data-id="'+esc(i.id)+'"><div class="m">'+esc(i.label)+(i.why?' · <span class="why">'+esc(i.why)+'</span>':"")+(i.security?' · <span class="pill rd">security</span>':"")+(i.breaking&&i.relevant?' · <span class="pill dup">may affect you</span>':"")+(!t.r&&i.first_seen===today?' · <span class="pill on">new</span>':"")+'</div><a href="'+esc(i.url)+'" target="_blank" rel="noopener">'+esc(i.title)+'</a>'+pts+
      '<div class="tbar"><button type="button" class="tb" data-t="p">'+(t.p?"Unpin":"Pin")+'</button><button type="button" class="tb" data-t="x">'+(t.x?"Restore":"Dismiss")+'</button><button type="button" class="tb" data-t="r">'+(t.r?"Mark unread":"Mark read")+'</button></div></li>'});
  document.getElementById("items").innerHTML=html;
  document.getElementById("itemsE").style.display=l.length?"none":"block";
  var c=curId&&document.querySelector('#items .item[data-id="'+(window.CSS&&CSS.escape?CSS.escape(curId):curId)+'"]');if(c)c.classList.add("qcur");
  qFeedback(l.length,document.querySelectorAll("#items .item"),!!query);
}
function prompt(d){
  if(!d.advice.length)return "Agent 03 has no advice today. Nothing to apply.";
  return "In D:\\wamp\\www\\AI_Build\\ViZKiD-Cortex, apply Agent 03's advice for my toolkit (generated "+d.generated_at.slice(0,10)+"). Follow CLAUDE.md.\n\nFor each item: open its link, confirm it against the official page (never from memory), and skip it if it does not hold up.\n\n"+
  d.advice.map(function(a,i){return (i+1)+". ["+a.kind+"] "+a.title+" ("+a.target+")\n   Why: "+a.why+"\n   Source: "+a.evidence.map(function(e){return e[1]}).join(" ")}).join("\n")+
  "\n\nRules: on this PC, run the update or install commands for update and add items, and tell me before removing or replacing anything. Then add curated purposes, categories and checks to agent-02/curated.json, run agent-02/run-daily.ps1 and agent-03/run-daily.ps1, and report what changed and what you could not verify.";
}
function render(d){
  D=d;
  document.getElementById("pr").textContent=prompt(d);
  var kpi=function(l,v,s,c){return '<div class="card kpi" style="--c:'+c+'"><div class="l">'+l+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div></div>'};
  var bad=d.sources.filter(function(s){return s.status!=="ok"}).length;
  document.getElementById("kpis").innerHTML=kpi("Advice",d.counts.advice,"for the guide","255,43,214")+kpi("New today",d.counts.new_today,"of "+d.counts.items+" kept","0,240,255")+
    kpi("Sources",d.sources.length-bad+"/"+d.sources.length,"reachable","57,255,136")+kpi("Guide data",(d.toolkit_generated_at||"?").slice(0,10),"from Agent 02","252,238,10");
  var when=new Date(d.generated_at);
  document.getElementById("foot").innerHTML="<b>agent-03</b> frontend news<br>"+(isNaN(when)?esc(d.generated_at):when.toLocaleString("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false})+" IST");
  document.getElementById("adv").innerHTML=d.advice.map(function(a,ix){var k=KIND[a.kind]||[a.kind,"off"];
    return '<li class="card item"><div class="m"><span class="pill '+k[1]+'">'+esc(k[0])+'</span> '+esc(a.target)+'</div><b>'+esc(a.title)+'</b><p>'+esc(a.why)+'</p><div class="ev">'+a.evidence.map(link).join("")+'</div><button type="button" class="cp" data-ap="'+ix+'">Copy prompt</button></li>'}).join("");
  document.getElementById("advE").style.display=d.advice.length?"none":"block";
  var groups=["All"].concat(d.items.map(function(i){return i.group}).filter(function(g,i,a){return a.indexOf(g)===i}));
  document.getElementById("stk").innerHTML=(d.stack||[]).map(function(t){return '<a class="chip'+(t.behind?" old":"")+'" href="'+esc(t.url)+'" target="_blank" rel="noopener" title="Installed on this PC vs newest stable">'+esc(t.name)+' '+esc(t.local)+(t.behind?' → '+esc(t.latest):' ✓')+'</a>'}).join("");
  var f=document.getElementById("flt");
  var cnt=function(fn){return D.items.filter(fn).length};
  var draw=function(){
    var nm=cnt(function(i){return i.relevant&&!tri(i.id).x}),nu=cnt(function(i){var t=tri(i.id);return !t.r&&!t.x}),np=cnt(function(i){var t=tri(i.id);return t.p&&!t.x}),nx=cnt(function(i){return tri(i.id).x});
    var btn=function(on,attr,text){return '<button type="button" '+attr+' aria-pressed="'+on+'">'+text+'</button>'};
    f.innerHTML=btn(mine,'data-m="1"','My toolkit ('+nm+')')+btn(!mine,'data-m="0"','Everything ('+cnt(function(i){return !tri(i.id).x})+')')+'<span style="width:14px"></span>'+
      btn(mode==="unread",'data-o="unread"','Unread ('+nu+')')+btn(mode==="pinned",'data-o="pinned"','Pinned ('+np+')')+btn(mode==="dismissed",'data-o="dismissed"','Dismissed ('+nx+')')+'<span style="width:14px"></span>'+
      groups.map(function(g){return btn(g===group,'data-g="'+esc(g)+'"',esc(g)+(g==="All"?"":" ("+cnt(function(i){return i.group===g&&!tri(i.id).x})+")"))}).join("")};
  draw();
  f.onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.m)mine=b.dataset.m==="1";else if(b.dataset.o)mode=mode===b.dataset.o?"":b.dataset.o;else group=b.dataset.g;draw();items()};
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
  items();
  document.getElementById("cats").innerHTML=d.catalogs.map(function(c){
    if(!c.names)return '<p>'+esc(c.label)+': unreachable</p>';
    return '<details class="cat"><summary>'+esc(c.label)+' <small>'+c.total+' upstream, '+c.not_installed.length+' not installed'+(c.new.length?', '+c.new.length+' new':"")+(c.status==="stale"?", last known":"")+'</small></summary><p class="src-line">Not installed: '+(c.not_installed.length?c.not_installed.map(function(n){return '<code>'+esc(n)+'</code>'}).join(" "):"none")+'</p><p class="src-line"><a href="https://github.com/'+esc(c.repo)+'" target="_blank" rel="noopener">'+esc(c.repo)+'</a></p></details>'}).join("");
  var groupOf={};d.items.forEach(function(i){groupOf[i.source]=i.group});
  document.getElementById("src").innerHTML=d.sources.map(function(s){return '<tr><td>'+esc(s.label)+'</td><td>'+esc(groupOf[s.id]||"")+'</td><td><span class="pill '+(s.status==="ok"?"on":"dup")+'">'+esc(s.status)+'</span></td><td>'+(s.count==null?"":s.count)+'</td></tr>'}).join("");
}
document.getElementById("prc").addEventListener("click",function(){var b=this;navigator.clipboard.writeText(document.getElementById("pr").textContent).then(function(){b.textContent="Copied";setTimeout(function(){b.textContent="Copy"},1500)})});
fetch("agent-03/advice-history.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():[]}).then(function(h){
  var P={open:["Open","k"],applied:["Applied","on"],resolved:["Resolved","off"]},day=function(a,b){return Math.max(0,Math.round(((b?Date.parse(b):Date.now())-Date.parse(a))/864e5))};
  document.getElementById("hist").innerHTML=h.map(function(x){var p=P[x.status]||[x.status,"off"];
    return "<tr><td>"+esc(x.first_seen)+'</td><td style="white-space:normal">'+esc(x.title)+"</td><td><span class=\"pill "+p[1]+'">'+p[0]+"</span></td><td>"+esc(x.closed||"–")+"</td><td>"+day(x.first_seen,x.closed)+"</td></tr>"}).join("");
  document.getElementById("histE").style.display=h.length?"none":"block";
}).catch(function(){});
document.getElementById("q").addEventListener("input",function(e){query=e.target.value.trim().toLowerCase();if(D)items()});
fetch("news-data.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(render)
 .catch(function(err){document.getElementById("kpis").innerHTML='<div class="card kpi" style="--c:255,43,94"><div class="l">Error</div><div class="s">Could not load news-data.json ('+esc(err.message)+'). Open this page from the site, not from a file.</div></div>'});
