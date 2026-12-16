const currentNote=dv.current?.();
const contextPath=(typeof dv.currentFilePath==='string'&&dv.currentFilePath)||
 (typeof currentNote?.file?.path==='string'&&currentNote.file.path)||null;
const base=contextPath?contextPath.slice(0,Math.max(0,contextPath.lastIndexOf('/'))):
 typeof currentNote?.file?.folder==='string'?currentNote.file.folder:null;
const dashboardPath=contextPath??(base===null?null:(base?base+'/':'')+PACKAGE_DEFAULTS.dashboardName);

async function readNoteProperties(vault,file,parseYaml){
 try{
  const source=await vault.read(file);
  const front=noteFrontmatter(source);
  if(!front)return {};
  const properties=parseYaml(front[1]);
  return properties&&typeof properties==='object'&&!Array.isArray(properties)?properties:{};
 }catch{
  return undefined;
 }
}
function startDashboard(){
 const startup={};
 dv.container.__habitDashboardStartup=startup;
 const previous=dv.container.__habitDashboardView;
 // Dataview clears its container before running the code. Restore the existing view before awaiting file reads.
 if(previous?.path===dashboardPath&&previous.root.parentNode!==dv.container){
  dv.container.append(previous.root);
 }
 let active=true;
 const canMount=()=>active&&dv.container.__habitDashboardStartup===startup;
 const vault=dv.app?.vault;
 const file=contextPath?vault?.getAbstractFileByPath?.(contextPath):null;
 if(file?.extension!=='md'||typeof vault.read!=='function')return mountDashboard(undefined,{canMount});

 let parseYaml;
 try{parseYaml=require('obsidian').parseYaml;}catch{}
 if(typeof parseYaml!=='function')return mountDashboard(undefined,{canMount});
 dv.component?.register(()=>{active=false;});
 return readNoteProperties(vault,file,parseYaml).then(properties=>{
  if(canMount())return mountDashboard(properties,{vault,parseYaml,canMount});
 });
}

let t,locale,quantityWithWord;
function mountDashboard(sourceProperties,sourceReader){
 const cached=contextPath?dv.app?.metadataCache?.getCache?.(contextPath)?.frontmatter:undefined;
 const property=name=>sourceProperties?sourceProperties[name]:currentNote?.[name]??cached?.[name];
 const i18n=createI18n(property('language'),CATALOGS,PACKAGE_DEFAULTS.language);
 ({t,locale,quantityWithWord}=i18n);
 if(base===null){
  const doc=dv.container.ownerDocument||document;
  const message=doc.createElement('p');message.textContent=t('contextPending');message.setAttribute('role','status');dv.container.append(message);
  return;
 }
const settings=dateFormatSetting(property('date_format'));
const weekSetting=property('week_start');
const firstWeekday=weekSetting==='sunday'?0:1;
const dateLabel=d=>displayDate(d,settings.format);
const folderSetting=property('habits_folder')??PACKAGE_DEFAULTS.habitsFolder;
const folderValid=typeof folderSetting==='string'&&folderSetting.trim()!==''&&!folderSetting.startsWith('/')&&!folderSetting.includes('\\')&&!folderSetting.split('/').some(part=>part==='..'||part==='.'||part==='');
const habitsFolder=folderValid?(base?base+'/':'')+folderSetting:null;
const helpPath=(base?base+'/':'')+'Help.'+i18n.language+'.md';
const today=localToday();
const pages=folderValid?Array.from(dv.pages(JSON.stringify(habitsFolder))).filter(p=>p.file.folder===habitsFolder):[];
if(sourceReader.vault&&pages.length){
 const {vault,parseYaml,canMount}=sourceReader;
 // Match rendering and editing to the same saved YAML after a note is replaced at an existing path.
 return Promise.all(pages.map(async page=>{
  const file=vault.getAbstractFileByPath(page.file.path);
  if(file?.extension!=='md'||file.path!==page.file.path)return page;
  const props=await readNoteProperties(vault,file,parseYaml);
  return props?{...props,file:page.file}:page;
 })).then(resolvedPages=>{
  if(canMount())buildView(resolvedPages);
 });
}
return buildView(pages);

function buildView(pages){
if(!sourceReader.canMount())return;
const previousView=dv.container.__habitDashboardView;
if(previousView?.path===dashboardPath&&previousView.deferWhileEditing(()=>buildView(pages)))return;
let month=dv.container.__habitDashboardMonth||today.slice(0,7);
const writeHub=dv.container.__habitDashboardWrites||(dv.container.__habitDashboardWrites={pending:new Map(),refresh:null});
const habits=pages.map(p=>normalize(p,today));
for(const h of habits){const job=writeHub.pending.get(h.p.file.path);if(job&&!h.errors.length&&job.habitId===h.p.habit_id&&job.start===h.start)Object.assign(h,normalize({...h.p,file:{...h.p.file,lists:job.originalRows}},today));}
const ids=new Map();for(const h of habits){const id=h.p.habit_id;if(typeof id==='string'){if(!ids.has(id))ids.set(id,[]);ids.get(id).push(h);}}
for(const group of ids.values())if(group.length>1)for(const h of group)h.warn.push(t('idConflict',{files:group.map(x=>x.p.file.path).join(', ')}));
const groupingSetting=property('group_by_category');
const categoryOrder=property('category_order');
const categoryOrderValues=typeof categoryOrder?.array==='function'?categoryOrder.array():categoryOrder;
const orderedCategories=Array.isArray(categoryOrderValues)?categoryOrderValues:[];
const cache=new Map(dv.container.__habitDashboardChartModes||[]);
const allCategories='all';
const categoryStorageKey='habit-dashboard:category:'+dashboardPath;
let preferredCategory=dv.container.__habitDashboardCategory;
if(preferredCategory===undefined){
 try{preferredCategory=dv.app?.loadLocalStorage?.(categoryStorageKey);}catch{}
}
function rememberCategory(selection){
 preferredCategory=selection;
 dv.container.__habitDashboardCategory=selection;
 try{dv.app?.saveLocalStorage?.(categoryStorageKey,selection===allCategories?null:selection);}catch{}
}
const root=document.createElement('div');root.className='habit-dashboard';dv.container.append(root);
// Redraw coordinates on width changes; SVG units stay equal to CSS pixels.
const chartDrawers=new Map();
let observedWidth=-1;
const chartResizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
 const width=entries[0]?.contentRect.width;
 if(width>0&&width!==observedWidth){observedWidth=width;for(const draw of chartDrawers.values())draw();}
}):null;
chartResizeObserver?.observe(root);
function el(tag,parent,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;parent.append(x);return x;}
function link(parent,path,label){const a=el('a',parent,label,'internal-link');a.setAttribute('data-href',path);a.setAttribute('href',path);return a;}
function button(parent,text,fn){const b=el('button',parent,text);b.type='button';b.onclick=fn;return b;}
let editor=null,disposed=false,afterEditorClose=null;
const editorDocument=dv.container.ownerDocument||document;
const view={
 path:dashboardPath,root,dispose,
 deferWhileEditing(resume){
  if(!editor)return false;
  afterEditorClose=resume;
  return true;
 }
};
function closeEditor(){
 if(!editor)return;
 const session=editor;
 editor=null;
 session.dialog.close();
 session.dialog.remove();
 if(session.trigger?.isConnected)session.trigger.focus({preventScroll:true});
 const resume=afterEditorClose;
 afterEditorClose=null;
 if(resume)Promise.resolve().then(resume);
}
function dispose(){
 if(disposed)return;
 disposed=true;
 afterEditorClose=null;
 chartResizeObserver?.disconnect();
 chartDrawers.clear();
 if(dv.container.__habitDashboardView===view)delete dv.container.__habitDashboardView;
 if(writeHub.refresh===refreshWrite)writeHub.refresh=null;
 closeEditor();
}
writeHub.refresh=refreshWrite;
dv.component?.register(dispose);
function openEditor(h,date,trigger){
 if(editor||disposed||writeHub.pending.has(h.p.file.path)||h.errors.length||h.schedule.error||date>localToday()||date<h.start)return;
 const eventMode=h.schedule.mode==='event';
 const dialog=el('dialog',editorDocument.body,undefined,'hd-editor');
 const title=el('h2',dialog,h.p.habit_name+' — '+dateLabel(date));title.id='hd-editor-title-'+Math.random().toString(36).slice(2);dialog.setAttribute('aria-labelledby',title.id);
 const status=el('p',dialog,t('loadingEntry'));status.setAttribute('role','status');
 const error=el('p',dialog,'','hd-editor-error');error.setAttribute('role','alert');
 const sourceLink=link(dialog,h.p.file.path,t('openHabitFile'));
 sourceLink.onclick=async event=>{
  event.preventDefault();event.stopPropagation();if(editor!==session||session.saving)return;
  try{
   if(!dv.app.vault.getAbstractFileByPath(h.p.file.path))throw new Error(t('fileMissing'));
   await dv.app.workspace.openLinkText(h.p.file.path,dashboardPath,true);
   if(editor===session)closeEditor();
  }catch(e){if(editor===session)error.textContent=t('openFailed',{error:e.message});}
 };
 const actions=el('div',dialog,undefined,'hd-editor-actions');
 const yes=button(actions,t(eventMode?'eventYes':'doneAction'),()=>save(true)),no=button(actions,t(eventMode?'eventNo':'notDoneAction'),()=>save(false)),cancel=button(actions,t('cancel'),()=>{if(!editor?.saving)closeEditor();});
 yes.disabled=no.disabled=true;
 const session={dialog,trigger,saving:false,snapshot:null,file:null,parseYaml:null};editor=session;
 dialog.oncancel=event=>{event.preventDefault();if(!session.saving)closeEditor();};
 dialog.showModal();cancel.focus();
 (async()=>{try{
  const {parseYaml}=require('obsidian');if(typeof parseYaml!=='function')throw new Error(t('apiUnavailable'));
  const file=dv.app.vault.getAbstractFileByPath(h.p.file.path);if(!file||file.extension!=='md')throw new Error(t('fileMissingReopen'));
  const snapshot=await dv.app.vault.read(file);if(disposed||editor!==session)return;
  const scan=inspectBooleanJournal(snapshot,h,date,localToday(),parseYaml);
  Object.assign(session,{file,snapshot,parseYaml});
  const recorded=scan.target;
  const label=recorded?(recorded.value?(eventMode?t('eventYes'):t('doneLower')):(eventMode?t('eventNo'):t('notDoneLower'))):t('noRecord');
  status.textContent=t('currentState',{state:label});
  yes.disabled=no.disabled=false;
 }catch(e){if(editor===session){status.textContent=t('saveUnavailable');error.textContent=e.message;}}})();
 async function save(value){
  if(editor!==session||session.saving||session.snapshot===null||yes.disabled)return;
  session.saving=true;yes.disabled=no.disabled=cancel.disabled=true;error.textContent='';status.textContent=t('saving');
  await commitJournal(session,h,date,value,'boolean',message=>{session.saving=false;cancel.disabled=false;status.textContent=t('saveFailed');error.textContent=message;});
 }
}
async function commitJournal(session,h,date,value,kind,onError){
 dv.container.__habitDashboardMonth=month;
 const inspect=kind==='number'?inspectNumberJournal:inspectBooleanJournal;
 const update=kind==='number'?appendNumberJournal:editBooleanJournal;
  let job=null;
  try{
   const original=inspect(session.snapshot,h,date,localToday(),session.parseYaml);
   update(session.snapshot,session.snapshot,h,date,value,localToday(),session.parseYaml);
   job={kind,path:h.p.file.path,habitId:h.p.habit_id,start:h.start,date,value,originalRows:original.rows};
   writeHub.pending.set(job.path,job);
   // Keep the last confirmed value until the file operation actually succeeds.
   closeEditor();writeHub.refresh?.(job,job.originalRows,{pending:true});
   const saved=await dv.app.vault.process(session.file,current=>{if(disposed&&!writeHub.refresh)throw new Error(t('viewClosed'));if(session.file.path!==job.path||dv.app.vault.getAbstractFileByPath(job.path)!==session.file)throw new Error(t('fileMoved'));return update(current,session.snapshot,h,date,value,localToday(),session.parseYaml);});
   const scan=inspect(saved,h,date,localToday(),session.parseYaml);
   writeHub.pending.delete(job.path);
   writeHub.refresh?.(job,scan.rows,{});
  }catch(e){
   if(job){
    const duplicate=kind==='boolean'&&e.code==='DUPLICATE_DATE';let rows=job.originalRows;
    // On a duplicate conflict, show the actual current OR result without writing it.
    if(duplicate){try{const current=await dv.app.vault.read(session.file);rows=inspectHabitJournal(current,h,date,localToday(),session.parseYaml,'boolean',true).rows;}catch{}}
    writeHub.pending.delete(job.path);writeHub.refresh?.(job,rows,{text:t('saveFailed')+' '+e.message,error:true,duplicate,path:job.path});
   }
   else if(editor===session)onError(e.message);
  }
}
function openNumberEditor(h,trigger){
 if(editor||disposed||h.errors.length||h.schedule.error||writeHub.pending.has(h.p.file.path)||h.start>localToday())return;
 const dialog=el('dialog',editorDocument.body,undefined,'hd-editor');
 const title=el('h2',dialog,t('numberTitle',{habit:h.p.habit_name}));title.id='hd-number-title-'+Math.random().toString(36).slice(2);dialog.setAttribute('aria-labelledby',title.id);
 const dateLabelEl=el('label',dialog,t('dateLabel'),'hd-editor-field');
 const dateInput=el('input',dateLabelEl);dateInput.type='date';dateInput.min=h.start;dateInput.max=localToday();dateInput.value=dateInput.max;
 const dateHint=el('small',dateLabelEl,'','hd-muted');
 const valueLabel=el('label',dialog,t('quantityLabel',{unit:h.p.unit}),'hd-editor-field');
 const valueInput=el('input',valueLabel);valueInput.type='text';valueInput.inputMode='decimal';valueInput.value='';valueInput.placeholder=t('quantityExample');
 const summary=el('p',dialog,t('loadingJournal'));summary.setAttribute('aria-live','polite');
 const error=el('p',dialog,'','hd-editor-error');error.setAttribute('role','alert');
 const source=link(dialog,h.p.file.path,t('openHabitFile'));
 const actions=el('div',dialog,undefined,'hd-editor-actions');
 const add=button(actions,t('add'),save),cancel=button(actions,t('cancel'),()=>{if(!session.saving)closeEditor();});add.disabled=true;
 const session={dialog,trigger,saving:false,snapshot:null,file:null,parseYaml:null,rows:[]};editor=session;
 source.onclick=async event=>{event.preventDefault();event.stopPropagation();if(editor!==session||session.saving)return;try{if(!dv.app.vault.getAbstractFileByPath(h.p.file.path))throw new Error(t('fileMissing'));await dv.app.workspace.openLinkText(h.p.file.path,dashboardPath,true);if(editor===session)closeEditor();}catch(e){if(editor===session)error.textContent=t('openFailed',{error:e.message});}};
 dialog.oncancel=event=>{event.preventDefault();if(!session.saving)closeEditor();};
 dateInput.oninput=dateInput.onchange=valueInput.oninput=preview;
 valueInput.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();if(!add.disabled)save();}};
 dialog.showModal();valueInput.focus();
 (async()=>{try{
  const {parseYaml}=require('obsidian');const file=dv.app.vault.getAbstractFileByPath(h.p.file.path);
  if(!file||file.extension!=='md')throw new Error(t('fileMissing'));
  const snapshot=await dv.app.vault.read(file);if(disposed||editor!==session)return;
  const scan=inspectNumberJournal(snapshot,h,dateInput.max,localToday(),parseYaml);
  Object.assign(session,{file,snapshot,parseYaml,rows:scan.rows});preview();
 }catch(e){if(editor===session){summary.textContent=t('addUnavailable');error.textContent=e.message;}}})();
 function preview(){
  if(editor!==session||session.saving)return;
  dateHint.textContent=dateKey(dateInput.value)?dateLabel(dateInput.value):'';add.disabled=true;
  if(session.snapshot===null)return;error.textContent='';
  const date=dateKey(dateInput.value);
  if(!date||date<dateInput.min||date>dateInput.max||date>localToday()){error.textContent=t('chooseDate');return;}
  const previous=session.rows.filter(r=>r.date===date).reduce((sum,r)=>sum+r.value,0);
  summary.textContent=t('alreadyRecorded',{amount:fmt(previous),unit:h.p.unit});
  if(!valueInput.value.trim())return;
  try{
   const value=numberFromInput(valueInput.value),total=session.rows.filter(r=>r.date>=h.start&&r.date<=localToday()).reduce((sum,r)=>sum+r.value,0);
   if(!Number.isFinite(previous+value)||!Number.isFinite(total+value))throw new Error(t('sumTooLarge'));
   summary.textContent+=t('sumPreview',{amount:fmt(value),total:fmt(previous+value)});add.disabled=false;
  }catch(e){error.textContent=e.message;}
 }
 async function save(){
  if(editor!==session||session.saving||session.snapshot===null||add.disabled)return;
  if(!dateKey(dateInput.value)||dateInput.value<dateInput.min||dateInput.value>dateInput.max)return;
  let value;try{value=numberFromInput(valueInput.value);}catch(e){error.textContent=e.message;return;}
  session.saving=true;add.disabled=cancel.disabled=dateInput.disabled=valueInput.disabled=true;
  await commitJournal(session,h,dateInput.value,value,'number',message=>{
   session.saving=false;cancel.disabled=dateInput.disabled=valueInput.disabled=false;preview();error.textContent=message;
  });
 }
}

function refreshWrite(job,rows,notice){
 if(disposed)return;
 const habit=habits.find(h=>h.p.file.path===job.path&&h.p.habit_id===job.habitId&&h.start===job.start);
 if(habit){const existingErrors=habit.errors;Object.assign(habit,normalize({...habit.p,file:{...habit.p.file,lists:rows}},localToday()));if(notice.error&&existingErrors.length)habit.errors=existingErrors;if(notice.duplicate&&!habit.warn.some(message=>message.startsWith(t('duplicatePrefix'))))habit.warn.push(notice.text);}
 for(const [key,value]of cache)if(typeof value!=='string'&&key.startsWith(job.path+'|'))cache.delete(key);
 render();
 if(!notice.pending&&!editor){const target=[...(root.querySelectorAll?.(job.kind==='number'?'button.hd-add-number':'button[data-hd-date]')||[])].find(x=>x.getAttribute('data-hd-path')===job.path&&(job.kind==='number'||x.getAttribute('data-hd-date')===job.date));target?.focus({preventScroll:true});}
}

const fmt=x=>Number(x.toFixed(2)).toLocaleString(locale);
function svgEl(tag,parent,attrs={}){const x=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))x.setAttribute(k,v);parent.append(x);return x;}
function chart(parent,h,mode){
 const data=series(h,today,month,mode),max=Math.max(1,...data.map(x=>x.v??0));
 const draw=()=>{
 parent.replaceChildren();const width=parent.clientWidth||420;
 const left=Math.max(42,Math.min(width*0.4,fmt(max).length*7+12));
 const right=width-12;
 const svg=svgEl('svg',parent,{viewBox:`0 0 ${width} 190`,width:'100%',height:'190',role:'img','aria-label':h.p.habit_name+' — '+month+' — '+mode});
 const title=svgEl('title',svg);title.textContent=t('chartDescription');
 const X=i=>left+i*(right-left)/(data.length-1),Y=v=>155-v/max*130;
 for(const v of [0,max/2,max]){svgEl('line',svg,{x1:left,x2:right,y1:Y(v),y2:Y(v),class:'hd-gridline'});const t=svgEl('text',svg,{x:1,y:Y(v)+4});t.textContent=fmt(v);}
 let path='';let active=false;
 data.forEach((p,i)=>{if(p.v===null){active=false;return;}path+=`${active?'L':'M'}${X(i)} ${Y(p.v)} `;active=true;});
 svgEl('path',svg,{d:path,class:'hd-line'});
 data.forEach((p,i)=>{if(p.v===null)return;const c=svgEl('circle',svg,{cx:X(i),cy:Y(p.v),r:3.5,class:'hd-point'});const t=svgEl('title',c);t.textContent=dateLabel(p.d)+': '+fmt(p.v)+' '+h.p.unit;});
 for(const i of [0,6,13,20,data.length-1]){const t=svgEl('text',svg,{x:X(i),y:178,'text-anchor':'middle'});t.textContent=String(i+1);}
 if(!data.some(x=>x.v!==null))el('p',parent,t('noMonthRecords'),'hd-muted');
 };
 chartDrawers.set(parent,draw);draw();
}
function render(focusCategory=false){
 const range=monthRange(habits,today);month=boundedMonth(month,range);dv.container.__habitDashboardMonth=month;
 chartDrawers.clear();root.replaceChildren();el('h1',root,t('dashboardTitle'));link(root,helpPath,t('help'));
 if(settings.warning)el('p',root,settings.warning,'hd-diagnostics');
 if(weekSetting!=null&&weekSetting!=='monday'&&weekSetting!=='sunday')el('p',root,t('weekStartInvalid'),'hd-diagnostics');
 if(i18n.warning)el('p',root,i18n.warning,'hd-diagnostics');
 if(!folderValid)el('p',root,t('invalidHabitsFolder'),'hd-diagnostics');
 if(groupingSetting!=null&&typeof groupingSetting!=='boolean')el('p',root,t('groupingInvalid'),'hd-diagnostics');
 if(categoryOrder!=null&&(!Array.isArray(categoryOrderValues)||orderedCategories.some(name=>!categoryName(name))))el('p',root,t('categoryOrderInvalid'),'hd-diagnostics');
 const nav=el('nav',root,undefined,'hd-nav');nav.setAttribute('aria-label',t('monthSelection'));
 function move(delta){if((delta<0&&month<=range.min)||(delta>0&&month>=range.max))return;const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);month=boundedMonth(d.toISOString().slice(0,7),range);dv.container.__habitDashboardMonth=month;render();}
 const previous=button(nav,t('previous'),()=>move(-1));previous.disabled=month<=range.min;
 const dt=new Date(month+'-01T12:00:00Z');el('strong',nav,dt.toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'}));
 const next=button(nav,t('next'),()=>move(1));next.disabled=month>=range.max;
 button(nav,t('currentMonth'),()=>{month=today.slice(0,7);dv.container.__habitDashboardMonth=month;render();});
 const valid=habits.filter(h=>!h.errors.length);
 const groups=categoryGroups(valid,orderedCategories);
 const hasCategories=groups.some(group=>group.id!=='');
 const groupValue=group=>'category:'+group.id;
 const available=hasCategories&&groups.some(group=>groupValue(group)===preferredCategory);
 const selected=available?preferredCategory:allCategories;
 if(hasCategories){
  const label=el('label',nav,t('categoryFilter'),'hd-category-filter');
  const select=el('select',label);
  el('option',select,t('allCategories')).value=allCategories;
  for(const group of groups)el('option',select,group.name||t('uncategorized')).value=groupValue(group);
  select.value=selected;
  select.onchange=()=>{
   rememberCategory(select.value);
   render(true);
  };
  if(focusCategory)select.focus({preventScroll:true});
 }
 const diagnostics=habits.filter(h=>h.errors.length||h.warn.length||h.schedule.error);
 if(diagnostics.length){
  const details=el('details',root,undefined,'hd-diagnostics');
  details.open=diagnostics.some(h=>h.errors.length||h.schedule.error||h.warn.some(message=>message.startsWith(t('duplicatePrefix'))));
  el('summary',details,t('diagnostics',{count:diagnostics.length}));
  for(const h of diagnostics){
   link(details,h.p.file.path,h.p.file.name);
   const ul=el('ul',details);
   const messages=[...h.errors,...h.warn];
   if(h.schedule.error)messages.push(h.schedule.error);
   for(const message of messages)el('li',ul,message);
  }
 }
 if(!valid.length){
  el('p',root,t('emptyDashboard'));
  link(root,helpPath,t('openHelp'));
  return;
 }
 const visible=selected===allCategories?groups:groups.filter(group=>groupValue(group)===selected);
 if(groupingSetting===true&&hasCategories){
  for(const group of visible){
   const section=el('section',root,undefined,'hd-category');
   el('h2',section,group.name||t('uncategorized'));
   renderCards(section,group.habits,false);
  }
 }else renderCards(root,visible.flatMap(group=>group.habits),true);
}

function renderCards(parent,habits,headings){
 for(const type of ['boolean','number']){
  const list=habits.filter(h=>h.p.habit_type===type).sort(compare);
  if(!list.length)continue;
  if(headings)el('h2',parent,type==='boolean'?t('calendars'):t('numericHabits'));
  const grid=el('div',parent,undefined,'hd-cards '+(type==='number'?'hd-numbers':''));
  const showCalendarMode=type==='boolean'&&list.some(h=>h.schedule.mode!=='daily'&&!h.schedule.error);
  for(const h of list)renderCard(grid,h,type,showCalendarMode);
 }
}

function rangeLabel(first,last){
 return first===last?dateLabel(first):dateLabel(first)+' — '+dateLabel(last);
}
function renderCalendar(card,h,report){
 const eventMode=h.schedule.mode==='event';
 const weekly=report&&h.schedule.unit==='week'&&h.schedule.length===1;
 const cal=el('div',card,undefined,'hd-calendar'+(report?' hd-period-calendar':'')+(eventMode?' hd-event-calendar':'')+(weekly?' hd-week-summary-calendar':''));
 const weekdays=t('weekdays');
 if(firstWeekday===0)weekdays.unshift(weekdays.pop());
 for(const weekday of weekdays)el('span',cal,weekday,'hd-weekday');
 if(weekly){
  const heading=el('span',cal,undefined,'hd-weekday');
  heading.setAttribute('aria-label',t('weekResult'));
 }
 const days=monthDays(month);
 const offset=weekOffset(ordinal(days[0]),firstWeekday);
 const currentMonth=month===today.slice(0,7);
 const alignedWeek=weekly&&weekOffset(h.schedule.anchor,firstWeekday)===0;
 for(let i=0;i<offset;i++)el('span',cal);
 const names=eventMode
  ?{done:t('eventOccurred'),miss:t('eventAbsent'),pending:t('eventUnrecorded'),before:t('stateBefore'),future:t('stateFuture')}
  :{done:t('stateDone'),miss:t('stateMiss'),pending:t('statePending'),before:t('stateBefore'),future:t('stateFuture')};
 const indexes=report?days.map(date=>date<h.start?null:periodIndex(h.schedule,ordinal(date))):[];
 const periods=new Map(report?.visible.map(period=>[period.index,period]));
 let weekResult=null;
 for(const [i,date] of days.entries()){
  let cell=cal;
  const period=periods.get(indexes[i]);
  if(report){
   cell=el('div',cal,undefined,'hd-period-cell');
   if(period){
    const column=(i+offset)%7;
    const firstInRow=column===0||i===0;
    const lastInRow=column===6||i===days.length-1;
    const edges=[];
    if(firstInRow||indexes[i-1]!==period.index)edges.push('left');
    if(lastInRow||indexes[i+1]!==period.index)edges.push('right');
    if(indexes[i-7]!==period.index)edges.push('top');
    if(indexes[i+7]!==period.index)edges.push('bottom');
    const classes=edges.map(edge=>'hd-period-'+edge);
    classes.push('hd-period-mark');
    if(currentMonth&&period.index===report.current?.index)classes.push('hd-period-current');
    else if(period.complete&&!period.reached)classes.push('hd-period-missed');
    if(firstInRow&&date>period.first&&date>h.start)classes.push('hd-period-from-row');
    if(lastInRow&&date<period.last)classes.push('hd-period-to-row');
    cell.className+=' '+classes.join(' ');
   }
  }
  const st=(eventMode||report)&&date>=h.start&&date<=today&&!h.values.has(date)?'pending':state(h,date,today);
  const day=el('button',cell,String(+date.slice(-2)),'hd-day hd-'+st+(date===today?' hd-today':''));
  day.type='button';
  day.disabled=st==='before'||st==='future'||writeHub.pending.has(h.p.file.path);
  day.title=dateLabel(date)+' — '+names[st];
  if(period){
   day.title+=' · '+rangeLabel(period.first,period.last);
   if(period.complete)day.title+=' · '+(period.reached?t('goalReached'):t('goalMissed'));
  }
  day.setAttribute('aria-label',day.title);
  day.setAttribute('data-hd-date',date);
  day.setAttribute('data-hd-path',h.p.file.path);
  day.onclick=()=>openEditor(h,date,day);
  if(weekly){
   if(period?.last===date)weekResult=period;
   const column=(i+offset)%7;
   if(column===6||i===days.length-1){
    for(let j=column;j<6;j++)el('span',cal);
    const summary=el('div',cal,undefined,'hd-week-result');
    const result=weekResult??(alignedWeek?period:null);
    if(result&&!result.future&&(currentMonth||result.complete)){
     summary.textContent=fmt(result.amount)+'/'+fmt(h.schedule.target);
     summary.title=rangeLabel(result.first,result.last);
    }
    weekResult=null;
   }
  }
 }
 el('p',card,eventMode?t('eventLegend'):report?t('periodLegend'):t('legend'),'hd-legend');
}

function renderNumber(card,h){
 const addNumber=button(card,t('addRecord'),()=>openNumberEditor(h,addNumber));
 addNumber.className='hd-add-number';
 addNumber.setAttribute('data-hd-path',h.p.file.path);
 addNumber.disabled=writeHub.pending.has(h.p.file.path)||h.start>localToday();
 el('p',card,h.p.unit,'hd-muted');
 const label=el('label',card,t('modeLabel'));
 const select=el('select',label);
 for(const [value,labelText] of [['daily',t('daily')],['cumulative',t('cumulative')],['average',t('average')]]){
  el('option',select,labelText).value=value;
 }
 select.value=cache.get(h.p.file.path)||'daily';
 const canvas=el('div',card,undefined,'hd-chart');
 chart(canvas,h,select.value);
 select.onchange=()=>{
  cache.set(h.p.file.path,select.value);
  (dv.container.__habitDashboardChartModes||(dv.container.__habitDashboardChartModes=new Map())).set(h.p.file.path,select.value);
  chart(canvas,h,select.value);
 };
}

function statsList(card,rows){
 const dl=el('dl',card,undefined,'hd-stats');
 for(const [label,value,hint] of rows){
  const term=el('dt',dl,label);
  if(hint)term.title=hint;
  el('dd',dl,String(value));
 }
}
function periodAmount(h,value){
 const quantity=Number.isInteger(value)?fmt(value):value.toLocaleString(locale,{maximumSignificantDigits:15});
 return h.p.habit_type==='number'?quantity+' '+h.p.unit:quantity;
}
function renderPeriodProgress(card,h,report){
 const current=report.current;
 const schedule=h.schedule;
 if(current){
  const progress=el('section',card,undefined,'hd-period-progress');
  const percent=current.reached?100:Math.min(99,Math.round(current.amount/schedule.target*100));
  const summary=el('p',progress,undefined,'hd-period-summary');
  el('span',summary,t('currentPeriod'));
  el('span',summary,t('periodProgress',{amount:periodAmount(h,current.amount),target:periodAmount(h,schedule.target),percent}));
  const bar=el('progress',progress);
  bar.max=100;
  bar.value=percent;
  bar.setAttribute('aria-label',t('currentPeriod'));
  const extra=current.amount-schedule.target;
  const goalAmount=value=>h.p.habit_type==='boolean'?quantityWithWord(value,'completionWord'):periodAmount(h,value);
  let status=t('goalRemaining',{amount:goalAmount(current.remaining)});
  if(current.reached){
   status=extra>0&&!targetReached(schedule.target,current.amount)
    ?t('goalExceeded',{amount:goalAmount(extra)}):t('goalReached');
  }
  el('p',progress,status+(current.partial?' · '+t('periodPartial'):''));
 }
}
function streakRows(current,misses,max,count,includeCurrent){
 const rows=[];
 if(includeCurrent)rows.push([t('currentStreak'),count(current)],[t('currentMisses'),count(misses)]);
 rows.push([t('longestStreak'),count(max)]);
 return rows;
}
function dailyStats(h){
 const cacheKey=h.p.file.path+'|'+month;
 if(!cache.has(cacheKey))cache.set(cacheKey,calendarStatistics(h,today,month));
 return cache.get(cacheKey);
}
function renderCalendarStats(card,h,report){
 const currentMonth=month===today.slice(0,7);
 const mode=h.schedule.mode;
 const events=mode==='event';
 const count=n=>quantityWithWord(n,report?'periodWord':'dayWord');
 const rows=[[t('start'),dateLabel(h.start)]];
 let summary;
 if(events){
  summary=eventStatistics(h,today,month,firstWeekday);
  if(currentMonth)rows.push([t('eventCurrentWeek'),count(summary.week)]);
 }else if(report){
  summary=report.closed;
  if(currentMonth&&report.current&&h.p.hide_progress_bar!==true){
   renderPeriodProgress(card,h,report);
  }
  rows.push(...streakRows(report.streak,report.misses,currentMonth?report.max:summary.max,count,currentMonth));
 }else{
  summary=dailyStats(h);
  rows.push(...streakRows(summary.current,summary.misses,summary.max,count,currentMonth));
 }
 rows.push([events?t('eventMonth'):t('calendarDoneMonth'),count(summary.month)]);
 if(!events)rows.push([t('calendarMissesMonth'),count(summary.monthMisses)]);
 else if(h.p.count_no_event===true)rows.push([t('countNoEvent'),count(summary.noEvent),t('countNoEventHint')]);
 rows.push([t('calendarYear'),count(summary.year)],[t('calendarTotal'),count(summary.total)]);
 statsList(card,rows);
}

function renderNumberStats(card,h,report){
 const currentMonth=month===today.slice(0,7);
 const stats=dailyStats(h);
 const days=n=>quantityWithWord(n,'dayWord');
 const rows=[[t('start'),dateLabel(h.start)]];
 if(report){
  if(currentMonth&&report.current&&h.p.hide_progress_bar!==true){
   renderPeriodProgress(card,h,report);
  }
  const periods=n=>quantityWithWord(n,h.schedule.unit==='week'&&h.schedule.length===1?'weekWord':'periodWord');
  rows.push(...streakRows(report.streak,report.misses,currentMonth?report.max:report.closed.max,periods,currentMonth));
 }else{
  rows.push(...streakRows(stats.current,stats.misses,stats.max,days,currentMonth));
 }
 rows.push([t('calendarDoneMonth'),days(stats.month)]);
 if(!currentMonth)rows.push([t('calendarMissesMonth'),days(stats.monthMisses)]);
 rows.push(
  [t('totalDone'),days(stats.total)],
  [t('monthSum'),fmt(stats.monthSum)+' '+h.p.unit],
  [t('totalSum'),fmt(stats.sum)+' '+h.p.unit]
 );
 statsList(card,rows);
}

function renderCard(grid,h,type,showCalendarMode){
 const card=el('article',grid,undefined,'hd-card');
 link(el('h3',card),h.p.file.path,h.p.habit_name);
 if(h.schedule.error){
  el('p',card,h.schedule.error,'hd-muted');
  return;
 }
 const mode=h.schedule.mode;
 const report=mode==='period'?periodReport(h,today,month):null;
 if(mode==='event')el('p',card,t('eventTracking'),'hd-muted');
 if(mode==='daily'&&showCalendarMode)el('p',card,t('dailyCalendar'),'hd-muted');
 if(report){
  const {unit,length,target}=h.schedule;
  const amount=type==='boolean'?quantityWithWord(target,'dayWord'):periodAmount(h,target);
  const duration=quantityWithWord(length,unit==='week'?'weekDuration':'dayWord');
  el('p',card,unit==='week'&&length===1?t('weeklyGoal',{amount}):t('periodGoal',{duration,amount}),'hd-muted');
 }
 if(type==='boolean'){
  renderCalendar(card,h,report);
  renderCalendarStats(card,h,report);
  return;
 }
 renderNumber(card,h);
 renderNumberStats(card,h,report);
}

render();
if(previousView){
 previousView.dispose();
 previousView.root.remove();
}
dv.container.__habitDashboardView=view;
}
}

return startDashboard();
