const DAY=86400000;
function dateKey(v){
 if(v && typeof v.toISODate==='function') v=v.toISODate();
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
 const n=Date.parse(v+'T00:00:00Z');
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===v?v:null;
}
function propertyDateKey(value){
 // YAML parsers may return a native Date, even when the property contains a plain ISO date.
 if(Object.prototype.toString.call(value)==='[object Date]'){
  const time=Date.prototype.getTime.call(value);
  return Number.isFinite(time)?dateKey(Date.prototype.toISOString.call(value).slice(0,10)):null;
 }
 return dateKey(value);
}
function noteFrontmatter(text){
 return text.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
}
function dateFormatSetting(value){
 if(value===undefined||value===null)return {format:locale==='ru-RU'?'DD.MM.YYYY':'YYYY-MM-DD',warning:null};
 const m=typeof value==='string'&&value.match(/^(DD|MM|YYYY)([.:\/-])(DD|MM|YYYY)\2(DD|MM|YYYY)$/);
 if(m&&new Set([m[1],m[3],m[4]]).size===3)return {format:value,warning:null};
 return {format:'YYYY-MM-DD',warning:t('dateFormatWarning')};
}
function displayDate(iso,format){
 if(!dateKey(iso))return '—';
 const parts={YYYY:iso.slice(0,4),MM:iso.slice(5,7),DD:iso.slice(8,10)};
 return format.replace(/YYYY|MM|DD/g,token=>parts[token]);
}
const ordinal=k=>Date.parse(k+'T00:00:00Z')/DAY;
const key=n=>new Date(n*DAY).toISOString().slice(0,10);
function localToday(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function journalRow(row,type){
 // Dataview's typed fields may be arrays or include metadata from multiple lines.
 // The first physical line is the habit record; never silently pick from arrays.
 if(typeof row.text!=='string')return row;
 const line=row.text.split(/\r?\n/,1)[0];
 const dates=[...line.matchAll(/\[\s*date\s*::\s*([^\]]*?)\s*\]/g)];
 const values=[...line.matchAll(/\[\s*value\s*::\s*([^\]]*?)\s*\]/g)];
 if(!dates.length&&!values.length)return {...row,date:undefined,value:undefined};
 const date=dates.length===1?dates[0][1].trim():null;
 let value=values.length===1?values[0][1].trim():undefined;
 if(type==='boolean'){if(value==='true')value=true;else if(value==='false')value=false;}
 else if(type==='number'&&typeof value==='string'&&/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)&&Number.isFinite(Number(value)))value=Number(value);
 return {...row,date,value};
}
function dateDiagnostic(value){
 if(value==null)return t('missingDate');
 const raw=typeof value==='string'?value:String(value);
 return JSON.stringify(raw.replace(/[^\x20-\x7E]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
}
function normalize(p,today){
 const errors=[],warn=[],str=x=>typeof x==='string'&&x.trim().length>0;
 for(const f of ['habit_id','habit_name']) if(!str(p[f])) errors.push(t('requiredField',{field:f}));
 if(!['boolean','number'].includes(p.habit_type)) errors.push(t('habitTypeInvalid'));
 const start=propertyDateKey(p.start_date);
 if(!start) errors.push(t('startInvalid'));
 if(!Number.isSafeInteger(p.order)) errors.push(t('orderInvalid'));
 if(p.habit_type==='number'&&!str(p.unit)) errors.push(t('unitRequired'));
 const category=categoryName(p.category);
 if(p.category!=null&&typeof p.category!=='string')warn.push(t('categoryInvalid'));
 const schedule=habitSchedule(p,start);
 if(schedule.mode==='event'&&p.count_no_event!=null&&typeof p.count_no_event!=='boolean'){
  warn.push(t('countNoEventInvalid'));
 }
 const values=new Map();
 const rows=Array.from(p.file.lists||[],row=>journalRow(row,p.habit_type));
 // Repeated binary dates are visible warnings; valid values combine with OR.
 if(p.habit_type==='boolean'){
  const occurrences=new Map();
  for(const row of rows){
   const d=dateKey(row.date);if(!d)continue;
   if(!occurrences.has(d))occurrences.set(d,[]);
   occurrences.get(d).push(Number.isInteger(row.line)?row.line+1:'?');
  }
  for(const [d,lines] of occurrences)if(lines.length>1){
   warn.push(t('duplicateWarning',{date:d,count:lines.length,lines:lines.join(', ')}));
  }
 }
 if(!errors.length) for(const row of rows){
  if(row.date===undefined&&row.value===undefined) continue;
  const label=t('lineLabel',{line:(row.line??0)+1}),d=dateKey(row.date),v=row.value;
  if(!d){warn.push(t('invalidDate',{label,date:dateDiagnostic(row.date)}));continue;}
  if(p.habit_type==='boolean'?typeof v!=='boolean':typeof v!=='number'||!Number.isFinite(v)||v<0){warn.push(t('invalidValue',{label}));continue;}
  if(d<start){warn.push(t('beforeStart',{label}));continue;}
  if(d>today){warn.push(t('futureRecord',{label}));continue;}
  const old=values.get(d);
  const next=p.habit_type==='boolean'?Boolean(old||v):(old??0)+v;
  if(typeof next==='number'&&!Number.isFinite(next)){warn.push(t('sumOverflowLine',{label}));continue;}
  values.set(d,next);
 }
 return {p,start,values,errors,warn,category,schedule};
}
const done=v=>v===true||(typeof v==='number'&&v>0);
function state(h,d,today){if(d<h.start)return 'before';if(d>today)return 'future';if(!h.values.has(d))return d===today?'pending':'miss';return done(h.values.get(d))?'done':'miss';}
function statistics(h,today,month){
 const s={current:0,misses:0,max:0,total:0,month:0,year:0,sum:0,monthSum:0};
 const year=month.slice(0,4);
 if(!h.start||h.start>today)return s;
 let run=0;
 for(let n=ordinal(h.start);n<=ordinal(today);n++){
  const d=key(n),v=h.values.get(d);
  if(done(v)){
   run++;
   s.total++;
   if(d.startsWith(month))s.month++;
   if(d.startsWith(year))s.year++;
  }else run=0;
  s.max=Math.max(s.max,run);
  if(typeof v==='number'){s.sum+=v;if(d.startsWith(month))s.monthSum+=v;}
 }
 let end=ordinal(today)-(h.values.has(today)?0:1);
 for(let n=end;n>=ordinal(h.start)&&done(h.values.get(key(n)));n--)s.current++;
 // Only completed days contribute to the miss streak, even if today is explicitly zero.
 if(!done(h.values.get(today)))for(let n=ordinal(today)-1;n>=ordinal(h.start)&&!done(h.values.get(key(n)));n--)s.misses++;
 return s;
}
function monthDays(month){const first=ordinal(month+'-01'),d=new Date(first*DAY);d.setUTCMonth(d.getUTCMonth()+1,0);return Array.from({length:d.getUTCDate()},(_,i)=>key(first+i));}
function monthCutoff(today,month){
 const last=monthDays(month).at(-1);
 return last<today?last:today;
}
function calendarStatistics(h,today,month){
 const cutoff=monthCutoff(today,month);
 const stats=statistics(h,cutoff,month);
 stats.monthMisses=0;
 for(const date of monthDays(month)){
  if(date>cutoff)break;
  if(state(h,date,today)==='miss')stats.monthMisses++;
 }
 return stats;
}
function series(h,today,month,mode){
 let sum=0;
 return monthDays(month).map(d=>{
  const v=h.values.get(d);if(d<h.start||d>today||v===undefined)return {d,v:null};
  if(mode==='cumulative'){
   // Sum includes all earlier observations in the selected month, including before a gap.
   sum=0;for(const [k,x]of h.values)if(k.startsWith(month)&&k<=d)sum+=x;
   return {d,v:sum};
  }
  if(mode==='average'){let total=0;for(let i=0;i<7;i++)total+=h.values.get(key(ordinal(d)-i))??0;return {d,v:total/7};}
  return {d,v};
 });
}
function monthRange(habits,today){
 const max=today.slice(0,7);let min=max;
 for(const habit of habits){if(habit.errors.length||habit.schedule?.error||!habit.start)continue;const start=habit.start.slice(0,7);if(start<min)min=start;}
 return {min,max};
}
function boundedMonth(month,range){
 if(typeof month!=='string'||!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month))return range.max;
 return month<range.min?range.min:month>range.max?range.max:month;
}
function compare(a,b){return a.p.order-b.p.order||a.p.habit_name.localeCompare(b.p.habit_name,locale)||a.p.file.path.localeCompare(b.p.file.path);}

const categoryName=value=>typeof value==='string'?value.trim().normalize('NFC'):'';
const categoryKey=value=>categoryName(value).toLowerCase();
function categoryGroups(habits,order){
 const groups=new Map();
 // Pick spelling independently of the current display language and habit order.
 const byPath=[...habits].sort((a,b)=>a.p.file.path<b.p.file.path?-1:a.p.file.path>b.p.file.path?1:0);
 for(const habit of byPath){
  const id=categoryKey(habit.category);
  if(!groups.has(id))groups.set(id,{id,name:habit.category,habits:[]});
  groups.get(id).habits.push(habit);
 }
 const ordered=[];
 for(const value of order){
  const id=categoryKey(value),group=groups.get(id);
  if(!id||!group)continue;
  ordered.push({...group,name:categoryName(value)});
  groups.delete(id);
 }
 const uncategorized=groups.get('');
 groups.delete('');
 ordered.push(...[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,locale)||a.id.localeCompare(b.id)));
 if(uncategorized)ordered.push(uncategorized);
 return ordered;
}

const weekdayOf=day=>new Date(day*DAY).getUTCDay();
function weekOffset(day,firstWeekday=1){
 return (weekdayOf(day)-firstWeekday+7)%7;
}
function weekStart(day,firstWeekday=1){
 return day-weekOffset(day,firstWeekday);
}
function habitSchedule(p,start){
 const mode=p.schedule??'daily';
 const error=message=>({mode,error:message});
 if(mode==='daily')return {mode};
 if(mode==='event')return p.habit_type==='boolean'?{mode}:error(t('eventBooleanOnly'));
 if(mode!=='period')return error(t('scheduleInvalid'));
 const unit=p.period_unit;
 if(unit!=='day'&&unit!=='week')return error(t('periodUnitInvalid'));
 const length=p.period_length;
 const days=unit==='week'?length*7:length;
 // Keep the entire period within a range practical to display and navigate.
 if(!Number.isSafeInteger(length)||length<1||days>366)return error(t('periodLengthInvalid'));
 const target=p.target;
 if(typeof target!=='number'||!Number.isFinite(target)||target<=0)return error(t('periodTargetInvalid'));
 if(p.habit_type==='boolean'){
  if(!Number.isInteger(target))return error(t('periodTargetWhole'));
  if(target>days)return error(t('periodTargetExceedsDays',{
   target:quantityWithWord(target,'dayWord'),
   duration:quantityWithWord(days,'dayWord'),
   maximum:quantityWithWord(days,'dayGenitive')
  }));
 }
 const anchorValue=p.period_anchor;
 const hasAnchor=anchorValue!=null&&(typeof anchorValue!=='string'||anchorValue.trim()!=='');
 const anchorDate=propertyDateKey(anchorValue);
 if(hasAnchor&&(!anchorDate||(unit==='week'&&weekdayOf(ordinal(anchorDate))>1)))return error(t('periodAnchorInvalid'));
 if(!hasAnchor&&unit==='week'&&length>1)return error(t('periodAnchorRequired'));
 let anchor=null;
 if(anchorDate)anchor=ordinal(anchorDate);
 else if(start)anchor=unit==='week'?weekStart(ordinal(start)):ordinal(start);
 return {mode,unit,length,days,target,anchor};
}
function sameSchedule(a,b){
 return a.mode===b.mode&&a.unit===b.unit&&a.length===b.length&&a.days===b.days&&a.target===b.target&&a.anchor===b.anchor&&!a.error&&!b.error;
}
function eventStatistics(h,today,month,firstWeekday=1){
 const end=monthCutoff(today,month);
 const week=key(weekStart(ordinal(end),firstWeekday));
 const year=end.slice(0,4)+'-01-01';
 const counts={week:0,month:0,year:0,total:0,noEvent:0,weekStart:week,end};
 for(const [date,value] of h.values){
  if(date<h.start||date>end)continue;
  if(value===false&&date.startsWith(month))counts.noEvent++;
  if(value!==true)continue;
  counts.total++;
  if(date>=week)counts.week++;
  if(date.startsWith(month))counts.month++;
  if(date>=year)counts.year++;
 }
 return counts;
}

function periodIndex(schedule,day){
 return Math.floor((day-schedule.anchor)/schedule.days);
}
function periodBounds(schedule,index){
 const first=schedule.anchor+index*schedule.days;
 return {first,last:first+schedule.days-1};
}
function targetReached(amount,target){
 // Addition of decimal journal values can undershoot by a few representable steps.
 return amount>=target||(amount>0&&target-amount<=Number.EPSILON*2*target);
}
function periodReport(h,today,month){
 const schedule=h.schedule;
 const start=ordinal(h.start),now=ordinal(today);
 const firstIndex=periodIndex(schedule,start);
 const currentIndex=periodIndex(schedule,now);
 const cutoff=monthCutoff(today,month);
 const cutoffDay=ordinal(cutoff);
 const cutoffIndex=periodIndex(schedule,cutoffDay);
 const closedThrough=Math.min(cutoffDay,now-1);
 const totals=new Map();
 let cutoffAmount=0;
 for(const [date,value] of h.values){
  if(date<h.start||date>today)continue;
  const index=periodIndex(schedule,ordinal(date));
  const amount=h.p.habit_type==='boolean'?Number(value===true):value;
  totals.set(index,(totals.get(index)??0)+amount);
  if(index===cutoffIndex&&date<=cutoff)cutoffAmount+=amount;
 }
 function describe(index,asOfMonth=false){
  const {first,last}=periodBounds(schedule,index);
  const amount=asOfMonth&&index===cutoffIndex?cutoffAmount:totals.get(index)??0;
  const lastDay=asOfMonth?cutoffDay:now;
  const closedDay=asOfMonth?closedThrough:now-1;
  const reached=targetReached(amount,schedule.target);
  return {
   index,first:key(first),last:key(last),amount,reached,
   partial:first<start, future:first>lastDay, complete:last<=closedDay,
   remaining:reached?0:schedule.target-amount
  };
 }
 const current=start<=now?describe(currentIndex):null;
 const firstFull=firstIndex+Number(periodBounds(schedule,firstIndex).first<start);
 const lastFull=currentIndex-Number(!current?.reached);
 const lastClosed=cutoffIndex-Number(periodBounds(schedule,cutoffIndex).last>closedThrough);
 const firstInMonth=Math.max(firstFull,periodIndex(schedule,ordinal(month+'-01')));
 const firstInYear=periodIndex(schedule,ordinal(month.slice(0,4)+'-01-01'));
 const closed={month:0,monthMisses:0,year:0,total:0,max:0};
 let streak=0,misses=0,max=0,previous=null;
 for(const index of [...totals.keys()].sort((a,b)=>a-b)){
  if(index<firstFull||index>lastFull||!targetReached(totals.get(index),schedule.target))continue;
  streak=previous===index-1?streak+1:1;
  max=Math.max(max,streak);
  if(index<=lastClosed){
   closed.total++;
   if(index>=firstInMonth)closed.month++;
   if(index>=firstInYear)closed.year++;
   closed.max=Math.max(closed.max,streak);
  }
  previous=index;
 }
 if(lastFull<firstFull)streak=0;
 else if(previous!==lastFull){
  misses=lastFull-(previous??firstFull-1);
  streak=0;
 }
 closed.monthMisses=Math.max(0,lastClosed-firstInMonth+1)-closed.month;
 const days=monthDays(month);
 const firstVisible=Math.max(firstIndex,periodIndex(schedule,ordinal(days[0])));
 const lastVisible=periodIndex(schedule,ordinal(days.at(-1)));
 const visible=[];
 for(let index=firstVisible;index<=lastVisible;index++)visible.push(describe(index,true));
 return {current,visible,streak,misses,max,closed};
}
