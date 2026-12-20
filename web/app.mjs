import {activity,intervals,cited,filterRecords,safeHttps,ageHours,readableDelta,validSnapshot} from './model.mjs';
const $=id=>document.getElementById(id);let snapshot,records=[],shown=40,sequence=0;
const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
function link(text,url){const n=el('a',text);const safe=safeHttps(url);if(safe){n.href=safe;n.rel='noreferrer';}return n;}
function citation(c,verb){const row=el('li','','citation');row.append(el('p',c.text));for(const u of c.urls){const safe=safeHttps(u);if(safe)row.append(link('Open cited source',safe),document.createTextNode(' '));}return row;}
function readerControls(index) {
  const nav = el('nav', '', 'reader');
  nav.setAttribute('aria-label', 'Browse matching edits');
  const position = el('span', (index + 1) + ' of ' + latest.length);
  const step = (label, to) => {
    const button = el('button', label, 'secondary');
    button.type = 'button';
    button.disabled = !latest[to];
    button.onclick = () => read(latest[to]);
    return button;
  };
  const back = el('a', 'Back to chart');
  back.href = '#chart';
  nav.append(step('← Newer', index - 1), position, step('Older →', index + 1), back);
  return nav;
}

function updateLead(row) {
  $('lead').hidden = !row;
  if (!row) return;
  $('lead-title').textContent = row.title;
  $('lead-meta').textContent = row.timestamp.slice(0, 16).replace('T', ' ') + ' UTC';
  const marks = el('span', '', 'marks');
  if (row.comparison_available) {
    marks.append(el('span', '+ ' + plural(row.citations_added.length, 'citation'), 'plus'),
      el('span', '− ' + plural(row.citations_removed.length, 'citation'), 'minus'));
  } else {
    marks.append(el('span', 'Comparison unavailable'));
  }
  $('lead-meta').append(marks);
  $('lead-open').onclick = () => read(row);
}

function cardFor(r,index){const card=el('article','','revision');card.id='rev-'+r.revision_id;card.append(el('p',new Date(r.timestamp).toLocaleString('en-CA',{timeZone:'UTC'})+' UTC'+' · '+r.language.toUpperCase()+' Wikipedia','meta'),el('h2',r.title),el('p',r.comment));const badges=el('div','');badges.append(el('span',readableDelta(r.bytes_delta),'badge'),el('span',`${r.citations_added.length} citation${r.citations_added.length===1?'':'s'} added · ${r.citations_removed.length} removed`,'badge'));if(r.reversion)badges.append(el('span',r.reversion,'badge'));card.append(badges);const links=el('p','');links.append(link('Original Wikipedia diff',r.source_url),document.createTextNode(' · '),link('This revision',r.revision_url));card.append(links);const details=el('details','');details.append(el('summary','Read changes and citations'));if(!r.comparison_available)details.append(el('p',r.comparison_note));for(const d of r.changes){const block=el('div','','diff');const before=el('div','','removed'),after=el('div','','added');before.append(el('strong','Removed / before'),el('p',d.before||'(none)'));after.append(el('strong','Added / after'),el('p',d.after||'(none)'));block.append(before,after);details.append(block);if(d.truncated)details.append(el('p','Long change shortened; the original Wikipedia diff has the full text.','small'));}if(r.changes_truncated)details.append(el('p','Showing the first 30 changed blocks. See the original diff for all changes.','small'));if(!r.changes.length&&r.comparison_available)details.append(el('p','No textual difference found between these revisions.'));for(const [name,items]of [['Added citations',r.citations_added],['Removed citations',r.citations_removed]])if(items.length){details.append(el('h3',name));const list=el('ul','');for(const c of items)list.append(citation(c,name));details.append(list);}details.append(el('p','Text is simplified from wikitext. Citation edits can appear as one removal and one addition; tags and matching earlier content are signals, not judgments.','small'));card.append(readerControls(index),details,el('p','First captured '+new Date(r.first_observed_at).toLocaleString()+' · Wikipedia contributors, CC BY-SA','small'));return card;}
let end='',article='',start='',expanded=false,loaded=false,latest=[];
const short=d=>'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(d.slice(5,7))-1]+'\n'+Number(d.slice(-2));
const range=b=>b.start===b.end?b.start:b.start+' to '+b.end;
const plural=(n,unit)=>n.toLocaleString()+' '+unit+(n===1?'':'s');
function bar(row,max,mode,selected) {
  const time=mode==='date',key=time?row.start:row.title;
  const b=el('button','','bar');
  const label=time?range(row):row.title;
  const desc=label+' · '+plural(row.count,'edit')+' · '+row.citations+' with citation changes'+(row.unknown?' · '+row.unknown+' unavailable comparisons':'');
  b.type='button';b.title=desc;b.dataset.key=key;
  b.setAttribute('aria-label',desc);b.setAttribute('aria-pressed',String(selected));
  b.disabled=!row.count&&!selected;
  const track=el('span','','track'),fill=el('span','','fill'),gold=el('span','','gold');
  fill.style.setProperty('--portion',(100*row.count/max)+'%');
  gold.style.setProperty('--share',(100*row.citations/(row.count||1))+'%');
  fill.append(gold);track.append(fill);
  const count=el('strong',String(row.count));
  if(!time&&row.citations)count.append(el('span',' · '+row.citations,'cited'));
  b.append(el('span',time?short(row.start):label,'name'),track,count);
  b.onclick=()=>{
    if(time)start=selected?'':key;else article=selected?'':key;
    shown=40;render();
    const holder=$(time?'timeline':'ranking');
    ([...holder.children].find(x=>x.dataset.key===key)||$('reset')).focus({preventScroll:true});
  };
  return b;
}
function updateLinks(){
  $('copied').textContent='';$('copy-url').hidden=true;
  const p=new URLSearchParams();
  for(const [id,value] of [['topic',$('topic').value],['month',$('month').value],['kind',$('kind').value==='all'?'':$('kind').value],['article',article],['from',start]])if(value)p.set(id,value);
  if(!$('month').value&&(end||start))p.set('end',end||snapshot.checked_at.slice(0,10));
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));
  if(!$('month').value)p.set('end',end||snapshot.checked_at.slice(0,10));
  const base=location.pathname+(p.size?'?'+p:'');
  const query=$('search').value;
  $('share').href=base+(query?'#'+new URLSearchParams({q:query}):'');
  $('share').hidden=false;
}
function appendCards(from){
  for (let i=from; i<Math.min(shown,latest.length); i++) $('results').append(cardFor(latest[i],i));
  $('more').hidden=shown>=latest.length;
}
function read(row){
  const index=latest.indexOf(row);
  if(index<0)return;
  if(index>=shown){const old=shown;shown=index+1;appendCards(old);}
  const card=$('results').children[index];
  card.querySelector('details').open=true;
  card.querySelector('summary').focus({preventScroll:true});
  card.scrollIntoView({block:'start'});
}
function render(){
  if(!loaded)return;
  const bins=intervals($('month').value,end||snapshot.checked_at,records);
  const filtered=filterRecords(records,{topic:$('topic').value,query:$('search').value,kind:$('kind').value});
  if(!bins.some(b=>b.start===start))start='';
  const {series,ranking,result,count,citations,unknown}=activity(filtered,bins,article,start);
  latest=result;
  updateLead(result[0]);
  const chosen=series.find(b=>b.start===start);
  $('chart').hidden=false;
  $('jump').hidden=!count;
  $('jump').textContent='Read matching edits ↓';
  $('headline').textContent=plural(count,'saved edit')+' · '+citations+' with citation changes';
  $('span').textContent=(article||'All matching articles')+' · '+bins[0].start+' to '+bins.at(-1).end+' UTC';
  $('scope').textContent=chosen?range(chosen):plural(ranking.length,'article')+' with matching edits';
  const max=Math.max(1,...series.map(b=>b.count));
  $('timeline').replaceChildren(...series.map(b=>bar(b,max,'date',b.start===start)));
  const days=1+(Date.parse(bins[0].end)-Date.parse(bins[0].start))/86400000;
  $('time-note').textContent='Bar height counts saved edits per '+(days===1?'day':days+' days')+'. Dates mark the first day. The final bar may be partial.'+(unknown?' '+plural(unknown,'selected edit')+' without a comparison.':'');
  const visible=expanded?ranking:ranking.filter((r,i)=>i<5||r.title===article);
  $('ranking').replaceChildren(...visible.map(r=>bar(r,ranking[0].count,'article',r.title===article)));
  $('expand').hidden=ranking.length<=5;
  $('expand').textContent=expanded?'Show fewer articles':'Show all '+ranking.length+' articles';
  $('expand').setAttribute('aria-expanded',String(expanded));
  $('count').textContent=[article,chosen&&range(chosen),plural(count,'matching revision')].filter(Boolean).join(' · ');
  $('read').hidden=!count;
  const example=result.find(cited);
  $('source-edit').hidden=!example;
  $('source-edit').onclick=()=>read(example);
  optionSummary();
  $('results').replaceChildren();appendCards(0);
  if(!count)$('results').append(el('p','No captured revisions match these filters. Try another month or a broader topic.','empty'));
  updateLinks();
}
async function archive(entry){
  const response=await fetch('./data/'+entry.path);
  if(!response.ok)throw Error('Archive request failed.');
  const buf=await response.arrayBuffer();
  if(crypto.subtle){
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf))).map(x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!==entry.sha256)throw Error('Archive verification failed.');
  }
  const body=JSON.parse(new TextDecoder().decode(buf));
  if(body.schema!=='civicrevision.history.v1'||body.month!==entry.month||!Array.isArray(body.records)||body.records.length!==entry.count)throw Error('Invalid archive.');
  return body.records;
}
async function loadMonth(){
  const token=++sequence,month=$('month').value;
  loaded=false;shown=40;
  for(const id of ['chart','more','read','source-edit','share','lead'])$(id).hidden=true;
  $('results').replaceChildren();$('count').textContent='Loading selected edits…';
  try{
    let rows=snapshot.records;
    if(month&&month!=='recent'){
      const entry=snapshot.history.find(x=>x.month===month);
      if(!entry)throw Error('Unknown archive month.');
      rows=await archive(entry);
    }else if(!month){
      // The recent file is capped. Recover any incomplete months before charting.
      const since=intervals('',end||snapshot.checked_at,[])[0].start.slice(0,7);
      const months=snapshot.history.filter(x=>x.month>=since&&x.month<=(end||snapshot.checked_at).slice(0,7));
      rows=(await Promise.all(months.map(entry=>{
        const local=rows.filter(r=>r.timestamp.startsWith(entry.month));
        return local.length===entry.count?local:archive(entry);
      }))).flat();
    }
    if(token!==sequence)return;
    records=[...rows].sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.revision_id-a.revision_id);
    loaded=true;render();
  }catch(e){
    if(token!==sequence)return;
    loaded=false;records=[];
    $('count').textContent=e.message+' Reload or choose the latest saved edits.';
  }
}
async function init(){try{const response=await fetch('./data/snapshot.json');if(!response.ok)throw Error('Snapshot unavailable');snapshot=await response.json();if(!validSnapshot(snapshot))throw Error('Invalid snapshot');$('status').textContent=`Last checked ${snapshot.checked_at.slice(0,16).replace('T',' ')+' UTC'} · ${snapshot.coverage.length} watched articles · ${snapshot.total_retained.toLocaleString()} retained revisions`+(ageHours(snapshot.checked_at)>18?' This capture is older than expected; current edits may be missing.':'');$('month').options[1].textContent='Latest '+snapshot.records.length+' saved edits';for(const topic of snapshot.topics){$('topic').append(new Option(topic.label,topic.id));const li=el('li','');li.append(link(topic.label,location.origin+location.pathname+'data/feeds/'+topic.id+'.xml'));$('feeds').append(li);}for(const entry of snapshot.history)$('month').append(new Option(entry.month+' · '+entry.count+' revisions',entry.month));for(const c of snapshot.coverage){const li=el('li',`${c.title}: ${c.revisions_returned} revisions returned, ${c.oldest_returned_at.slice(0,10)} to ${c.latest_revision_at.slice(0,10)}${c.window_gap?' — collection gap: new window does not overlap prior observations':''}`);$('coverage').append(li);}const p=new URLSearchParams(location.search);
for(const id of ['topic','month','kind'])if([...$(id).options].some(x=>x.value===p.get(id)))$(id).value=p.get(id);
const last=p.get('end')||'';
if(!$('month').value&&/^\d{4}-\d{2}-\d{2}$/.test(last)&&Number.isFinite(Date.parse(last))&&new Date(last).toISOString().slice(0,10)===last&&last<=snapshot.checked_at.slice(0,10)&&last>=snapshot.history.at(-1)?.month){
  end=last;
  $('month').options[0].textContent='12 weeks to '+end;
}
if(matchMedia('(max-width:650px)').matches&&!location.search)$('options').open=false;
article=p.get('article')||'';start=p.get('from')||'';
$('search').value=new URLSearchParams(location.hash.slice(1)).get('q')||'';
await loadMonth();
}catch(e){$('status').textContent='The published capture could not be loaded. Please retry later.';$('count').textContent='No data loaded.';}}
function clearSelection(){article='';start='';expanded=false;shown=40;}
for(const id of ['topic','kind'])$(id).onchange=()=>{clearSelection();render();};
$('search').oninput=()=>{clearSelection();render();};
function unpin(){end='';$('month').options[0].textContent='Last 12 weeks';}
$('month').onchange=()=>{unpin();clearSelection();loadMonth();};
$('reset').onclick=()=>{
  $('month').value=$('topic').value=$('search').value='';
  $('kind').value='all';unpin();clearSelection();loadMonth();
};
$('more').onclick=()=>{const old=shown;shown+=40;appendCards(old);$('results').children[old]?.querySelector('a')?.focus();};
$('expand').onclick=()=>{expanded=!expanded;render();};
$('read').onclick=()=>read(latest[0]);
function optionSummary(){
  $('options').querySelector('summary').textContent='Dates, topic and search'+($('options').open?'':' · '+[$('month').selectedOptions[0].textContent,$('topic').value&&$('topic').selectedOptions[0].textContent,$('kind').value!=='all'&&$('kind').selectedOptions[0].textContent,$('search').value].filter(Boolean).join(' · '));
}
$('options').ontoggle=optionSummary;
$('share').onclick=e=>{
  // Keep entered text off the server and out of the address bar until explicitly shared.
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const url=$('share').href;
  const fallback=()=>{const box=$('copy-url');box.hidden=false;box.value=url;box.select();};
  if(!navigator.clipboard)return fallback();
  navigator.clipboard.writeText(url).then(()=>{$('copied').textContent='Link copied';},fallback);
};
init();
