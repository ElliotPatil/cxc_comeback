const SOURCES = [
  { name: 'CBSE Examination', url: 'https://www.cbse.gov.in/cbsenew/examination_circular.html' },
  { name: 'CBSE', url: 'https://www.cbse.gov.in/cbsenew/cbse.html' },
  { name: 'CBSE Academic', url: 'https://cbseacademic.nic.in/circulars.html' },
  { name: 'NCERT', url: 'https://www.ncert.nic.in/announcements.php?ln=en' }
];
const RELEVANT = /exam|board|date sheet|datesheet|sample paper|question bank|marking scheme|marks bifurcation|curriculum|syllabus|assessment|textbook|ncert|class\s*(x|10)|class-?x|secondary|practical/i;
const CLASS10 = /class\s*(x|10)|class-?x|secondary|board exam|date sheet|datesheet|sample paper|question bank|marking scheme|marks bifurcation|curriculum|syllabus|assessment|textbook|internal assessment|practical examination/i;
const strip = s => s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,String.fromCharCode(34)).replace(/&#39;|&apos;/gi,String.fromCharCode(39)).replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim();
function parsePage(html, source, base) {
 const items=[];
 const anchors=html.match(/<a\b[^>]*href\s*=\s*[\"'][^\"']+[\"'][^>]*>[\s\S]*?<\/a>/gi)||[];
 for (const a of anchors) {
  const href=(a.match(/href\s*=\s*[\"']([^\"']+)[\"']/i)||[])[1];
  const title=strip(a);
  if(!href||title.length<16||title.length>260||!RELEVANT.test(title)) continue;
  let url; try { url=new URL(href,base).href; } catch { continue; }
  const host=new URL(url).hostname;
  if(!['cbse.gov.in','cbseacademic.nic.in','ncert.nic.in'].some(h=>host===h||host.endsWith('.'+h))) continue;
  const pos=html.indexOf(a);
  const context=strip(html.slice(Math.max(0,pos-700),Math.min(html.length,pos+a.length+400)));
  const dateMatch=context.match(/\b(\d{1,2}[\/-][A-Za-z0-9]{1,3}[\/-]\d{2,4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})\b/);
  const yearEvidence=/2026/.test(title+' '+href) || (dateMatch && /2026/.test(dateMatch[0])) || /2026\\s*[-–/]\\s*27/.test(context.slice(0,Math.min(context.length,500)));
  if(!yearEvidence) continue;
  const searchable=title+' '+context+' '+url;
  const important=CLASS10.test(searchable);
  const id=source.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Buffer.from(url).toString('base64').replace(/[^a-z0-9]/gi,'').slice(0,24);
  items.push({id,source,title,url,year:2026,date:dateMatch?dateMatch[0]:'2026',important,summary:important?'Potentially relevant to Class 10 board preparation. Check the official notice for exact applicability and instructions.':'Official update from '+source+'. Open the notice to check whether it applies to students.'});
 }
 return items;
}
module.exports = async function handler(req,res) {
 res.setHeader('Cache-Control','s-maxage=900, stale-while-revalidate=3600');
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 const results=await Promise.all(SOURCES.map(async source=>{
  try { const r=await fetch(source.url,{headers:{'User-Agent':'C10C-Newsroom/1.0'}}); if(!r.ok) throw new Error('HTTP '+r.status); return parsePage(await r.text(),source.name,source.url); }
  catch(e) { return []; }
 }));
 const unique=new Map(); for(const item of results.flat()) if(!unique.has(item.url)) unique.set(item.url,item);
 const items=[...unique.values()].sort((a,b)=>Number(b.important)-Number(a.important));
 return res.status(200).json({checkedAt:new Date().toISOString(),items,sourcesChecked:SOURCES.length});
}