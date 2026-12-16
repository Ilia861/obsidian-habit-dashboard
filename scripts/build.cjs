const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {validate}=require('./validate-locales.cjs'),{zip}=require('./zip.cjs');
const root=path.join(__dirname,'..'),pkg=require('../package.json');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function templates(text,vars){return text.replace(/\{\{(\w+)\}\}/g,(_,key)=>{if(!Object.hasOwn(vars,key))throw Error('Unknown template variable: '+key);return vars[key];});}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en')).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
function demoHistory(habits,months,today){
 return habits.map(habit=>{
  const sampleMonth=habit.records.at(-1).date.slice(0,7);
  const sample=habit.records.filter(record=>record.date.startsWith(sampleMonth));
  const records=months.flatMap(month=>sample.map(record=>({
   date:month+record.date.slice(7),
   value:record.value
  }))).filter(record=>record.date<=today);
  return {...habit,start_date:months[0]+'-01',records};
 });
}
function build({testFixtures=false,now=new Date()}={}){
 const catalogs=validate(),sources=Object.fromEntries(['i18n','core','editor','view'].map(name=>[name,read('src/'+name+'.js')]));
 const habitData=JSON.parse(read('examples/habits.json')),checksums=[];
 const year=now.getFullYear(),month=now.getMonth();
 const months=[2,1,0].map(offset=>new Date(Date.UTC(year,month-offset,1)).toISOString().slice(0,7));
 const today=months[2]+'-'+String(now.getDate()).padStart(2,'0');
 // Remove only our generated release archives so previous bilingual builds cannot leak into a release.
 const dist=path.join(root,'dist');fs.mkdirSync(dist,{recursive:true});
 for(const name of fs.readdirSync(dist))if(/^habit-dashboard-v[0-9][A-Za-z0-9.+-]*\.zip$/.test(name))fs.unlinkSync(path.join(dist,name));
 const targets=[{language:'en',fixture:false,habits:demoHistory(habitData,months,today)}];
 // Keep fixed journal dates for the view and legacy compatibility tests.
 if(testFixtures)for(const language of ['ru','en'])targets.push({language,fixture:true,habits:habitData});
 for(const {language,fixture,habits} of targets){
  const defaults={language,habitsFolder:language==='ru'?'Привычки':'Habits',dashboardName:language==='ru'?'Дашборд.md':'Dashboard.md'};
  const dest=fixture?path.join(dist,'fixtures',language):path.join(dist,language);
  fs.mkdirSync(dest,{recursive:true});
  const folder='Habit Dashboard';
  const vars={version:pkg.version,language,habitsFolder:defaults.habitsFolder,dashboardName:defaults.dashboardName,folder,demoMonth:fixture?'2026-11':months[2]};
  const code='const PACKAGE_DEFAULTS='+JSON.stringify(defaults)+';\nconst CATALOGS='+JSON.stringify(catalogs)+';\n'+sources.i18n+'\n// ENGINE-BEGIN\n'+sources.core+'// ENGINE-END\n\n// EDIT-BEGIN\n'+sources.editor+'// EDIT-END\n\n'+sources.view;
  const note='---\nlanguage: '+language+'\nhabits_folder: "'+defaults.habitsFolder+'"\nweek_start: monday\ncssclasses:\n  - habit-dashboard-page\n---\n\n# Habit Dashboard\n\n```dataviewjs\n'+code+'\n```\n';
  const files=new Map([[folder+'/'+defaults.dashboardName,note],['.obsidian/snippets/habit-dashboard.css',read('src/styles.css')]]);
  for(const lang of ['ru','en'])files.set(folder+'/Help.'+lang+'.md',templates(read('docs/'+lang+'/Help.md'),vars));
  files.set('README.md',templates(read('docs/en/INSTALL.md'),vars));
  files.set('README.ru.md',templates(read('docs/ru/INSTALL.md'),vars));
  for(const habit of habits){
   const meta='---\nhabit_id: '+habit.habit_id+'\nhabit_name: '+JSON.stringify(habit.names[language])+'\nhabit_type: '+habit.habit_type+'\nstart_date: '+habit.start_date+'\norder: '+habit.order+'\n'+(habit.habit_type==='number'?'unit: '+JSON.stringify(habit.units[language])+'\n':'')+'---\n\n## '+catalogs[language].journalHeading+'\n\n';
   const properties=language==='en'?Object.entries(habit.demo_properties??{}):[];
   const demoMeta=properties.map(([name,value])=>name+':'+(value==null?'':' '+JSON.stringify(value))+'\n').join('');
   const records=habit.records.map(r=>'- [date:: '+r.date+'] [value:: '+String(r.value)+']').join('\n')+'\n';
   files.set(folder+'/'+defaults.habitsFolder+'/'+habit.names[language]+'.md',meta.replace('\n---\n','\n'+demoMeta+'---\n')+records);
  }
  // Remove stale generated files only inside this package's own dist subdirectory.
  for(const file of walk(dest))if(!files.has(path.relative(dest,file).split(path.sep).join('/')))fs.unlinkSync(file);
  for(const [file,content]of files){const target=path.join(dest,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);}
  if(fixture)continue;
  const filename='habit-dashboard-v'+pkg.version+'.zip';const archive=zip([...files].sort(([a],[b])=>a.localeCompare(b,'en')));
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});fs.writeFileSync(path.join(root,'dist',filename),archive);
  checksums.push(crypto.createHash('sha256').update(archive).digest('hex')+'  '+filename);
  console.log(filename+': '+files.size+' files');
 }
 const manifest={version:pkg.version,language:'en',sharedSourceSha256:crypto.createHash('sha256').update(Object.values(sources).join('\n')).digest('hex')};
 fs.writeFileSync(path.join(root,'dist','BUILD.json'),JSON.stringify(manifest,null,2)+'\n');
 fs.writeFileSync(path.join(root,'dist','SHA256SUMS.txt'),checksums.join('\n')+'\n');
 fs.writeFileSync(path.join(root,'dist','RELEASE.md'),templates(read('docs/en/RELEASE.md'),{version:pkg.version}));
}
module.exports={build,templates};if(require.main===module)build({testFixtures:process.argv.includes('--test-fixtures')});
