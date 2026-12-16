const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {flush,loadPages,mount,walk}=require('./helpers.cjs');

const dashboardPath='Habit Dashboard/Dashboard.md';
const activeFile={path:dashboardPath,extension:'md'};
const samplePages=loadPages('en');
const find=(root,tag,label)=>walk(root).find(node=>node.tag===tag&&node.textContent===label);
const category=root=>walk(root).find(node=>node.className==='hd-category-filter')?.children[0];
function parseSimpleYaml(source){
 return Object.fromEntries(source.split(/\r?\n/).map(row=>{
  const [key,value]=row.split(/:\s+/,2);
  if(value==='true'||value==='false')return [key,value==='true'];
  return [key,value?.replace(/^"|"$/g,'')];
 }));
}

test('reinstall honors the actual English note on first render even when both indexes still report Russian',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../dist/fixtures/en',dashboardPath),'utf8');
 const stale={language:'ru',habits_folder:'Привычки'};
 const queries=[];
 const requestedPaths=[];
 const root=mount(samplePages,{},{
  packageLanguage:'en',currentFilePath:dashboardPath,
  current:()=>({...stale,file:{path:dashboardPath,folder:'Habit Dashboard'}}),
  app:{
   metadataCache:{getCache:()=>({frontmatter:stale})},
   vault:{
    getAbstractFileByPath(requested){requestedPaths.push(requested);return requested===dashboardPath?activeFile:null;},
    read:async file=>{assert.equal(file,activeFile);return source;}
   }
  },
  require:()=>({parseYaml:parseSimpleYaml}),
  onPages:query=>queries.push(query)
 });
 assert.equal(find(root,'h1','Мои привычки'),undefined);
 await flush();
 assert.ok(find(root,'h1','My habits'));
 assert.equal(find(root,'h1','Мои привычки'),undefined);
 assert.equal(find(root,'a','Help').attrs['data-href'],'Habit Dashboard/Help.en.md');
 assert.equal(walk(root).filter(node=>node.tag==='article').length,4);
 assert.deepEqual(requestedPaths,[dashboardPath,...samplePages.map(page=>page.file.path)]);
 assert.deepEqual(queries,['"Habit Dashboard/Habits"']);
});

test('a newly saved Russian language wins over the former English index without moving habits',async()=>{
 const root=mount(samplePages,{language:'en',date_format:'DD:MM:YYYY'},{
  packageLanguage:'en',currentFilePath:dashboardPath,
  app:{vault:{getAbstractFileByPath:()=>activeFile,read:async()=> '---\nlanguage: ru\nhabits_folder: Habits\n---\n'}},
  require:()=>({parseYaml:parseSimpleYaml})
 });
 await flush();
 assert.ok(find(root,'h1','Мои привычки'));
 assert.ok(find(root,'dd','01.11.2026'));
 assert.equal(find(root,'a','Помощь').attrs['data-href'],'Habit Dashboard/Help.ru.md');
});

test('no dashboard is mounted after the note closes during the file read',async()=>{
 const cleanups=[];
 let finishRead;
 const pending=new Promise(resolve=>{finishRead=resolve;});
 const root=mount(samplePages,{},{
  packageLanguage:'en',currentFilePath:dashboardPath,component:{register(fn){cleanups.push(fn);}},
  app:{vault:{getAbstractFileByPath:()=>activeFile,read:()=>pending}},
  require:()=>({parseYaml:parseSimpleYaml})
 });
 cleanups.forEach(fn=>fn());
 finishRead('---\nlanguage: en\n---\n');
 await flush();
 assert.equal(root.children.length,0);
});

test('category survives new views, uses the same value across languages, and is scoped to its dashboard',()=>{
 const stored=new Map();
 const open=(notes=samplePages,language='en',note=dashboardPath)=>mount(notes,{language},{
  packageLanguage:'en',currentFilePath:note,
  app:{
   loadLocalStorage:key=>stored.get(key),
   saveLocalStorage:(key,value)=>value===null?stored.delete(key):stored.set(key,value)
  }
 });
 const first=open();
 const filter=category(first);
 filter.value='category:leisure';
 filter.onchange();
 assert.equal(stored.size,1);
 assert.equal(walk(first).filter(node=>node.tag==='article').length,2);
 const reopened=open(samplePages,'ru');
 assert.equal(category(reopened).value,'category:leisure');
 assert.equal(walk(reopened).filter(node=>node.tag==='article').length,2);
 assert.equal(category(open(samplePages,'en','Habit Dashboard/Other.md')).value,'all');

 // An incomplete index or a removed category must never leave a blank dashboard.
 assert.equal(category(open(samplePages.filter(note=>note.category==='Health'))).value,'all');
 assert.equal(category(open([])),undefined);
 assert.equal(category(open()).value,'category:leisure');

 const reset=category(reopened);
 reset.value='all';
 reset.onchange();
 assert.equal(stored.size,0);
 assert.equal(category(open()).value,'all');
});

test('category filtering still works in the current view if local storage is unavailable',()=>{
 const root=mount(samplePages,{},{
  packageLanguage:'en',
  app:{loadLocalStorage(){throw Error('Unavailable');},saveLocalStorage(){throw Error('Unavailable');}}
 });
 const filter=category(root);
 filter.value='category:health';
 filter.onchange();
 assert.equal(category(root).value,'category:health');
 assert.equal(walk(root).filter(node=>node.tag==='article').length,2);
});

test('an older startup read cannot mount over a newer render on the same container',async()=>{
 let finishOldRead;
 const oldRead=new Promise(resolve=>{finishOldRead=resolve;});
 const services=source=>({
  packageLanguage:'en',currentFilePath:dashboardPath,
  app:{vault:{getAbstractFileByPath:()=>activeFile,read:()=>source}},
  require:()=>({parseYaml:parseSimpleYaml})
 });
 const root=mount(samplePages,{},services(oldRead));
 const newSource=Promise.resolve('---\nlanguage: en\n---\n');
 mount(samplePages,{},{...services(newSource),container:root});
 await flush();
 assert.ok(find(root,'h1','My habits'));
 finishOldRead('---\nlanguage: ru\n---\n');
 await flush();
 assert.equal(root.children.length,1);
 assert.equal(find(root,'h1','Мои привычки'),undefined);
});

test('replaced event note uses its saved November start and remains editable despite a stale October index',async()=>{
 const event=samplePages.find(page=>page.habit_id==='walking');
 const indexed={...event,start_date:'2026-10-01'};
 const eventFile={path:event.file.path,extension:'md'};
 const existing=fs.readFileSync(path.join(__dirname,'../dist/fixtures/en',eventFile.path),'utf8');
 let source=existing,writes=0;
 const dashboard='---\nlanguage: ru\nhabits_folder: Habits\n---\n';
 const parseYaml=text=>{
  const values=parseSimpleYaml(text);
  if(values.start_date)values.start_date=new Date(values.start_date+'T00:00:00Z');
  if(values.order)values.order=Number(values.order);
  return values;
 };
 const root=mount([indexed],{language:'en'},{
  packageLanguage:'en',currentFilePath:dashboardPath,
  app:{vault:{
   getAbstractFileByPath:file=>file===dashboardPath?activeFile:file===eventFile.path?eventFile:null,
   read:async file=>file===activeFile?dashboard:source,
   process:async(file,update)=>{assert.equal(file,eventFile);source=update(source);writes++;return source;}
  }},
  require:()=>({parseYaml})
 });
 await flush();
 assert.ok(find(root,'dd','01.11.2026'));
 assert.equal(find(root,'dd','01.10.2026'),undefined);
 assert.ok(find(root,'button','← Предыдущий').disabled);
 const date=walk(root).find(node=>node.attrs['data-hd-date']==='2026-11-05');
 date.onclick();
 await flush();
 const save=find(root.testBody,'button','Было событие');
 assert.equal(save.disabled,false);
 await save.onclick();
 assert.equal(writes,1);
 assert.equal(source.split('\n---\n')[0],existing.split('\n---\n')[0]);
 assert.match(source,/\[date:: 2026-11-05\] \[value:: true\]/);
 assert.ok(find(root,'dd','01.11.2026'));
});

test('reopening under the changed start reads the file again and leaves the date unchanged on a later write conflict',async()=>{
 const event=samplePages.find(page=>page.habit_id==='walking');
 const file={path:event.file.path,extension:'md'};
 let source=fs.readFileSync(path.join(__dirname,'../dist/fixtures/en',file.path),'utf8');
 const readProperties=text=>{
  const props=parseSimpleYaml(text);
  if(props.order)props.order=Number(props.order);
  return props;
 };
 let writes=0;
 const app={vault:{
  getAbstractFileByPath:key=>key===dashboardPath?activeFile:key===file.path?file:null,
  read:async object=>object===activeFile?'---\nlanguage: en\n---\n':source,
  process:async(object,update)=>{source=update(source);writes++;return source;}
 }};
 const open=()=>mount([event],{},{packageLanguage:'en',currentFilePath:dashboardPath,app,require:()=>({parseYaml:readProperties})});
 const first=open();
 await flush();
 const date=walk(first).find(node=>node.attrs['data-hd-date']==='2026-11-05');
 date.onclick();
 await flush();
 const yes=find(first.testBody,'button','Event happened');
 assert.equal(yes.disabled,false);
 source=source.replace('start_date: 2026-11-01','start_date: 2026-11-04');
 const edited=source;
 await yes.onclick();
 assert.equal(writes,0);
 assert.equal(source,edited);
 const reopened=open();
 await flush();
 assert.ok(find(reopened,'dd','2026-11-04'));
 assert.ok(walk(reopened).find(node=>node.attrs['data-hd-date']==='2026-11-02').disabled);
});

test('Dataview refresh keeps the confirmed calendar visible during source reads and preserves month changes',async()=>{
 const event=samplePages.find(page=>page.habit_id==='walking');
 const indexed={...event,start_date:'2026-10-01'};
 const eventFile={path:event.file.path,extension:'md'};
 let source=fs.readFileSync(path.join(__dirname,'../dist/fixtures/en',eventFile.path),'utf8').replace('start_date: 2026-11-01','start_date: 2026-10-01');
 const note='---\nlanguage: en\n---\n';
 let heldRead;
 const app={vault:{
  getAbstractFileByPath:path=>path===dashboardPath?activeFile:path===eventFile.path?eventFile:null,
  read:async file=>file===activeFile?heldRead??note:source,
  process:async(file,update)=>{source=update(source);return source;}
 }};
 const parseYaml=text=>{const props=parseSimpleYaml(text);if(props.order)props.order=Number(props.order);return props;};
 const options={packageLanguage:'en',currentFilePath:dashboardPath,app,require:()=>({parseYaml})};
 const root=mount([indexed],{},options);
 await flush();
 const date=()=>walk(root).find(n=>n.attrs['data-hd-date']==='2026-11-05');
 date().onclick();
 await flush();
 await find(root.testBody,'button','Event happened').onclick();
 assert.ok(date().className.includes('hd-done'));

 let finish;
 heldRead=new Promise(resolve=>{finish=resolve;});
 const previous=root.children[0];
 const withNewEntry={...indexed,file:{...indexed.file,lists:[...indexed.file.lists,{date:'2026-11-05',value:true,line:25}]}};
 root.replaceChildren();
 mount([withNewEntry],{},{...options,container:root});
 assert.deepEqual(root.children,[previous]);
 assert.ok(date().className.includes('hd-done'));
 find(root,'button','← Previous').onclick();
 assert.equal(root.__habitDashboardMonth,'2026-10');

 finish(note);
 await flush();
 assert.equal(root.children.length,1);
 assert.notEqual(root.children[0],previous);
 assert.equal(root.__habitDashboardMonth,'2026-10');
 find(root,'button','Current month').onclick();
 assert.ok(date().className.includes('hd-done'));
});

test('refresh defers replacement while a numeric entry dialog is open',async()=>{
 const reading=samplePages.find(page=>page.habit_id==='reading');
 const options={packageLanguage:'en',currentFilePath:dashboardPath};
 const root=mount([reading],{},options);
 find(root,'button','Add record').onclick();
 const dialog=root.testBody.children[0];
 const amount=walk(dialog).find(n=>n.type==='text');
 amount.value='12.5';
 const previous=root.children[0];

 root.replaceChildren();
 mount([reading],{},{...options,container:root});
 assert.deepEqual(root.children,[previous]);
 assert.deepEqual(root.testBody.children,[dialog]);
 assert.equal(amount.value,'12.5');

 find(dialog,'button','Cancel').onclick();
 await flush();
 assert.equal(root.testBody.children.length,0);
 assert.equal(root.children.length,1);
 assert.notEqual(root.children[0],previous);
});
