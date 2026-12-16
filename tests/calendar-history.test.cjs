const assert=require('node:assert/strict');
const {test}=require('node:test');
const {createRuntime}=require('../scripts/runtime.cjs');
const {mount,walk}=require('./helpers.cjs');
const core=createRuntime('en');
const month='2026-11';
const week={schedule:'period',period_unit:'week',period_length:1,target:1};

function page(name,settings={},journal={}){
 return {
  habit_id:name.toLowerCase(),habit_name:name,habit_type:'boolean',start_date:'2025-12-22',order:1,
  file:{name,path:'Habit Dashboard/Habits/'+name+'.md',folder:'Habit Dashboard/Habits',
   lists:Object.entries(journal).map(([date,value],line)=>({date,value,line}))},
  ...settings
 };
}
function card(root,name){
 return walk(root).find(n=>n.tag==='article'&&walk(n).some(child=>child.tag==='a'&&child.textContent===name));
}
function stats(root,name){
 const nodes=walk(card(root,name)).filter(x=>x.tag==='dt'||x.tag==='dd');
 const pairs=[];
 for(let i=0;i<nodes.length;i+=2)pairs.push([nodes[i].textContent,nodes[i+1].textContent]);
 return pairs;
}

test('historical daily totals and record streak stop at the selected month across New Year',()=>{
 const today='2026-01-03';
 const habit=core.normalize(page('Walk',{start_date:'2025-12-29'},{
  '2025-12-29':false,'2025-12-30':true,'2025-12-31':true,'2026-01-01':true,'2026-01-03':true
 }),today);
 const december=core.calendarStatistics(habit,today,'2025-12');
 const january=core.calendarStatistics(habit,today,'2026-01');
 assert.deepEqual([december.month,december.monthMisses,december.year,december.total,december.max],[2,1,2,2,2]);
 assert.deepEqual([january.month,january.monthMisses,january.year,january.total,january.max],[2,1,2,4,3]);
});

test('daily month counts include leap day and ignore pre-start dates and unmarked today',()=>{
 const today='2024-03-02';
 const habit=core.normalize(page('Walk',{start_date:'2024-02-28'},{'2024-02-29':true}),today);
 const february=core.calendarStatistics(habit,today,'2024-02');
 const march=core.calendarStatistics(habit,today,'2024-03');
 assert.deepEqual([february.month,february.monthMisses],[1,1]);
 assert.deepEqual([march.month,march.monthMisses],[0,1]);
 assert.equal(core.monthCutoff(today,'2024-02'),'2024-02-29');
});

test('period totals use full closed periods, their end date, and the historical streak cutoff',()=>{
 const today='2026-01-13';
 const habit=core.normalize(page('Sport',week,{
  '2025-12-22':true,'2025-12-30':true,'2026-01-02':true,'2026-01-05':true,'2026-01-12':true
 }),today);
 const dec=core.periodReport(habit,today,'2025-12');
 const jan=core.periodReport(habit,today,'2026-01');
 assert.deepEqual(dec.closed,{month:1,monthMisses:0,year:1,total:1,max:1});
 assert.deepEqual(jan.closed,{month:2,monthMisses:0,year:2,total:3,max:3});
 assert.equal(jan.streak,4);
 assert.equal(jan.current.reached,true);
 const straddler=dec.visible.at(-1);
 assert.deepEqual([straddler.first,straddler.last,straddler.amount,straddler.complete],['2025-12-29','2026-01-04',1,false]);
});

test('historical period misses exclude the partial first period and an open period on its final day',()=>{
 const today='2026-01-11';
 const habit=core.normalize(page('Sport',{...week,start_date:'2025-12-27'},{'2025-12-27':true}),today);
 const dec=core.periodReport(habit,today,'2025-12');
 const jan=core.periodReport(habit,today,'2026-01');
 assert.deepEqual(dec.closed,{month:0,monthMisses:0,year:0,total:0,max:0});
 assert.deepEqual(jan.closed,{month:0,monthMisses:1,year:0,total:0,max:0});
 assert.equal(jan.current.last,today);
 assert.equal(jan.current.complete,false);
});

test('Sunday week increases the current event count while blank and duplicate dates retain their meaning',()=>{
 const today='2026-11-09';
 const source=page('Meet',{schedule:'event'},{
  '2025-12-31':true,'2026-10-30':true,'2026-10-31':false,
  '2026-11-06':false,'2026-11-08':true,'2026-11-09':true
 });
 source.file.lists.push({date:'2026-11-08',value:false,line:19});
 source.file.lists.push({date:'2026-11-06',value:false,line:20});
 const habit=core.normalize(source,today);
 const mon=core.eventStatistics(habit,today,month);
 const sun=core.eventStatistics(habit,today,month,0);
 assert.deepEqual([mon.week,sun.week,sun.month,sun.noEvent,sun.year,sun.total],[1,2,2,1,3,4]);
 const october=core.eventStatistics(habit,today,'2026-10',0);
 assert.deepEqual([october.month,october.noEvent,october.year,october.total],[1,1,1,2]);
});

test('all grids shift to Sunday while existing Monday periods and explicit Sunday anchors stay fixed',()=>{
 const habits=[
  page('Daily'),
  page('Monday sport',week,{'2026-11-02':true}),
  page('Sunday sport',{...week,period_anchor:'2026-11-01'}),
  page('Event',{schedule:'event'})
 ];
 for(const [preference,header,offset] of [[undefined,'Mon',6],['sunday','Sun',0]]){
  const root=mount(habits,{week_start:preference},{packageLanguage:'en'});
  for(const name of habits.map(h=>h.habit_name)){
   const calendar=walk(card(root,name)).find(n=>n.className?.startsWith('hd-calendar'));
   assert.equal(calendar.children[0].textContent,header);
   const period=name.endsWith('sport');
   const first=calendar.children[(period?8:7)+offset];
   const day=period?first.children[0]:first;
   assert.equal(day.attrs['data-hd-date'],'2026-11-01');
  }
  const mondayCard=card(root,'Monday sport');
  const monday=walk(mondayCard).find(x=>x.attrs['data-hd-date']==='2026-11-02');
  assert.match(monday.title,/2026-11-02 — 2026-11-08/);
  const summary=walk(mondayCard).find(x=>x.className==='hd-week-result'&&x.textContent==='1/1');
  assert.equal(summary.title,'2026-11-02 — 2026-11-08');
  const sunday=walk(card(root,'Sunday sport')).find(x=>x.attrs['data-hd-date']==='2026-11-01');
  assert.match(sunday.title,/2026-11-01 — 2026-11-07/);
 }
});

test('current and past cards use consistent rows and hide progress and live counters in history',()=>{
 const habits=[
  page('Walk',{}, {'2026-10-31':true,'2026-11-01':true}),
  page('Sport',week,{'2026-10-26':true,'2026-11-02':true}),
  page('Event',{schedule:'event',count_no_event:true},{'2026-10-29':false,'2026-10-30':true,'2026-11-02':false,'2026-11-03':true})
 ];
 const root=mount(habits,{week_start:'sunday'},{packageLanguage:'en'});
 const labels=name=>stats(root,name).map(row=>row[0]);
 const live=['Start','Current streak','Current misses','Longest streak','Done in month','Not done in month','Year','Total'];
 const past=live.filter(x=>!['Current streak','Current misses'].includes(x));
 assert.deepEqual(labels('Walk'),live);
 assert.deepEqual(labels('Sport'),live);
 assert.ok(walk(card(root,'Sport')).some(x=>x.tag==='progress'));
 assert.deepEqual(labels('Event'),['Start','This week','Event days in month','Marked “No event”','Year','Total']);
 const previous=walk(root).find(x=>x.tag==='button'&&x.textContent==='← Previous');
 previous.onclick();
 assert.equal(root.__habitDashboardMonth,'2026-10');
 assert.deepEqual(labels('Walk'),past);
 assert.deepEqual(labels('Sport'),past);
 assert.equal(walk(card(root,'Sport')).some(x=>x.tag==='progress'),false);
 assert.ok(walk(card(root,'Sport')).filter(x=>x.className==='hd-week-result').every(n=>!n.title?.includes('2026-11')));
 assert.deepEqual(stats(root,'Event'),[
  ['Start','2025-12-22'],['Event days in month','1 day'],['Marked “No event”','1 day'],['Year','1 day'],['Total','1 day']
 ]);
});

test('event absence is opt-in and invalid week settings fall back to Monday',()=>{
 const root=mount([page('Event',{schedule:'event'},{'2026-11-01':false})],{week_start:'friday'},{packageLanguage:'en'});
 assert.equal(walk(root).find(x=>x.className==='hd-weekday').textContent,'Mon');
 assert.ok(walk(root).some(x=>x.textContent.startsWith('week_start:')));
 assert.ok(stats(root,'Event').every(row=>row[0]!=='Marked “No event”'));
});

test('numeric summaries show days and note units, with historical totals and streak cutoffs',()=>{
 const reading=page('Reading',{habit_type:'number',unit:'pages',start_date:'2026-09-30'},{
  '2026-09-30':4,'2026-10-29':0,'2026-10-30':5,'2026-10-31':2.5,
  '2026-11-01':8,'2026-11-02':1,'2026-11-03':0,'2026-11-08':4,'2026-11-09':6
 });
 reading.file.lists.push({date:'2026-10-30',value:5,line:21});
 const root=mount([reading],{language:'ru'},{packageLanguage:'en'});
 assert.deepEqual(stats(root,'Reading'),[
  ['Старт','30.09.2026'],['Текущая серия','2 дня'],['Текущие пропуски','0 дней'],
  ['Максимальная серия','4 дня'],['Выполнено за месяц','4 дня'],['Всего выполнено','7 дней'],
  ['Сумма за месяц','19 pages'],['Сумма за всё время','35,5 pages']
 ]);
 walk(root).find(n=>n.tag==='button'&&n.textContent==='← Предыдущий').onclick();
 assert.deepEqual(stats(root,'Reading'),[
  ['Старт','30.09.2026'],['Максимальная серия','2 дня'],['Выполнено за месяц','2 дня'],
  ['Не выполнено за месяц','29 дней'],['Всего выполнено','3 дня'],
  ['Сумма за месяц','12,5 pages'],['Сумма за всё время','16,5 pages']
 ]);
});

test('numeric goal streaks stay in periods while historical day and unit totals use the selected month',()=>{
 const reading=page('Reading',{...week,habit_type:'number',unit:'pages',start_date:'2026-10-26'},{
  '2026-10-27':5,'2026-11-03':10,'2026-11-09':15
 });
 const root=mount([reading],{}, {packageLanguage:'en'});
 assert.equal(new Map(stats(root,'Reading')).get('Current streak'),'3 weeks');
 assert.ok(walk(root).some(n=>n.tag==='progress'));
 walk(root).find(n=>n.tag==='button'&&n.textContent==='← Previous').onclick();
 assert.equal(walk(root).some(n=>n.tag==='progress'),false);
 assert.deepEqual(stats(root,'Reading'),[
  ['Start','2026-10-26'],['Longest streak','0 weeks'],['Done in month','1 day'],
  ['Not done in month','5 days'],['Total done','1 day'],['Monthly total','5 pages'],['All-time total','5 pages']
 ]);
});
