'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  spark:'M11 3Q11 12 2 12Q11 12 11 21Q11 12 20 12Q11 12 11 3Z M19 2v6m-3-3h6',
  save:'M6 3H18V21L12 17L6 21Z',hide:'M3 3l18 18 M9 5.5Q16 3 22 12l-3 4M5 8l-3 4q6 9 14 6M10 10a3 3 0 0 0 4 4',
  filter:'M3 6H7M11 6H21M3 17H13M17 17H21 M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  sort:'M5 4v16l-3-3m3 3 3-3M11 5h10M11 11h7M11 17h4',activity:'M2 12h5l3-8 4 16 3-8h5',
  plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',arrow:'M5 19 19 5M6 5h13v13',
  calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',check:'M4 12l5 5L20 6',
  review:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6',
  undo:'M4 10h11a5 5 0 0 1 0 10h-5M10 4l-6 6 6 6',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20'
};
const icon = name => `<svg class="ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
function url(raw){try{const u=new URL(raw);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}}
function link(raw,label,style=''){return url(raw)?`<a href="${esc(url(raw))}" target="_blank" rel="noopener noreferrer" class="${style}">${esc(label)} ${icon('arrow')}</a>`:''}
function readSet(k){try{return new Set(JSON.parse(localStorage.getItem('phdRadar.'+k)||'[]'))}catch{return new Set()}}
const saved=readSet('saved'), hidden=readSet('dismissed');
let timer;
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3000)}
function toggle(set,key){
  if(set.has(key))set.delete(key);else set.add(key);
  try{localStorage.setItem('phdRadar.'+(set===saved?'saved':'dismissed'),JSON.stringify([...set]))}catch{toast('Storage unavailable. Changes last only until reload.')}
}
const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const countries = new Map();
if(typeof ATLAS!=='undefined')for(const [code,[name]] of Object.entries(ATLAS)){
  countries.set(norm(code),code);countries.set(norm(name),code);
}
const aliases={GBR:'uk|u.k.|gb|england|scotland|wales|northern ireland|great britain|united kingdom (uk)',CHE:'ch|schweiz|suisse|svizzera',SWE:'se|sverige',BEL:'be|belgie|belgique',AUS:'au',NZL:'nz',FRA:'fr',FIN:'fi|suomi',NOR:'no|norge',AUT:'at|osterreich',DEU:'de|deutschland',NLD:'nl|the netherlands|holland|nederland',ITA:'it',DNK:'dk|danmark',IRL:'ie|republic of ireland',CZE:'czech republic|cz',CAN:'ca',ESP:'es|espana',PRT:'pt',LUX:'lu',GRC:'gr',POL:'pl',ISL:'is',SVK:'sk',SVN:'si',LVA:'lv',LTU:'lt',EST:'ee',ROU:'ro',HUN:'hu',BGR:'bg',CYP:'cy',HRV:'hr',MLT:'mt',TUR:'turkiye|tr'};
for(const [code,terms] of Object.entries(aliases))for(const term of terms.split('|'))countries.set(term,code);
function countryOf(value){
  const raw=String(value||'').trim();const code=countries.get(norm(raw));
  const data=typeof ATLAS!=='undefined'&&ATLAS[code];
  return {code,data,name:data?data[0]:(!raw||/^unknown$/i.test(raw)?'Location unknown':raw)};
}
function thumbnail(place){
  const {name,code,data}=place;
  const image=data?`<svg class="map" viewBox="0 0 200 200" role="img" aria-label="${esc(name)} highlighted" data-country="${code}"><path class="neighbors" d="${data[1]}"/><path class="focus" d="${data[2]}"/></svg>`:`<span class="map fallback">${icon('globe')}</span>`;
  return `<div class="place">${image}<b>${esc(name)}</b></div>`;
}
function dateLabel(value,clock=false){
  if(!value)return 'Not recorded';
  const date=new Date(/^\d{4}-\d\d-\d\d$/.test(value)?value+'T12:00:00':value);
  if(!Number.isFinite(+date))return 'Not recorded';
  return date.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',...(clock?{hour:'2-digit',minute:'2-digit',timeZoneName:'short'}:{})});
}
function days(r){
  if(r.deadline_type==='rolling'||!/^\d{4}-\d\d-\d\d$/.test(r.deadline))return null;
  const today=new Date();const n=Date.parse(r.deadline);
  return Number.isFinite(n)?(n-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000:null;
}
function due(r){
  const d=days(r);const text=d===null?(r.deadline_type==='rolling'?'Rolling deadline':'Deadline not listed'):
    dateLabel(r.deadline)+' · '+(d<0?'Deadline passed':d===0?'Due today':d===1?'1 day left':d+' days left');
  return `<span class="due ${d!==null&&d<=14?'urgent':''}">${icon('calendar')}${esc(text)}</span>`;
}
function labels(value){const a=String(value||'').split(/\s+\+\s+/).filter(x=>x&&x.toLowerCase()!=='unknown');return a.length?a:['Not recorded']}
let rows=[],snapshot={},view='all';
const options=Array.from($('filters').querySelectorAll('select'));
const isNew=r=>Boolean(snapshot.run_id&&r.first_run_id===snapshot.run_id);
function prepare(raw,i){
  const place=countryOf(raw.country);
  const facets={country:[place.name],school:[raw.university||'Unknown institution'],tier:[String(raw.geo_tier||4)],language:[raw.application_language||'Unknown'],verified:[raw.verification_status||'Not verified'],engine:labels(raw.search_provider),review:labels(raw.ai_provider),model:labels(raw.ai_model)};
  const text=norm([raw.title,raw.city,raw.country,raw.research_area,raw.classification,raw.supervisor,raw.funding,raw.why_it_matches,...Object.values(facets).flat()].join(' '));
  return {...raw,i,place,facets,text};
}
function inView(r,v){
  if(v==='hidden')return hidden.has(r.url);
  if(hidden.has(r.url))return false;
  return v==='all'||(v==='new'&&isNew(r))||(v==='saved'&&saved.has(r.url));
}
function matches(r,id,v){
  if(id==='deadline'){
    const d=days(r);
    if(v==='rolling')return r.deadline_type==='rolling';
    if(v==='unknown')return d===null&&r.deadline_type!=='rolling';
    if(v==='past')return d!==null&&d<0;
    return d!==null&&d>=0&&(v==='dated'||d<=Number(v));
  }
  if(id==='score')return v==='watch'?r.overall_score<60||r.deadline_type==='rolling':v==='50'?r.overall_score>=50&&r.overall_score<75:r.overall_score>=Number(v);
  if(id==='funding')return ({full:/\bfull(?:y)?[\s‑-]+fund(?:ing|ed)\b/i,salary:/\bsalar(?:y|ied|ies)\b/i,stipend:/\bstipends?\b/i,scholarship:/\bscholarships?\b/i})[v].test(r.funding||'');
  return r.facets[id].includes(v);
}
function sourceQuality(r){
  if(r.source_quality)return r.source_quality;
  const host=url(r.url)?new URL(r.url).hostname:'';
  if(/euraxess.ec.europa.eu$/.test(host))return 'EURAXESS';
  if(/(academictransfer.com|jobs.ac.uk|findaphd.com|academicpositions.com)$/.test(host))return 'Trusted aggregator';
  if(/(linkedin.com|facebook.com|x.com)$/.test(host))return 'Secondary / social';
  return host||'Unknown';
}
function detail(r){
  const scores=[['Topic',r.topic_fit],['Politics',r.politics_fit],['Design',r.design_fit],['Methods',r.methods_fit],['Funding',r.funding_quality]].filter(([,n])=>n!=null&&Number.isFinite(+n));
  const facts=[['Research area',r.research_area],['Classification',r.classification],['Funding',r.funding],['Application language',r.application_language],['IELTS',r.ielts_requirement,link(r.ielts_source_url,'Official source')],['Start date',r.start_date],['Supervisor',r.supervisor],['Strategic fit',r.strategic_fit],['Potential weakness',r.why_it_is_not_perfect],['First found',dateLabel(r.first_seen)],['Listing source',sourceQuality(r)],['Review model',r.ai_model],['Verification',r.verification_note,link(r.verification_url,'Checked page')],['Last checked',r.verification_checked_at&&dateLabel(r.verification_checked_at,true)]];
  return `<div class="analysis">${scores.length?`<div class="scores">${scores.map(([k,n])=>`<div>${k} <b>${Number(n)}/20</b><meter min="0" max="20" value="${Number(n)}"></meter></div>`).join('')}</div>`:''}
    <dl>${facts.filter(([,v,a])=>v||a).map(([key,val,a])=>`<dt>${key}</dt><dd>${esc(val)} ${a||''}</dd>`).join('')}</dl>
    ${r.original_text?`<details><summary>Original vacancy text</summary><p class="original">${esc(r.original_text)}</p></details>`:''}</div>`;
}
function card(r){
  const yes=saved.has(r.url),gone=hidden.has(r.url),ok=r.verification_status==='Verified';
  const score=Math.min(100,Math.max(0,Number(r.overall_score)||0));
  const engines=r.facets.engine.join(' + '),reviewers=r.facets.review.join(' + ');
  return `<article data-index="${r.i}"><div class="headline">${thumbnail(r.place)}
    <div class="headlineText"><div class="tags">${isNew(r)?'<span class="fresh">New</span>':''}<span class="status ${ok?'ok':''}" title="${esc(r.verification_note)}">${ok?icon('check'):''}${esc(r.verification_status||'Not verified')}</span>${due(r)}${r.score_basis==='heuristic_prescreen'?'<span class="status">Preliminary</span>':''}</div>
    <h3>${esc(r.title)}</h3><div class="university">${esc(r.university)}${r.city?' · '+esc(r.city):''}</div></div>
    <div class="rating ${score<75?'mid':''}" aria-label="Score ${score} out of 100"><div class="ring" style="--score:${score}%"><b>${score}</b></div><small>Match</small></div></div>
    ${r.why_it_matches?`<p class="why">${esc(r.why_it_matches)}</p>`:''}
    <div class="engines"><div>${icon('search')}<span>Search engine</span><b>${esc(engines)}</b></div><div>${icon('review')}<span>Review engine</span><b>${esc(reviewers)}</b>${r.ai_model?`<small>${esc(r.ai_model)}</small>`:''}</div></div>
    <div class="cardActions"><button data-action="detail" aria-expanded="false" aria-controls="detail-${r.i}" class="text">Details <span class="chev"></span></button>
    <button data-action="save" class="quiet" aria-pressed="${yes}" aria-label="${yes?'Remove from saved':'Save position'}">${icon('save')}<span>${yes?'Saved':'Save'}</span></button>
    <button data-action="hide" class="quiet" aria-label="${gone?'Restore':'Hide'} position">${icon(gone?'undo':'hide')}<span>${gone?'Restore':'Hide'}</span></button>${link(r.url,'Open position','open')}</div>
    <div id="detail-${r.i}" hidden></div></article>`;
}
function render(){
  const filters=options.filter(o=>o.value),terms=norm($('query').value).split(/\s+/).filter(Boolean);
  const subset=rows.filter(r=>inView(r,view));
  const list=subset.filter(r=>terms.every(t=>r.text.includes(t))&&filters.every(f=>matches(r,f.id,f.value)));
  const sorters={score:(a,b)=>b.overall_score-a.overall_score,newest:(a,b)=>(Date.parse(b.first_seen)||0)-(Date.parse(a.first_seen)||0),soon:(a,b)=>{const key=x=>days(x)===null||days(x)<0?Infinity:days(x);return key(a)-key(b)},country:(a,b)=>a.place.name.localeCompare(b.place.name)};
  list.sort((a,b)=>sorters[$('sort').value](a,b)||sorters.score(a,b));
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.setAttribute('aria-pressed',String(view===b.dataset.view));
    b.querySelector('span').textContent=rows.filter(r=>inView(r,b.dataset.view)).length;
  });
  $('chips').innerHTML=filters.map(f=>`<button data-remove="${f.id}">${esc(f.selectedOptions[0].textContent)} ${icon('close')}</button>`).join('');
  const places=new Set(list.map(r=>r.place.name).filter(n=>n!=='Location unknown')).size;
  $('count').textContent=`${list.length} of ${subset.length} ${subset.length===1?'position':'positions'} · ${places} ${places===1?'country':'countries'} · ${list.filter(r=>r.overall_score>=80).length} scored 80+`;
  $('export').hidden=view!=='hidden'||!hidden.size;
  const filtered=filters.length||terms.length;
  const empty=filtered?'No positions match these filters.':({all:'No visible positions.',new:snapshot.run_id?'No new visible positions in the last search.':'Run a full search to track new positions.',saved:'Save a position to see it here.',hidden:'No hidden positions.'})[view];
  $('cards').innerHTML=list.length?list.map(card).join(''):`<div class="empty"><h3>${empty}</h3><button class="outline" data-action="reset">${filtered?'Clear filters':'View all positions'}</button></div>`;
}
function reset(){ $('filters').reset();$('query').value='';render() }
$('filters').onsubmit=e=>e.preventDefault();$('filters').onchange=render;$('query').oninput=render;$('sort').onchange=render;$('clear').onclick=reset;
$('chips').onclick=e=>{const b=e.target.closest('[data-remove]');if(b){$(b.dataset.remove).value='';render()}};
$('views').onclick=e=>{const b=e.target.closest('[data-view]');if(b){view=b.dataset.view;render()}};
$('cards').onclick=e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action;
  if(action==='reset'){if(!options.some(f=>f.value)&&!$('query').value.trim())view='all';reset();return}
  const article=b.closest('article');const r=rows[+article.dataset.index];
  if(action==='detail'){
    const panel=$('detail-'+r.i);if(!panel.childElementCount)panel.innerHTML=detail(r);
    panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));return;
  }
  if(action==='hide'){toggle(hidden,r.url);render();return}
  if(action==='save'){
    toggle(saved,r.url);
    if(view==='saved')render();else{
      const yes=saved.has(r.url);b.setAttribute('aria-pressed',String(yes));b.setAttribute('aria-label',yes?'Remove from saved':'Save position');b.querySelector('span').textContent=yes?'Saved':'Save';
      document.querySelector('[data-view="saved"] span').textContent=rows.filter(x=>inView(x,'saved')).length;
    }
  }
};
$('export').onclick=()=>{
  const a=document.createElement('a');a.download='blocked.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({domains:[],urls:[...hidden]},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('mobileFilter').onclick=()=>{const show=document.body.classList.toggle('filtersOpen');$('mobileFilter').setAttribute('aria-expanded',String(show));if(show)$('country').focus()};
$('about').onclick=()=>$('info').showModal();$('start').onclick=()=>$('launch').showModal();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function report(schedule){
  const runs=snapshot.runs||[],sources=snapshot.sources||[];
  const group=key=>[...new Set(runs.flatMap(r=>r.stats?.[key]||[]))].join(', ');
  const primary=runs.map(r=>r.model?.match(/\(search: (.+)\)$/)?.[1]).filter(Boolean).join(', ');
  const last=dateLabel(snapshot.searched_at,true);
  $('last').innerHTML=`<span>${window.RADAR_SNAPSHOT?'Offline snapshot · ':''}Last search</span><b>${esc(last)}</b>`;
  const metrics=[['Last search',last],['Search engines',group('search_providers')||(primary?primary+' (configured primary only)':'Not recorded')],['Review engines',group('review_providers')||(snapshot.run_id?.startsWith('snapshot-')?runs.map(r=>r.provider).join(', '):'No review recorded')],['Pages read',runs.reduce((n,r)=>n+(r.stats?.pages_read||0),0)],['Sent for review',runs.reduce((n,r)=>n+(r.stats?.sent_to_ai||0),0)],['New positions',snapshot.new_count??'Not recorded']];
  if(snapshot.failed_providers?.length)metrics.push(['Unavailable',snapshot.failed_providers.join(', ')]);
  $('report').innerHTML=`<p>${esc(schedule.label||'The automatic schedule is set in GitHub Actions.')}</p><dl>${metrics.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p><b>New</b> means first added in the last completed search. Rechecks do not count. Older results without a recorded search engine are marked “Not recorded”.</p><p><b>Verified</b> means the listing passed the automated vacancy checks. Confirm eligibility and deadlines on the original page.</p>${sources.length?`<details><summary>Sources from the latest search (${sources.length})</summary><ol>${sources.map(s=>`<li>${link(s.url,s.title||s.url)} ${esc(s.search_provider||'')}</li>`).join('')}</ol></details>`:''}`;
}
async function load(){
  async function get(file){const res=await fetch(file+'.json',{cache:'no-store'});if(!res.ok)throw Error(file);return res.json()}
  try{
    const [results,sources,schedule]=window.RADAR_SNAPSHOT||await Promise.all([get('results'),get('sources').catch(()=>({})),get('schedule').catch(()=>({}))]);
    snapshot=sources;rows=results.map(prepare);
    for(const id of ['country','school','language','engine','review','model']){
      const values=[...new Set(rows.flatMap(r=>r.facets[id]))].sort((a,b)=>a.localeCompare(b));
      for(const v of values)$(id).add(new Option(v,v));
    }
    report(schedule);render();
  }catch(error){$('count').textContent='Unable to load positions.';$('cards').innerHTML='<div class="empty">Open the standalone preview, or serve this folder with a local web server and check results.json.</div>';console.error(error)}
}
load();
