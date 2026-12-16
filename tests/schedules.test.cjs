const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime}=require('../scripts/runtime.cjs');
const {walk,mount,loadPages,editorHarness,flush}=require('./helpers.cjs');
const engine=createRuntime('en');
const today='2026-11-26';
const week={schedule:'period',period_unit:'week',period_length:1,target:2};
function page(settings={},dates=[],id='sample'){
 return {
  habit_id:id,habit_name:id,order:1,start_date:'2026-11-02',habit_type:'boolean',
  file:{path:'Habit Dashboard/Habits/'+id+'.md',name:id,folder:'Habit Dashboard/Habits',
   lists:dates.map(([date,value],line)=>({date,value,line}))},
  ...settings
 };
}
function report(settings,dates,month='2026-11',date=today){
 return engine.periodReport(engine.normalize(page(settings,dates),date),date,month);
}
const marked=(...dates)=>dates.map(date=>[date,true]);
const node=(root,tag,label)=>walk(root).find(x=>x.tag===tag&&x.textContent===label);
const selectFilter=root=>walk(root).find(x=>x.className==='hd-category-filter')?.children[0];

test('3-day, 10-day and fortnight boundaries use their anchor across calendar rows and months',()=>{
 for(const [settings,first,last] of [
  [{period_unit:'day',period_length:3},'2026-11-26','2026-11-28'],
  [{period_unit:'day',period_length:10},'2026-11-22','2026-12-01'],
  [{period_unit:'week',period_length:2},'2026-11-16','2026-11-29']
 ]){
  const config={...week,...settings,period_anchor:'2026-11-02'};
  const november=report(config,marked(today));
  assert.equal(november.current.first,first);
  assert.equal(november.current.last,last);
  assert.equal(november.current.amount,1);
  if(last.startsWith('2026-12')){
   const december=report(config,marked(today),'2026-12','2026-12-01');
   assert.deepEqual(december.visible[0],november.current);
  }
 }
});

test('leap day, year boundaries, and dates before the period anchor stay in fixed blocks',()=>{
 const settings={...week,start_date:'2023-12-31',period_anchor:'2024-03-01',period_unit:'day',period_length:3};
 const leap=report(settings,marked('2024-02-29'),'2024-02','2024-02-29');
 assert.equal(leap.current.first,'2024-02-27');
 assert.equal(leap.current.last,'2024-02-29');
 const year=report({...settings,period_anchor:'2024-01-02'},marked('2023-12-31'),'2024-01','2024-01-01');
 assert.equal(year.current.first,'2023-12-30');
 assert.equal(year.current.last,'2024-01-01');
 assert.equal(year.current.partial,true);
});

test('current period extends or resets streaks only when it reaches its target',()=>{
 const previous=marked('2026-11-02','2026-11-03','2026-11-09','2026-11-10','2026-11-16','2026-11-17');
 const inProgress=report(week,[...previous,...marked('2026-11-23')]);
 assert.deepEqual([inProgress.streak,inProgress.misses,inProgress.max],[3,0,3]);
 const reached=report(week,[...previous,...marked('2026-11-23','2026-11-24','2026-11-25')]);
 assert.deepEqual([reached.streak,reached.misses,reached.max,reached.current.amount,reached.current.remaining],[4,0,4,3,0]);
 const missed=report(week,previous,'2026-11','2026-11-30');
 assert.deepEqual([missed.streak,missed.misses,missed.max],[0,1,3]);
 const restored=report(week,marked('2026-11-02','2026-11-03','2026-11-23','2026-11-24'));
 assert.deepEqual([restored.streak,restored.misses,restored.max],[1,0,1]);
});

test('partial first period and duplicate days do not inflate streaks or completions',()=>{
 const start={...week,start_date:'2026-11-05'};
 const partial=report(start,marked('2026-11-05','2026-11-06'),'2026-11','2026-11-06');
 assert.equal(partial.current.reached,true);
 assert.equal(partial.current.partial,true);
 assert.deepEqual([partial.streak,partial.misses,partial.max],[0,0,0]);
 const data=[['2026-11-23',false],...marked('2026-11-23','2026-11-23','2026-11-27'),['2026-11-24',false]];
 const duplicate=report(start,data);
 assert.equal(duplicate.current.amount,1);
 assert.deepEqual([duplicate.streak,duplicate.misses],[0,2]);
});

test('numeric goal sums same-date contributions and handles decimal boundaries',()=>{
 const p={...week,habit_type:'number',unit:'km',target:0.8};
 const result=report(p,[['2026-11-23',0.1],['2026-11-23',0.7],['2026-11-24',0]]);
 assert.equal(result.current.reached,true);
 assert.ok(Math.abs(result.current.amount-0.8)<1e-14);
 assert.equal(result.streak,1);
 const tiny=report({...p,target:1e-20},[]);
 assert.equal(tiny.current.reached,false);
});

test('event totals follow the selected month cutoff and deduplicate OR into unique days',()=>{
 const data=[...marked('2025-12-29','2026-01-01','2026-01-03','2026-01-31','2026-02-01','2026-02-02'),
  ['2026-01-31',false],['2026-01-31',true],['2026-01-04',false],['2026-01-30',false]];
 const h=engine.normalize(page({schedule:'event',start_date:'2025-12-29'},data),'2026-02-01');
 assert.deepEqual(engine.eventStatistics(h,'2026-02-01','2026-01'),
  {week:1,month:3,year:3,total:4,noEvent:2,weekStart:'2026-01-26',end:'2026-01-31'});
 assert.deepEqual(engine.eventStatistics(h,'2026-02-01','2026-02'),
  {week:2,month:1,year:4,total:5,noEvent:0,weekStart:'2026-01-26',end:'2026-02-01'});
});

test('invalid schedule keeps a diagnosed card and blocks its editor',()=>{
 for(const settings of [
  {schedule:'weekly'}, {...week,period_length:0}, {...week,period_length:53},
  {...week,target:8}, {...week,target:1.5}, {...week,period_unit:'day',period_anchor:'bad'},
  {...week,period_anchor:'2026-11-03'}, {...week,period_length:2}
 ]){
  const root=mount([page(settings)],{}, {packageLanguage:'en'});
  assert.equal(walk(root).filter(x=>x.tag==='article').length,1);
  assert.ok(walk(root).some(x=>x.className==='hd-diagnostics'));
  assert.equal(walk(root).some(x=>x.attrs['data-hd-date']),false);
 }
});

test('a binary goal above the period length explains the limit in both languages',()=>{
 const russian=createRuntime('ru');
 const config={...week,period_unit:'day',period_length:2,target:3};
 const message=runtime=>runtime.habitSchedule(page(config),'2026-11-02').error;
 assert.equal(message(russian),'Цель — 3 дня, а период длится 2 дня. Уменьшите цель до 2 дней или увеличьте период.');
 assert.equal(message(engine),'The goal is 3 days, but the period lasts 2 days. Reduce the goal to 2 days or extend the period.');
 for(const [length,target,goal,duration,maximum] of [
  [1,2,'2 дня','1 день','1 дня'],
  [5,6,'6 дней','5 дней','5 дней'],
  [21,22,'22 дня','21 день','21 дня']
 ]){
  const settings={...config,period_length:length,target};
  assert.equal(russian.habitSchedule(page(settings),'2026-11-02').error,
   'Цель — '+goal+', а период длится '+duration+'. Уменьшите цель до '+maximum+' или увеличьте период.');
 }
 assert.match(engine.habitSchedule(page({...week,target:8}),'2026-11-02').error,/period lasts 7 days/);
 for(const target of [0,-1])assert.match(engine.habitSchedule(page({...config,target}),'2026-11-02').error,/greater than zero/);
 assert.match(engine.habitSchedule(page({...config,target:1.5}),'2026-11-02').error,/whole number of days/);
 assert.equal(engine.habitSchedule(page({...config,target:2}),'2026-11-02').error,undefined);
 assert.equal(engine.habitSchedule(page({...config,habit_type:'number',target:30.5}),'2026-11-02').error,undefined);
 const root=mount([page(config)],{language:'ru'},{packageLanguage:'en'});
 assert.ok(walk(root).some(element=>element.textContent===message(russian)));
});

test('category filter shares order and membership across habit types and leaves diagnostics and months global',()=>{
 const pages=[
  page({category:' Health '},[],'walk'),
  page({category:'health',habit_type:'number',unit:'km',order:2},[],'distance'),
  page({category:'Leisure'},[],'read'),
  page({category:['bad'],start_date:'2026-10-01'},[],'uncategorized')
 ];
 const root=mount(pages,{group_by_category:true,category_order:[' leisure ','HEALTH']},{packageLanguage:'en'});
 const filter=selectFilter(root);
 assert.deepEqual(filter.children.map(n=>n.textContent),['All categories','leisure','HEALTH','Uncategorized']);
 filter.value='category:health';
 filter.onchange();
 assert.deepEqual(walk(root).filter(n=>n.tag==='h2').map(n=>n.textContent),['HEALTH']);
 assert.equal(walk(root).filter(n=>n.tag==='article').length,2);
 assert.ok(walk(root).some(n=>n.textContent.startsWith('category: use one')));
 node(root,'button','← Previous').onclick();
 assert.equal(root.__habitDashboardMonth,'2026-10');
 assert.equal(selectFilter(root).value,'category:health');
 const without=mount([pages[2]],{}, {packageLanguage:'en',container:root});
 assert.equal(walk(without).filter(x=>x.className==='hd-category-filter').at(-1).children[0].value,'all');
});

test('absent categories hide both the filter and grouping headings',()=>{
 const root=mount([page({category:'  '})],{group_by_category:true,category_order:['Unused']},{packageLanguage:'en'});
 assert.equal(selectFilter(root),undefined);
 assert.ok(node(root,'h2','Calendars'));
 assert.equal(node(root,'h2','Uncategorized'),undefined);
});

test('event calendar distinguishes empty and false, saves with event actions and renders only four totals',async()=>{
 const h=editorHarness('2026-11-01','walking','en');
 const cell=date=>h.cells().find(x=>x.attrs['data-hd-path']===h.file.path&&x.attrs['data-hd-date']===date);
 assert.ok(cell('2026-11-03').className.includes('hd-miss'));
 assert.ok(cell('2026-11-05').className.includes('hd-pending'));
 assert.match(cell('2026-11-05').title,/No record/);
 cell('2026-11-05').onclick();
 await flush();
 assert.ok(h.action('Event happened'));
 h.action('No event').onclick();
 await flush();
 assert.match(h.text, /\[date:: 2026-11-05\] \[value:: false\]/);
 assert.ok(cell('2026-11-05').className.includes('hd-miss'));
 const card=walk(h.container).find(n=>n.tag==='article'&&node(n,'a','Walking'));
 assert.deepEqual(walk(card).filter(x=>x.tag==='dt').map(x=>x.textContent),['Start','This week','Event days in month','Year','Total']);
 assert.equal(node(card,'dt','Current streak'),undefined);
});

test('only dates open the period editor and confirmed entries update the read-only progress',async()=>{
 const h=editorHarness('2026-11-01','meditation','en');
 const card=()=>walk(h.container).find(x=>x.tag==='article'&&node(x,'a','Meditation'));
 const progress=()=>walk(card()).find(x=>x.className==='hd-period-progress');
 const cardNodes=walk(card());
 assert.equal(cardNodes.some(x=>x.className==='hd-period-history'),false);
 assert.ok(cardNodes.filter(x=>x.tag==='button').every(x=>x.attrs['data-hd-date']));
 assert.ok(walk(progress()).every(x=>x.onclick===undefined&&!x.textContent.includes('2026')));
 const date=h.cells().find(x=>x.attrs['data-hd-path']===h.file.path&&x.attrs['data-hd-date']==='2026-11-09');
 date.onclick();
 await flush();
 assert.equal(walk(h.dialog()).some(x=>x.tag==='input'),false);
 assert.equal(h.action('Not done').disabled,false);
 h.action('Not done').onclick();
 await flush();
 assert.equal(progress().children.find(x=>x.tag==='progress').value,0);
 assert.match(h.text,/\[date:: 2026-11-09\] \[value:: false\]/);
});

test('a blank anchor starts day blocks at the habit start and ordinary weeks on Monday',()=>{
 for(const empty of [undefined,null,'','  ']){
  const daily=report({...week,period_unit:'day',period_length:3,start_date:'2026-11-03',period_anchor:empty},[]);
  assert.equal(daily.current.first,'2026-11-24');
  assert.equal(daily.current.last,'2026-11-26');
  const weekly=report({...week,start_date:'2026-11-03',period_anchor:empty},[]);
  assert.equal(weekly.current.first,'2026-11-23');
 }
});

test('only ended periods below target receive the missed-period background and adjacent weeks have edges',()=>{
 const p=page(week,marked('2026-11-02','2026-11-03'));
 const root=mount([p],{}, {packageLanguage:'en'});
 const cell=date=>walk(root).find(x=>x.attrs['data-hd-date']===date).parent.className;
 assert.match(cell('2026-11-02'),/hd-period-top/);
 assert.match(cell('2026-11-08'),/hd-period-bottom/);
 assert.doesNotMatch(cell('2026-11-08'),/hd-period-missed/);
 // November 2–8 ends below target, while November 9 is the active period.
 const different=mount([page(week,marked('2026-11-02'))],{}, {packageLanguage:'en'});
 const day=date=>walk(different).find(x=>x.attrs['data-hd-date']===date).parent.className;
 assert.match(day('2026-11-08'),/hd-period-missed/);
 assert.match(day('2026-11-09'),/hd-period-top.*hd-period-current/);
 assert.doesNotMatch(day('2026-11-09'),/hd-period-missed/);
 assert.doesNotMatch(day('2026-11-16'),/hd-period-missed/);
});

test('period calendar marks continuation when a date block wraps to another row',()=>{
 const p=page({...week,period_unit:'day',period_length:10,period_anchor:'2026-11-02'});
 const root=mount([p],{}, {packageLanguage:'en'});
 const from=walk(root).find(x=>x.className?.includes('hd-period-from-row'));
 const to=walk(root).find(x=>x.className?.includes('hd-period-to-row'));
 assert.ok(from&&to);
 assert.equal(from.children[0].title.split(' · ')[1],to.children[0].title.split(' · ')[1]);
});

test('a three-day period keeps open edges across month boundaries for either week start',()=>{
 const p=page({schedule:'period',period_unit:'day',period_length:3,target:3,start_date:'2026-09-01'});
 for(const week_start of ['monday','sunday']){
  const settings={week_start};
  const root=mount([p],settings,{packageLanguage:'en',today:'2026-11-29'});
  const day=(view,date)=>walk(view).find(x=>x.attrs['data-hd-date']===date);
  const check=(view,date,range,edge)=>{
   const element=day(view,date);
   assert.equal(element.title.split(' · ')[1],range);
   assert.ok(element.parent.className.split(' ').includes(edge),week_start+' '+date+' '+edge);
  };
  check(root,'2026-11-01','2026-10-31 — 2026-11-02','hd-period-from-row');
  check(root,'2026-11-02','2026-10-31 — 2026-11-02','hd-period-right');
  check(root,'2026-11-30','2026-11-30 — 2026-12-02','hd-period-to-row');
  assert.equal(day(root,'2026-11-30').disabled,true);
  assert.doesNotMatch(day(root,'2026-11-30').parent.className,/hd-period-from-row/);
  assert.doesNotMatch(day(root,'2026-11-29').parent.className,/hd-period-to-row/);
  node(root,'button','← Previous').onclick();
  check(root,'2026-10-31','2026-10-31 — 2026-11-02','hd-period-to-row');
  assert.doesNotMatch(day(root,'2026-10-01').parent.className,/hd-period-from-row/);
  const december=mount([p],settings,{packageLanguage:'en',today:'2026-12-03'});
  check(december,'2026-12-01','2026-11-30 — 2026-12-02','hd-period-from-row');
 }
});

test('a cut-off period closes its edge at the habit start on the first of the month',()=>{
 const p=page({schedule:'period',period_unit:'day',period_length:3,target:3,
  start_date:'2026-11-01',period_anchor:'2026-09-01'});
 const root=mount([p],{}, {packageLanguage:'en'});
 const start=walk(root).find(x=>x.attrs['data-hd-date']==='2026-11-01');
 assert.match(start.parent.className,/hd-period-left/);
 assert.doesNotMatch(start.parent.className,/hd-period-from-row/);
});

test('period editor refuses a changed goal in the journal frontmatter',()=>{
 const h=engine.normalize(page(week),today);
 const yaml='---\nhabit_id: sample\n---\n\n## Journal\n';
 const parseYaml=()=>({...h.p,...week,target:3});
 assert.throws(()=>engine.inspectBooleanJournal(yaml,h,'2026-11-26',today,parseYaml),/settings changed/i);
});

test('numeric periods use Add record and keep the inert chart at its existing height',async()=>{
 const h=editorHarness('2026-10-01','reading','en',{}, {...week,target:60});
 const progress=()=>walk(walk(h.container).find(x=>x.tag==='article'&&node(x,'a','Reading'))).find(x=>x.className==='hd-period-progress');
 const reading=walk(h.container).find(x=>x.tag==='article'&&node(x,'a','Reading'));
 node(reading,'button','Add record').onclick();
 await flush();
 const dialog=walk(h.dialog());
 const date=dialog.find(n=>n.type==='date');
 const amount=dialog.find(n=>n.type==='text');
 assert.equal(date.min,'2026-10-01');
 assert.equal(date.max,'2026-11-09');
 date.value='2026-11-10';amount.value='5';amount.oninput();
 assert.equal(h.action('Add').disabled,true);
 date.value='2026-11-08';amount.oninput();
 h.action('Add').onclick();
 await flush();
 assert.match(h.text,/\[date:: 2026-11-08\] \[value:: 20\]/);
 assert.match(h.text,/\[date:: 2026-11-08\] \[value:: 5\]/);
 assert.equal(progress().children.find(x=>x.tag==='progress').value,0);
 const svg=walk(h.container).find(n=>n.tag==='svg');
 assert.equal(svg.attrs.height,'190');
 assert.equal(svg.onclick,undefined);
});

test('hide_progress_bar hides the complete current progress section for each habit independently',()=>{
 const [sport,reading]=loadPages('en').filter(p=>['meditation','reading'].includes(p.habit_id));
 for(const hideCalendar of [true,false]){
  const root=mount([
   {...sport,hide_progress_bar:hideCalendar},
   {...reading,...week,target:30,hide_progress_bar:!hideCalendar}
  ],{},{packageLanguage:'en'});
  const cards=walk(root).filter(n=>n.tag==='article');
  assert.deepEqual(cards.map(card=>walk(card).some(n=>n.className==='hd-period-progress')),[!hideCalendar,hideCalendar]);
  assert.deepEqual(cards.map(card=>walk(card).some(n=>n.tag==='progress')),[!hideCalendar,hideCalendar]);
  for(const card of cards){
   const lists=card.children.filter(n=>n.tag==='dl');
   assert.equal(lists.length,1);
   const labels=lists[0].children.filter(n=>n.tag==='dt').map(n=>n.textContent);
   assert.deepEqual(labels.slice(0,2),['Start','Current streak']);
   const progress=card.children.find(n=>n.className==='hd-period-progress');
   if(progress)assert.ok(card.children.indexOf(progress)<card.children.indexOf(lists[0]));
  }
  const hidden=cards[hideCalendar?0:1];
  assert.equal(node(hidden,'span','Current period'),undefined);
  assert.ok(node(hidden,'dt','Start'));
  assert.ok(node(hidden,'dt','Longest streak'));
  assert.ok(node(hidden,'dt','Done in month'));
 }
});
