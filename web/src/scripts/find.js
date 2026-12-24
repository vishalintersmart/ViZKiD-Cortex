// Search box with match counter, next/previous and Ctrl+F. Shared by the dashboard, Toolkit Guide and Frontend News.
// Needs an input#q inside a <label>. Call qFeedback(count, elements, active) after filtering.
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
export function qFeedback(n,list,on){var q=document.getElementById("q"),s=document.getElementById("qn");
  if(ql[qi])ql[qi].classList.remove("qcur");
  ql=on?Array.prototype.slice.call(list):[];qi=-1;
  qPin(on||document.activeElement===q);
  s.style.display=on?"flex":"none";
  if(on&&ql.length){qi=0;var det=ql[0].closest("details");if(det)det.open=true;ql[0].classList.add("qcur");var r=ql[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight)ql[0].scrollIntoView({block:"center",behavior:(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth")})}
  if(on)qShow()}
