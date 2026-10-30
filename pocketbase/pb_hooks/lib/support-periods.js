// Inclusive dates. Existing administrative rows always win; only uncovered dates are inserted.
const day=86400000;
function stamp(s){return Date.parse(s.slice(0,10)+'T00:00:00Z');}
function date(n){return new Date(n).toISOString().slice(0,10);}
function missingRanges(wanted,existing){
 const covered=existing.map(p=>[stamp(p.start_date),p.end_date?stamp(p.end_date):Infinity]).filter(r=>Number.isFinite(r[0])&&r[1]>=r[0]);
 const inserted=[],result=[];
 for(const period of wanted){
  let parts=[[stamp(period.start_date),period.end_date?stamp(period.end_date):Infinity]];
  for(const range of covered.concat(inserted)){
   const next=[];for(const part of parts){if(range[1]<part[0]||range[0]>part[1])next.push(part);else{if(range[0]>part[0])next.push([part[0],range[0]-day]);if(range[1]<part[1])next.push([range[1]+day,part[1]]);}}parts=next;
  }
  for(const part of parts){inserted.push(part);result.push({start_date:date(part[0]),end_date:part[1]===Infinity?null:date(part[1])});}
 }
 return result;
}
function key(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function match(rows,entry){
 const bound=rows.filter(p=>p.getString('support_roster_key')===entry.key);if(bound.length)return bound;
 const names=entry.aliases.map(key);return rows.filter(p=>p.getString('tavern_character')===entry.key||[p.getString('display_name'),p.getString('character_name')].some(n=>names.indexOf(key(n))>=0));
}
module.exports={missingRanges,key,match};
