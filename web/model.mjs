export function filterRecords(records,{topic='',query='',kind='all'}={}){const q=query.trim().toLocaleLowerCase();return records.filter(r=>(!topic||r.topics.includes(topic))&&(!q||[r.title,r.comment,...r.citations_added.map(c=>c.text),...r.citations_removed.map(c=>c.text)].join(' ').toLocaleLowerCase().includes(q))&&(kind!=='citations'||r.citations_added.length+r.citations_removed.length>0)&&(kind!=='reversions'||Boolean(r.reversion)));}
export function safeHttps(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function ageHours(iso,now=Date.now()){const n=Date.parse(iso);return Number.isFinite(n)?Math.max(0,(now-n)/3600000):Infinity;}
export function readableDelta(n){return n===null?'Size comparison unavailable':`${n>=0?'+':''}${n.toLocaleString()} bytes`;}
export function validSnapshot(s){return s?.schema==='civicrevision.v1'&&Array.isArray(s.records)&&Array.isArray(s.topics)&&Array.isArray(s.history)&&Number.isFinite(Date.parse(s.checked_at));}

// The time axis, archive month and labels all use the revision's UTC date.
const day = 86400000;
const midnight = iso => Date.parse(iso.slice(0,10)+'T00:00:00Z');
const date = n => new Date(n).toISOString().slice(0,10);
export const cited = r => Boolean(r.citations_added.length || r.citations_removed.length);
export function intervals(period, checked, rows) {
  let end=midnight(checked), start=end-83*day, step=7;
  if(period==='recent' && rows.length){
    const times=rows.map(r=>midnight(r.timestamp));
    start=Math.min(...times);end=Math.max(...times);
    step=Math.ceil(((end-start)/day+1)/12);
  }else if(/^\d{4}-\d{2}$/.test(period)){
    start=midnight(period+'-01');
    const next=new Date(start);
    next.setUTCMonth(next.getUTCMonth()+1);
    end=Math.min(end,next.getTime()-day);
    step=3; // Keep month boundaries stable as more dates arrive.
  }
  const bins=[];
  for(let t=start;t<=end;t+=step*day) bins.push({start:date(t),end:date(Math.min(end,t+(step-1)*day))});
  return bins;
}
export const inBin=(r,b)=>r.timestamp.slice(0,10)>=b.start && r.timestamp.slice(0,10)<=b.end;
function totals(rows){
  return {count:rows.length,citations:rows.filter(cited).length,unknown:rows.filter(r=>!r.comparison_available&&!cited(r)).length};
}
// Keep the alternatives visible on each axis while narrowing the other one.
export function activity(rows,bins,title='',start=''){
  const period=rows.filter(r=>bins.some(b=>inBin(r,b)));
  const selected=bins.find(b=>b.start===start);
  const timed=selected?period.filter(r=>inBin(r,selected)):period;
  const byTitle=r=>!title||r.title===title;
  const articles=new Map();
  for(const row of timed){
    if(!articles.has(row.title)) articles.set(row.title,[]);
    articles.get(row.title).push(row);
  }
  const ranking=Array.from(articles,([title,list])=>({title,...totals(list)}))
    .sort((a,b)=>b.count-a.count||a.title.localeCompare(b.title));
  const series=period.filter(byTitle);
  const result=timed.filter(byTitle);
  return {ranking,series:bins.map(b=>({...b,...totals(series.filter(r=>inBin(r,b)))})),result,...totals(result)};
}
