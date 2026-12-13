(() => {
'use strict';
const D=window.RADAR;
if(!D){document.getElementById('count').textContent='Missing data.js. Run main.ts and open output/dashboard/index.html.';return;}
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n==null?'—':n>=1e9?'$'+(n/1e9).toFixed(2)+'B':n>=1e6?'$'+(n/1e6).toFixed(1)+'M':'$'+Math.round(n/1e3)+'K';
const pct=n=>n==null?'Unknown':(n>=0?'+':'')+n.toFixed(1)+'%';
const age=n=>n==null?'Unknown':n>=365?(n/365).toFixed(1)+'y':n+'d';
const state={mode:'ranked',sort:'implied_value_usd',dir:-1};
$('date').textContent=D.as_of; $('foot-date').textContent=D.as_of;
$('coverage').textContent=D.watchlist_size+'/'+D.watchlist_size;
$('early').textContent=D.early_size; $('total').textContent=D.rows.length; $('universe').textContent=D.universe;
const all=[...D.rows,...D.excluded];
for(const [id,values] of [['category',all.map(r=>r.category??'Other')],['chain',all.flatMap(r=>r.chains)]]){
  [...new Set(values)].sort().forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;$(id).append(o);});
}
function filteredRows(){
  const q=$('q').value.trim().toLowerCase(), cat=$('category').value, chain=$('chain').value, scope=$('scope').value;
  return (state.mode==='ranked'?D.rows:D.excluded).filter(r=>(!q||[r.name,r.slug,r.category,...r.chains].join(' ').toLowerCase().includes(q))&&(!cat||(r.category??'Other')===cat)&&(!chain||r.chains.includes(chain))&&(!scope||state.mode!=='ranked'||(scope==='watch'?r.watchlist:r.tvl_usd<5e7)));
}
function bar(label,value,max,color){return `<div class="factor"><span>${label}</span><div class="track"><i style="width:${Math.min(100,Math.max(2,value/max*100))}%;background:${color}"></i></div><b>${value.toFixed(2)}×</b></div>`;}
function render(){
  const ranked=state.mode==='ranked';
  $('ranked').classList.toggle('active',ranked);$('excluded').classList.toggle('active',!ranked);$('scope').disabled=!ranked;
  $('ranked').setAttribute('aria-pressed',String(ranked));
  $('excluded').setAttribute('aria-pressed',String(!ranked));
  let list=filteredRows();
  list.sort((a,b)=>{let av=a[state.sort],bv=b[state.sort];if(av==null)return bv==null?a.slug.localeCompare(b.slug):1;if(bv==null)return -1;return (typeof av==='string'?av.localeCompare(bv):av-bv)*state.dir||a.slug.localeCompare(b.slug);});
  $('count').textContent=`${list.length} ${ranked?'ranked protocols · no token recorded':'records set aside · not launch candidates'}`;
  const columns=ranked?[['rank','#'],['name','PROTOCOL'],['tvl_usd','TVL'],['change_7d','7D GROWTH'],['age_days','TRACKED'],['implied_value_usd','IMPLIED VALUE'],['model','MODEL FACTORS'],['farm','PLAYBOOK']]:[['name','PROTOCOL'],['category','CATEGORY'],['tvl_usd','TVL'],['mcap_usd','RECORDED MCAP'],['reason','REASON SET ASIDE']];
  $('thead').innerHTML='<tr>'+columns.map(([key,title])=>`<th aria-sort="${state.sort===key?(state.dir===1?'ascending':'descending'):'none'}">${['farm','model'].includes(key)?title:`<button data-sort="${key}">${title} ${state.sort===key?(state.dir===1?'↑':'↓'):'↕'}</button>`}</th>`).join('')+'</tr>';
  const maxValue=Math.max(...D.rows.map(r=>r.implied_value_usd));
  $('rows').innerHTML=list.map(r=>ranked?`<tr data-slug="${esc(r.slug)}"><td class="rank">${String(r.rank).padStart(2,'0')}</td><td><button class="protocol" data-open="${esc(r.slug)}"><span class="avatar">${esc(r.name.slice(0,1).toUpperCase())}</span><span><b>${esc(r.name)}</b><small>${esc(r.category??'Other')} · ${esc(r.chains.slice(0,2).join(', ')||'Unknown chain')}</small></span></button><span class="tag ${r.watchlist?'':'early'}">${r.watchlist?'WATCHLIST':'EARLY / VERIFY'}</span></td><td class="num">${money(r.tvl_usd)}</td><td class="num ${r.change_7d==null?'muted':r.change_7d>=0?'positive':'negative'}">${pct(r.change_7d)}</td><td class="num muted">${age(r.age_days)}</td><td class="value"><b>${money(r.implied_value_usd)}</b><div class="value-track"><i style="width:${Math.max(2,r.implied_value_usd/maxValue*100)}%"></i></div></td><td class="mini-factors"><span>P ${r.model.multiple.toFixed(2)}×</span><span class="positive">G ${r.model.growth_multiplier.toFixed(2)}×</span><span class="amber">A ${r.model.maturity_multiplier.toFixed(2)}×</span></td><td><button class="play" data-open="${esc(r.slug)}">5 steps ↗</button></td></tr>`:`<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.category??'Other')}</td><td class="num">${money(r.tvl_usd)}</td><td class="num">${money(r.mcap_usd)}</td><td class="muted">${esc(r.reason)}</td></tr>`).join('');
  $('empty').hidden=list.length!==0;
  $('thead').querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{if(state.sort===b.dataset.sort)state.dir*=-1;else{state.sort=b.dataset.sort;state.dir=state.sort==='name'?1:-1;}render();});
  $('rows').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(b.dataset.open));
}
function openDetail(slug){
  const r=D.rows.find(r=>r.slug===slug);if(!r)return;
  const m=r.model,c=D.comparables[r.category??'Other'];
  // Exactly the builder's V=TVL*M*G*A; all factors are shipped at full precision.
  const check=Math.round(r.tvl_usd*m.multiple*m.growth_multiplier*m.maturity_multiplier);
  $('detail-body').innerHTML=`<div class="detail-top"><span class="eyebrow">PROTOCOL DOSSIER / #${r.rank}</span><button id="close" aria-label="Close protocol detail">Close ×</button></div><h2 id="detail-title">${esc(r.name)}</h2><p class="muted">${esc(r.category??'Other')} / ${esc(r.chains.join(', ')||'Unknown chain')} / no token recorded</p><div class="detail-grid"><section><div class="eyebrow">CONDITIONAL LAUNCH VALUE</div><div class="big-value">${money(r.implied_value_usd)}</div><p class="muted">Scenario: ${money(r.low_usd)} – ${money(r.high_usd)}<br>0.5–2× sensitivity, not a confidence interval</p><div class="inputs"><span>TVL <b>${money(r.tvl_usd)}</b></span><span>7d <b>${pct(r.change_7d)}</b></span><span>Tracked <b>${age(r.age_days)}</b></span></div><h3>Score decomposition</h3>${bar('Peers',m.multiple,3,'#96adff')}${bar('Growth',m.growth_multiplier,1.35,'#b8ed80')}${bar('Age',m.maturity_multiplier,1,'#eac482')}<div class="equation">${money(r.tvl_usd)} × ${m.multiple.toFixed(4)} × ${m.growth_multiplier.toFixed(4)} × ${m.maturity_multiplier.toFixed(4)}</div><p class="muted small">Full-precision recomputation ${check===r.implied_value_usd?'matches board.json ✓':'MISMATCH'}. Value, not a 0–100 opportunity score.</p><h3>Comparable evidence</h3><p class="muted">${c.n} category peers · median ${c.raw.toFixed(2)}×<br>Global prior ${c.global.toFixed(2)}× · category weight ${(c.n/(c.n+5)*100).toFixed(0)}%</p><div class="peer-list">${c.peers.slice(0,5).map(p=>`<span>${esc(p.name)} <b>${p.ratio.toFixed(2)}×</b></span>`).join('')||'<span>No category peers: global fallback.</span>'}</div><p class="note">Circulating market cap is not FDV. ${r.watchlist?'Sealed watchlist membership.':'Parent metadata unavailable; manually verify independence.'} Tracking age does not establish tokenless history.</p></section><section class="plan"><div class="eyebrow">FARM PLAYBOOK / CONDITIONAL RESEARCH</div><h3>Start small. Verify first.</h3><p class="muted small">No confirmed reward program in this snapshot. Principal can be lost; costs are estimates, not live quotes.</p><ol>${r.farm_steps.map((s,i)=>{const at=s.indexOf(' Cost: ');return `<li><span class="step-no">0${i+1}</span><div>${esc(s.slice(0,at))}<small>${esc(s.slice(at+1))}</small></div></li>`;}).join('')}</ol></section></div>`;
  $('close').onclick=()=> $('detail').close();
  if(!$('detail').open)$('detail').showModal();
  history.replaceState(null,'','#p='+encodeURIComponent(slug));
}
$('detail').addEventListener('close',()=>history.replaceState(null,'',location.pathname+location.search));
$('detail').addEventListener('click',e=>{
  if(e.target!==$('detail'))return;
  const box=$('detail').getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)$('detail').close();
});
for(const id of ['q','category','chain','scope'])$(id).addEventListener(id==='q'?'input':'change',render);
$('reset').onclick=()=>{for(const id of ['q','category','chain','scope'])$(id).value='';render();};
for(const mode of ['ranked','excluded'])$(mode).onclick=()=>{state.mode=mode;state.sort=mode==='ranked'?'implied_value_usd':'tvl_usd';state.dir=-1;render();};
$('method').onclick=()=> $('methodology').scrollIntoView({behavior:'smooth'});
render();const slug=new URLSearchParams(location.hash.slice(1)).get('p');if(slug)openDetail(slug);
})();
