const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const scripts=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]).join('\n');
const elements=new Map(),captured=[],blobs=[];
function el(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',textContent:'',style:{},disabled:false,dataset:{},parentNode:{insertBefore(){},appendChild(){}},appendChild(){},closest(){return null},focus(){},select(){},addEventListener(){},insertAdjacentHTML(position,html){this.innerHTML+=html},setAttribute(){},getAttribute(){return ''},querySelector(){return null},querySelectorAll(){return []},classList:{add(){},remove(){}},click(){}});return elements.get(id)}
const context=vm.createContext({console,Blob,URL:{createObjectURL(b){blobs.push(b);return 'blob:sample'}},document:{getElementById:el,querySelector(){return null},querySelectorAll(){return []},addEventListener(){},createElement(){return el('created-node')}},window:{addEventListener(){}},navigator:{},sessionStorage:{getItem(){return null},setItem(){},removeItem(){}},localStorage:{getItem(){return null},setItem(){},removeItem(){}},setTimeout(){return 1},clearTimeout(){},setInterval(){return 1},clearInterval(){},prompt(){return 'Bilik Pemulihan'},confirm(){return true},fetch(){throw Error('Live requests prohibited')},captured});
context.window=context;context.addEventListener=()=>{};context.document.body=el('body');context.document.documentElement=el('html');context.location={protocol:'file:',hostname:'localhost'};
vm.runInContext(scripts,context);
vm.runInContext(`toast=()=>{};injectEditCoverUI=()=>{};setEditCoverPreview=()=>{};api=async payload=>{captured.push(payload);return payload.action==='add_book_fast'?{ok:true,data:{id:4,item:{id:4,...payload.data},next_accession:'005'}}:{ok:true}};muatSemua=async()=>{};D.buku=[{id:1,no_perolehan:'001',no_panggilan:'500 ABC',judul:'Buku Lama',pengarang:'Penulis',tahun:'2026',punca:'PCG',harga_rm:0},{id:2,no_perolehan:'002',no_panggilan:'FM/ALI',judul:'Cerita',pengarang:'Ali',tahun:'2026',punca:'PCG',penempatan:'Pusat Sumber',rak:'Rak A2'},{id:3,no_perolehan:'003',no_panggilan:'400 LIM',judul:'Bahasa',pengarang:'Lim',penempatan:'Kelas',rak:'Cempaka'}]`,context);
function run(code){return vm.runInContext(code,context)}
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name)}
(async()=>{
await test('full inline JavaScript loads; legacy and assigned rows render',()=>{
 const rows=run('rowsB(D.buku)');assert(rows.includes('Belum ditetapkan'));assert(rows.includes('Rak A2'));assert.equal((rows.match(/<td\b/g)||[]).length,27);
 run('pgPerolehan()');assert(el('content').innerHTML.includes('flt-tempat'));assert(el('content').innerHTML.includes('eb-rak'));
});
await test('place and rack filtering, including unassigned books',()=>{
 el('src-b').value='';el('flt-k').value='';el('flt-p').value='';el('flt-tempat').value='Kelas';run('filtB()');assert(el('tbody-b').innerHTML.includes('Cempaka'));assert.equal((el('tbody-b').innerHTML.match(/<tr>/g)||[]).length,1);
 el('flt-tempat').value='__belum__';run('filtB()');assert(el('tbody-b').innerHTML.includes('Buku Lama'));
 el('flt-tempat').value='';el('src-b').value='rak a2';run('filtB()');assert(el('tbody-b').innerHTML.includes('Cerita'));
});
await test('edit preloads saved location and submits both fields',async()=>{
 await run('editB(2)');assert.equal(el('eb-tempat').value,'Pusat Sumber');assert.equal(el('eb-rak').value,'Rak A2');
 el('eb-tempat').value='Kelas';el('eb-rak').value='';await run('simpanEditB()');const req=captured.at(-1);assert.equal(req.action,'kemaskini');assert.equal(req.data.penempatan,'Kelas');assert.equal(req.data.rak,'');
});
await test('register sends location and optional rack; reset clears both',async()=>{
 run('pgDaftar()');assert(el('content').innerHTML.includes('db-tempat'));assert(el('content').innerHTML.includes('db-rak'));
 el('db-nop').value='004';el('db-npn').value='590 HAS';el('db-jdl').value='Baharu';el('db-tempat').value='Pusat Sumber';el('db-rak').value='Rak B1';await run('simpanBB()');
 assert.equal(captured.at(-1).data.penempatan,'Pusat Sumber');assert.equal(captured.at(-1).data.rak,'Rak B1');assert.equal(el('db-tempat').value,'');assert.equal(el('db-rak').value,'');
 el('db-rak').value='Rak A';assert.equal(run("bacaPenempatan('db')"),null);el('db-rak').value='';assert.equal(run("bacaPenempatan('db').rak"),'');
});
await test('custom place creation and case-insensitive de-duplication',()=>{
 el('db-tempat').value='Tahun 3 Melur 2027';const custom=run("bacaPenempatan('db',true)");assert.equal(custom.penempatan,'Tahun 3 Melur 2027');assert(!run("medanPenempatan('db')").includes('<select'));assert(run("medanPenempatan('db')").includes('required'));
 const arr=run("senaraiTempat('PUSAT SUMBER')");assert.equal(arr.filter(v=>v.toLowerCase()==='pusat sumber').length,1);
});
await test('OPAC and scan results expose home location',async()=>{
 el('opac-q').value='rak b1';await run('runOpac()');assert(el('opac-result').innerHTML.includes('Rak B1'));assert(el('opac-result').innerHTML.includes('Baharu'));
 run("cariScanWith('004')");assert(el('scan-result').innerHTML.includes('Rak B1'));assert(el('scan-result').innerHTML.includes('Pusat Sumber'));
});
await test('bulk import retains new fields; older imports remain compatible',()=>{
 el('paste-b').value='no_perolehan\tjudul\tpenempatan\trak\n005\tImport\tKelas\tTahun 4';run('prevPaste()');assert.equal(run('_impR[0].penempatan'),'Kelas');assert.equal(run('_impR[0].rak'),'Tahun 4');
 el('paste-b').value='no_perolehan\tjudul\n006\tImport Lama';run('prevPaste()');assert.equal(run('_impR[0].penempatan'),'');assert.equal(run('_impR[0].rak'),'');
});
await test('CSV preserves placement, quotes and zero price',async()=>{
 run(`D.buku.push({id:8,judul:'CSV',harga_rm:0,penempatan:'Kelas',rak:'Rak "A", 2'});eksCSV()`);const csv=await blobs.at(-1).text();assert(csv.includes('penempatan,rak'));assert(csv.includes('"Kelas","Rak ""A"", 2"'));assert(csv.includes('"0"'));
});
await test('location output escapes HTML and handles missing values',()=>{
 const value=run(`paparPenempatan({penempatan:'<img src=x onerror=alert(1)>',rak:'"&'})`);assert(value.includes('&lt;img'));assert(!value.includes('<img'));assert(run('paparPenempatan({})').includes('Belum ditetapkan'));
});
await test('placement filtering happens before pagination and persists across pages',()=>{
 const original=run('D.buku');run("D.buku=Array.from({length:70},(_,i)=>({id:i+100,no_perolehan:String(i+100),judul:'Buku '+i,no_panggilan:'500 TES',penempatan:i%2?'Kelas':'Pusat Sumber',rak:'Rak ujian'}));pgPerolehan()");
 el('src-b').value='';el('flt-k').value='';el('flt-tempat').value='Kelas';run('filtB()');assert.equal((el('tbody-b').innerHTML.match(/<tr>/g)||[]).length,30);assert(el('b-info').textContent.endsWith('daripada 35'));
 run('loadBooksPage(2)');assert.equal((el('tbody-b').innerHTML.match(/<tr>/g)||[]).length,5);assert(!el('tbody-b').innerHTML.includes('Pusat Sumber'));
 run('refreshPerolehanAfterEdit()');assert.equal((el('tbody-b').innerHTML.match(/<tr>/g)||[]).length,5);context.savedBooks=original;run('D.buku=savedBooks');
});
await test('public OPAC retains placement fields from public payload',async()=>{
 run("window._mR=_mR='opac';PUBLIC_BOOKS=[{id:90,judul:'Public Demo',no_perolehan:'90',penempatan:'Pusat Sumber',rak:'Rak Awam'}]");el('opac-q').value='rak awam';await run('runOpac()');assert(el('opac-result').innerHTML.includes('Rak Awam'));run("window._mR=_mR=''");
});
await test('registration rejects a blank location before calling the API',async()=>{
 run('pgDaftar()');el('db-nop').value='009';el('db-npn').value='500 TES';el('db-jdl').value='Wajib';el('db-tempat').value='   ';el('db-rak').value='';const before=captured.length;await run('simpanBB()');assert.equal(captured.length,before);
});
await test('direct row editor saves only placement and optional rack; cancel preserves data',async()=>{
 run('pgPerolehan();bukaSuntingPenempatan(3)');const key=run('kunciEditorPenempatan(3)');assert.equal(el(key+'-tempat').value,'Kelas');const before=run('JSON.stringify(D.buku.find(b=>b.id===3))');
 el(key+'-tempat').value='Tahun 4 Anggerik 2027';run('batalPenempatanSenarai(3)');assert.equal(run('JSON.stringify(D.buku.find(b=>b.id===3))'),before);assert.equal(el(key+'-editor').innerHTML,'');
 run('bukaSuntingPenempatan(3)');el(key+'-tempat').value='Tahun 4 Anggerik 2027';el(key+'-rak').value='';await run('simpanPenempatanSenarai(3)');assert.equal(captured.at(-1).data.penempatan,'Tahun 4 Anggerik 2027');assert.deepEqual(Object.keys(captured.at(-1).data).sort(),['penempatan','rak']);assert.equal(run('D.buku.find(b=>b.id===3).penempatan'),'Tahun 4 Anggerik 2027');assert(run('senaraiTempat()').includes('Tahun 4 Anggerik 2027'));
 const publicOutput=run('paparPenempatan(D.buku[0])');assert(!publicOutput.includes('Edit penempatan'));assert(run('rowsB(D.buku)').includes('Edit penempatan'));
});
await test('row save failure preserves data and a double click submits once',async()=>{
 const oldApi=context.api,key=run('kunciEditorPenempatan(3)'),before=run('D.buku.find(b=>b.id===3).penempatan');run('bukaSuntingPenempatan(3)');el(key+'-tempat').value='Tahun 5 2028';
 context.api=async()=>({ok:false,error:'Gagal ujian'});await run('simpanPenempatanSenarai(3)');assert.equal(run('D.buku.find(b=>b.id===3).penempatan'),before);assert.equal(el(key+'-simpan').disabled,false);
 let release,calls=0;context.api=()=>{calls++;return new Promise(r=>release=r)};const pending=run('simpanPenempatanSenarai(3)');await run('simpanPenempatanSenarai(3)');assert.equal(calls,1);release({ok:true});await pending;assert.equal(run('D.buku.find(b=>b.id===3).penempatan'),'Tahun 5 2028');context.api=oldApi;
});
const result={passed,method:'Node VM with simulated DOM and API; all production inline JavaScript evaluated',limitations:'No real browser layout, real Google Sheets, authentication or live deployment was tested.'};
if(process.env.SMARTLIB_VALIDATION_REPORT)fs.writeFileSync(process.env.SMARTLIB_VALIDATION_REPORT,JSON.stringify(result,null,2));console.log(`${passed} frontend checks passed.`);
})().catch(e=>{console.error(e);process.exitCode=1});
