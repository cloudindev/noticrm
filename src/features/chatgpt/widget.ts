// The card ChatGPT renders for NotiCRM tool results (Apps SDK "skybridge" template). Self-contained
// HTML/JS: it reads the tool's structuredContent from window.openai.toolOutput.

export const WIDGET_URI = "ui://widget/noticrm-card.html";

export const WIDGET_HTML = `<div id="noticrm-root"></div>
<style>
  #noticrm-root{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:14px;color:var(--fg);--fg:#0f172a;--muted:#64748b;--line:#e2e8f0;--bg:#fff;--chip:#f1f5f9;--accent:#2f6bff}
  #noticrm-root.dark{--fg:#f1f5f9;--muted:#94a3b8;--line:#334155;--bg:#0f172a;--chip:#1e293b;--accent:#6f9bff}
  .card{border:1px solid var(--line);border-radius:16px;background:var(--bg);overflow:hidden}
  .head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}
  .brand{width:22px;height:22px;border-radius:6px;background:var(--fg);color:var(--bg);font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:none}
  .title{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .kind{color:var(--muted);font-size:12px;margin-left:4px}
  .row{display:grid;grid-template-columns:40% 60%;gap:8px;padding:9px 16px;border-bottom:1px solid var(--line)}
  .row:last-child{border-bottom:0}
  .label{color:var(--muted)}
  .value{overflow-wrap:anywhere}
  .item{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--line)}
  .item:last-child{border-bottom:0}
  .dot{width:8px;height:8px;border-radius:999px;background:var(--accent);flex:none}
  .main{min-width:0;flex:1}
  .t{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .s{color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .badge{font-size:11px;background:var(--chip);border-radius:6px;padding:2px 6px;color:var(--muted);flex:none}
  .foot{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}
  a,button.link{color:var(--accent);text-decoration:none;background:none;border:0;padding:0;font:inherit;cursor:pointer}
  .open{border:1px solid var(--line);border-radius:8px;padding:5px 10px;color:var(--fg)}
  .changes{padding:10px 16px;border-top:1px solid var(--line);font-size:13px}
  .changes div{padding:2px 0}
</style>
<script>
(function(){
  var root=document.getElementById("noticrm-root");
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function open(url){try{if(window.openai&&window.openai.openExternal){window.openai.openExternal({href:url});return}}catch(e){}window.open(url,"_blank","noopener")}
  root.addEventListener("click",function(e){var el=e.target.closest("[data-href]");if(el){e.preventDefault();open(el.getAttribute("data-href"))}});
  function link(url,text,cls){return url?'<button class="link '+(cls||"")+'" data-href="'+esc(url)+'">'+esc(text)+"</button>":""}
  function render(){
    var o=(window.openai&&window.openai.toolOutput)||null;
    root.className=(window.openai&&window.openai.theme==="dark")?"dark":"";
    if(!o||!o.kind){root.innerHTML="";return}
    var h='<div class="card"><div class="head"><div class="brand">N/</div><div class="title">'+esc(o.title)+'<span class="kind">'+esc(o.subtitle||"")+"</span></div></div>";
    if(o.kind==="record"){
      (o.fields||[]).forEach(function(f){h+='<div class="row"><div class="label">'+esc(f.label)+'</div><div class="value">'+(f.url?link(f.url,f.value):esc(f.value))+"</div></div>"});
      h+='<div class="foot"><span>'+esc(o.note||"")+"</span>"+link(o.url,"Abrir en NotiCRM ↗","open")+"</div>";
    }else{
      var items=o.items||[];
      if(!items.length)h+='<div class="item"><div class="s">'+esc(o.empty||"Sin resultados")+"</div></div>";
      items.slice(0,25).forEach(function(i){h+='<div class="item"><span class="dot"></span><div class="main"><div class="t">'+(i.url?link(i.url,i.title):esc(i.title))+'</div><div class="s">'+esc(i.subtitle||"")+"</div></div>"+(i.badge?'<span class="badge">'+esc(i.badge)+"</span>":"")+"</div>"});
      h+='<div class="foot"><span>'+items.length+(items.length===1?" resultado":" resultados")+"</span>"+link(o.url,"Abrir en NotiCRM ↗","open")+"</div>";
    }
    if(o.changes&&o.changes.length){h+='<div class="changes">';o.changes.forEach(function(c){h+="<div>✓ "+(c.url?link(c.url,c.label):esc(c.label))+"</div>"});h+="</div>"}
    root.innerHTML=h+"</div>";
  }
  window.addEventListener("openai:set_globals",render,{passive:true});
  render();
})();
</script>`;
