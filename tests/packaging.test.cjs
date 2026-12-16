const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {build}=require('../scripts/build.cjs'),{crc32}=require('../scripts/zip.cjs');
const {fixture,mount,walk}=require('./helpers.cjs');
const root=path.join(__dirname,'..'),version=require('../package.json').version;
const read=p=>fs.readFileSync(path.join(root,p));
function entries(language){const b=read('dist/habit-dashboard-v'+version+'.zip'),out=new Map();let i=0;while(b.readUInt32LE(i)===0x04034b50){const size=b.readUInt32LE(i+18),names=b.readUInt16LE(i+26),extra=b.readUInt16LE(i+28),name=b.subarray(i+30,i+30+names).toString(),start=i+30+names+extra,raw=zlib.inflateRawSync(b.subarray(start,start+size));a.equal(crc32(raw),b.readUInt32LE(i+14));out.set(name,raw);i=start+size;}a.equal(b.readUInt32LE(i),0x02014b50);a.equal(b.readUInt32LE(b.length-22),0x06054b50);return out;}
test('ZIP CRC matches the standard reference vector',()=>{a.equal(crc32(Buffer.from('123456789')),0xcbf43926);});
test('single English-default ZIP contains both Help languages, switching instructions and 4 demos',()=>{
 for(const language of ['en']){
  const files=entries(language);a.equal(files.size,10);a.ok(files.has('.obsidian/snippets/habit-dashboard.css'));a.ok(files.has('Habit Dashboard/Help.ru.md'));a.ok(files.has('Habit Dashboard/Help.en.md'));
  a.match(files.get('Habit Dashboard/Dashboard.md').toString(),/^---\nlanguage: en\n/);
  a.match(files.get('Habit Dashboard/Help.en.md').toString(),/^# Help[^\n]+\n\n## Change language\n\n[^\n]+language: ru/);
  a.match(files.get('Habit Dashboard/Help.ru.md').toString(),/^# Помощь[^\n]+\n\n## Смена языка\n\n[^\n]+language: en/);
  for(const lang of ['ru','en']){const help=files.get('Habit Dashboard/Help.'+lang+'.md').toString();a.match(help,/habit_name/);a.match(help,/habit_id/);a.match(help,/Чтение.md/);}
  a.equal(files.has('Habit Dashboard/Help.md'),false);
  a.equal(files.has('BUILD.json'),false);a.equal(files.has('TESTING.md'),false);
  a.match(files.get('README.md').toString(),/\[Русская инструкция\]\(README.ru.md\)/);
  a.match(files.get('README.ru.md').toString(),/\[English instructions\]\(README.md\)/);
  a.deepEqual([...files.keys()].filter(p=>/^Habit Dashboard\/Help.*\.md$/.test(p)).sort(),['Habit Dashboard/Help.en.md','Habit Dashboard/Help.ru.md']);
  for(const [file,heading,first] of [
   ['README.md','Installation','Back up your Obsidian Vault.'],
   ['README.ru.md','Установка','Сделайте резервную копию хранилища Obsidian (Obsidian Vault).']
  ]){
   const lines=files.get(file).toString().split('\n');
   a.equal(lines[0],'# Obsidian Habit Dashboard '+version);
   a.equal(lines[4],'## '+heading);
   a.equal(lines[6],'1. '+first);
   a.doesNotMatch(lines.join('\n'),/Habit Dashboard\/Help\.md/);
  }
  a.match(files.get('Habit Dashboard/Dashboard.md').toString().split('---')[1],/^week_start: monday$/m);
  a.equal((files.get('README.ru.md').toString().match(/Vault/g)||[]).length,1);
  a.doesNotMatch(files.get('Habit Dashboard/Dashboard.md').toString().split('---')[1],/^date_format:/m);
  const periodDemo=files.get('Habit Dashboard/Habits/Meditation.md').toString();
  a.match(periodDemo,/^period_anchor:$/m);
  a.match(periodDemo,/^hide_progress_bar: false$/m);
  a.match(files.get('Habit Dashboard/Habits/Walking.md').toString(),/^count_no_event: false$/m);
  const habits=[...files].filter(([p])=>p.includes('/'+(language==='ru'?'Привычки':'Habits')+'/'));a.equal(habits.length,4);a.equal(habits.filter(([,b])=>b.toString().includes('habit_type: boolean')).length,3);
  for(const [filename,data]of files){a.equal(filename.startsWith('/'),false);a.equal(filename.split('/').includes('..'),false);a.deepEqual(data,read('dist/'+language+'/'+filename));if(filename.endsWith('.md'))a.doesNotMatch(data.toString(),/\{\{\w+\}\}/);}
 }
});
test('release and legacy Russian fixture embed the same logic and catalogs',()=>{
 const ru=read('dist/fixtures/ru/Habit Dashboard/Дашборд.md').toString().split('```dataviewjs\n')[1].split('\n```')[0],en=read('dist/en/Habit Dashboard/Dashboard.md').toString().split('```dataviewjs\n')[1].split('\n```')[0];
 a.equal(ru.split('\n').slice(1).join('\n'),en.split('\n').slice(1).join('\n'));a.equal(JSON.parse(read('dist/BUILD.json')).version,version);
});
test('test fixtures retain their fixed journals in both languages',()=>{
 const canonical=JSON.parse(read('examples/habits.json'));
 for(const language of ['ru','en'])for(const h of canonical){const folder=language==='ru'?'Привычки':'Habits',text=read('dist/fixtures/'+language+'/Habit Dashboard/'+folder+'/'+h.names[language]+'.md').toString();a.ok(text.includes('habit_id: '+h.habit_id));const rows=[...text.matchAll(/^- \[date:: ([^\]]+)\] \[value:: ([^\]]+)\]$/gm)].map(m=>({date:m[1],value:m[2]==='true'?true:m[2]==='false'?false:Number(m[2])}));a.deepEqual(rows,h.records);}
});
test('a January build has three populated demo months and reaches both past months',t=>{
 t.after(()=>build());
 build({now:new Date(2027,0,3,12)});
 const files=entries('en');
 const folder='Habit Dashboard/Habits';
 const pages=[...files.keys()].filter(name=>name.startsWith(folder+'/'))
  .map(name=>fixture(path.join(root,'dist/en',name),folder));
 const today='2027-01-03';
 a.equal(pages.length,4);
 for(const page of pages){
  a.equal(page.start_date,'2026-11-01');
  const dates=page.file.lists.map(row=>row.date);
  a.deepEqual([...new Set(dates.map(date=>date.slice(0,7)))],['2026-11','2026-12','2027-01']);
  a.ok(dates.every(date=>date>=page.start_date&&date<=today));
 }
 for(const readme of ['README.md','README.ru.md'])a.match(files.get(readme).toString(),/`2027-01`/);
 const view=mount(pages,{}, {packageLanguage:'en',today});
 const previous=()=>walk(view).find(node=>node.tag==='button'&&node.textContent==='← Previous');
 for(const month of ['2026-12','2026-11']){
  a.equal(previous().disabled,false);
  previous().onclick();
  a.equal(view.__habitDashboardMonth,month);
  a.equal(walk(view).filter(node=>node.tag==='article').length,4);
  a.equal(walk(view).some(node=>node.className==='hd-diagnostics'),false);
 }
 a.equal(previous().disabled,true);
});
test('build produces one deterministic install ZIP and matching checksum for the same date',t=>{
 t.after(()=>build());
 const now=new Date(2027,0,3,12);
 const filename='dist/habit-dashboard-v'+version+'.zip';
 build({now});
 const before=read(filename);
 build({now});
 a.deepEqual(read(filename),before);
 a.deepEqual(fs.readdirSync(path.join(root,'dist')).filter(f=>f.endsWith('.zip')),['habit-dashboard-v'+version+'.zip']);
 for(const line of read('dist/SHA256SUMS.txt').toString().trim().split('\n')){const [sha,file]=line.split('  ');a.equal(crypto.createHash('sha256').update(read('dist/'+file)).digest('hex'),sha);}
});
