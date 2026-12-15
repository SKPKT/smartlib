const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
class Sheet {
 constructor(rows,maxCols=26){this.rows=rows.map(r=>[...r]);this.maxCols=maxCols;this.maxRows=1000}
 getLastRow(){return this.rows.length}getLastColumn(){return Math.max(0,...this.rows.map(r=>r.length))}getMaxColumns(){return this.maxCols}getMaxRows(){return this.maxRows}setFrozenRows(){}
 insertColumnsAfter(after,count){assert.equal(after,this.maxCols);this.maxCols+=count}appendRow(row){this.rows.push([...row])}
 getDataRange(){return this.getRange(1,1,this.getLastRow(),this.getLastColumn())}
 getRange(row,col,nr=1,nc=1){
  const self=this,range={
   getValues(){return Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>self.rows[row-1+i]?.[col-1+j]??''))},
   getDisplayValues(){return range.getValues().map(r=>r.map(v=>String(v??'')))},
   setValues(values){assert.equal(values.length,nr);values.forEach((r,i)=>{assert.equal(r.length,nc);while(self.rows.length<row+i)self.rows.push([]);r.forEach((v,j)=>self.rows[row-1+i][col-1+j]=v)});return range},
   setValue(value){return range.setValues([[value]])},
   setFontWeight(){return range},setBackground(){return range},setFontColor(){return range},setHorizontalAlignment(){return range},setNumberFormat(){return range},
   createTextFinder(value){let entire=false;const matches=()=>range.getDisplayValues().flatMap((r,i)=>r.flatMap(v=>(entire?String(v)===String(value):String(v).toLowerCase().includes(String(value).toLowerCase()))?[{getRow(){return row+i}}]:[]));const finder={matchEntireCell(v){entire=v;return finder},findNext(){return matches()[0]||null},findAll(){return matches()}};return finder}
  };return range;
 }
}
let sheets={},released=0;const cacheData=new Map();
const cache={get:k=>cacheData.get(k)??null,put:(k,v)=>cacheData.set(k,v),remove:k=>cacheData.delete(k),removeAll:keys=>keys.forEach(k=>cacheData.delete(k))};
const spreadsheet={getSheetByName:name=>sheets[name]||null,insertSheet:name=>(sheets[name]=new Sheet([]))};
const ctx=vm.createContext({console,Logger:{log(){}},LockService:{getScriptLock(){return {waitLock(){},tryLock(){return true},releaseLock(){released++}}}},CacheService:{getScriptCache(){return cache}},SpreadsheetApp:{openById(){return spreadsheet},getActiveSpreadsheet(){return spreadsheet},flush(){}},Utilities:{formatDate(){return '2026-12-15'}},Session:{getScriptTimeZone(){return 'Asia/Kuala_Lumpur'}},MailApp:{sendEmail(){throw Error('No email allowed in tests')}},UrlFetchApp:{fetch(){throw Error('No external requests allowed in tests')}}});
const gs=process.env.SMARTLIB_CODE_GS_PATH||path.join(__dirname,'../Code.gs');vm.runInContext(fs.readFileSync(gs,'utf8'),ctx);
vm.runInContext('jOut=data=>({ok:true,data});jErr=error=>({ok:false,error})',ctx);
const cols=Array.from(vm.runInContext('COLS.buku',ctx)),oldCols=cols.filter(k=>!['penempatan','rak'].includes(k));
function bookRows(header,objects){return [header,...objects.map(o=>header.map(k=>o[k]??''))]}
function reset(objects=[],header=oldCols){cacheData.clear();sheets={'rekod perolehan buku':new Sheet(bookRows(header,objects),Math.max(header.length,1))};return sheets['rekod perolehan buku']}
function objects(sheet){return sheet.rows.slice(1).map(r=>Object.fromEntries(sheet.rows[0].map((k,i)=>[k,r[i]??''])))}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name)}
test('append-only migration preserves old data and repeats safely',()=>{
 const sheet=reset([{id:1,no_perolehan:'0001',judul:'Lama',harga_rm:0,cover_file_id:'keep'}]);const before=JSON.stringify(sheet.rows[1]);ctx.migrasiPenempatan();assert.equal(JSON.stringify(sheet.rows[1]),before);assert.equal(objects(sheet)[0].penempatan,'');const once=JSON.stringify(sheets);ctx.migrasiPenempatan();assert.equal(JSON.stringify(sheets),once);assert.equal(sheet.getLastColumn(),cols.length);
});
test('duplicate normalized headers block migration before any sheet changes',()=>{
 reset();sheets.pelupusan=new Sheet([['id','penempatan',' Penempatan ']]);const before=JSON.stringify(sheets);assert.throws(()=>ctx.migrasiPenempatan(),/berulang/);assert.equal(JSON.stringify(sheets),before);
});
test('fast registration requires placement and persists a new annual class name',()=>{
 const sheet=reset();const empty=ctx.addBookFast({no_perolehan:'0001',no_panggilan:'500 TES',judul:'Baharu',penempatan:'   '});assert.equal(empty.ok,false);assert.equal(sheet.rows.length,1);
 const saved=ctx.addBookFast({no_perolehan:'0001',no_panggilan:'500 TES',judul:'Baharu',penempatan:' Tahun   3 Melur 2027 ',rak:'',harga_rm:0});assert.equal(saved.ok,true);assert.equal(saved.data.item.penempatan,'Tahun 3 Melur 2027');assert.equal(ctx.getBook(saved.data.id).data.penempatan,'Tahun 3 Melur 2027');assert.equal(ctx.bacaSheetRawDisplay('buku')[0].penempatan,'Tahun 3 Melur 2027');
 const generic=ctx.tambah('buku',{judul:'Missing'});assert.equal(generic.ok,false);
});
test('actual header order and custom columns do not shift placement values',()=>{
 const header=['rak','judul','custom','id',...oldCols.filter(k=>!['judul','id'].includes(k)),'penempatan'];const sheet=reset([],header);ctx.tambah('buku',{id:2,judul:'Susunan',no_perolehan:'2',penempatan:'Bilik Pemulihan',rak:'Rak C'});const b=objects(sheet)[0];assert.equal(b.judul,'Susunan');assert.equal(b.rak,'Rak C');assert.equal(b.penempatan,'Bilik Pemulihan');assert.equal(b.custom,'');
});
test('inline partial edit retains metadata; later cover-only update retains location',()=>{
 const sheet=reset([{id:3,no_perolehan:'3',judul:'Kekal',isbn:'9781234567890',harga_rm:7.5,cover_url:'cover-original'}]);assert.equal(ctx.kemaskini('buku',3,{penempatan:'Tahun 4 Anggerik 2028',rak:'Rak B'}).ok,true);ctx.kemaskini('buku',3,{cover_file_id:'cover-updated'});const b=objects(sheet)[0];assert.equal(b.penempatan,'Tahun 4 Anggerik 2028');assert.equal(b.rak,'Rak B');assert.equal(b.judul,'Kekal');assert.equal(b.isbn,'9781234567890');assert.equal(b.harga_rm,7.5);assert.equal(b.cover_url,'cover-original');ctx.kemaskini('buku',3,{rak:''});assert.equal(objects(sheet)[0].rak,'');
 const fail=ctx.kemaskini('buku',3,{penempatan:'',rak:'Orphan'});assert.equal(fail.ok,false);assert.equal(objects(sheet)[0].penempatan,'Tahun 4 Anggerik 2028');
});
test('OPAC, detail, lightweight index and search carry locations without private fields',()=>{
 reset([{id:1,no_perolehan:'1',judul:'Umum',penempatan:'Tahun 2 Cempaka',rak:'Rak A',catatan:'Private note'},{id:2,no_perolehan:'2',judul:'Old'},{id:3,no_perolehan:'3',judul:'Disposed',status:'Dilupuskan',penempatan:'Stor'}],cols);
 const pub=ctx.bacaBukuPublic().data.buku;assert.equal(pub.length,2);assert.equal(pub[0].rak,'Rak A');assert(!('catatan' in pub[0]));assert(!('email' in pub[0]));assert.equal(ctx.getBookIndex(true).data.items[0].penempatan,'Tahun 2 Cempaka');assert.equal(ctx.getBook('1').data.rak,'Rak A');assert.equal(ctx.opacPublic('cempaka').data.length,1);assert.equal(ctx.searchBooks({q:'Rak A'}).data.items.length,1);
});
test('server placement filtering runs before pagination',()=>{
 reset(Array.from({length:70},(_,i)=>({id:i+1,no_perolehan:String(i+1),judul:'Buku '+i,penempatan:i%2?'Tahun 3':'Pusat Sumber'})),cols);const first=ctx.searchBooks({penempatan:'Tahun 3',page:1,limit:30,include_disposed:'1'}).data,second=ctx.searchBooks({penempatan:'Tahun 3',page:2,limit:30,include_disposed:'1'}).data;assert.equal(first.total,35);assert.equal(first.items.length,30);assert.equal(second.items.length,5);assert(second.items.every(b=>b.penempatan==='Tahun 3'));
});
test('import supports legacy blanks and rejects invalid location data atomically',()=>{
 const sheet=reset();ctx.importPukal('buku',[{id:1,judul:'Import Lama'},{id:2,judul:'Import Baharu',penempatan:'Kelas 2029',rak:'Rak 2'}]);assert.equal(objects(sheet)[0].penempatan,'');assert.equal(objects(sheet)[1].rak,'Rak 2');const count=sheet.rows.length;assert.throws(()=>ctx.importPukal('buku',[{id:3,judul:'Valid',penempatan:'PSS'},{id:4,judul:'Invalid',penempatan:'=1+1'}]),/tidak sah/);assert.equal(sheet.rows.length,count);assert.throws(()=>ctx.sanitize('buku',{rak:'x'.repeat(81)}),/tidak sah/);
});
test('updates invalidate the compact index and book caches',()=>{
 reset([{id:1,no_perolehan:'1',judul:'Cache',penempatan:'Tahun 2'}],cols);ctx.getBookIndex(true);assert(cacheData.has('book_index_v1_meta'));ctx.kemaskini('buku',1,{penempatan:'Tahun 3'});assert(!cacheData.has('book_index_v1_meta'));assert.equal(ctx.getBookIndex(false).data.items[0].penempatan,'Tahun 3');
});
test('disposal history preserves the actual current placement',()=>{
 reset([{id:1,no_perolehan:'1',judul:'Lupus',penempatan:'Tahun 3',rak:'Rak 7'}],cols);const usangCols=Array.from(vm.runInContext('COLS.bahan_usang_rosak',ctx));sheets.bahan_usang_rosak=new Sheet(bookRows(usangCols,[{id:10,buku_id:1,judul:'Lupus',status:'Diluluskan Untuk Pelupusan',cadangan_pelupusan:'Jualan Sisa'}]));ctx.catatLog=()=>{};
 const r=ctx.sahkanPelupusan(10,{kaedah:'Jualan Sisa',pegawai:'Pegawai Ujian'});assert.equal(r.ok,true,JSON.stringify(r));const h=objects(sheets.pelupusan)[0];assert.equal(h.penempatan,'Tahun 3');assert.equal(h.rak,'Rak 7');assert.equal(objects(sheets['rekod perolehan buku'])[0].status,'Dilupuskan');
});
test('existing session checks still reject unauthenticated placement writes',()=>{
 reset([{id:1,judul:'Protected'}],cols);const r=ctx.prosesPermintaan({action:'kemaskini',sheet:'buku',id:1,data:{penempatan:'Blocked'}});assert.equal(r.ok,false);assert.equal(objects(sheets['rekod perolehan buku'])[0].penempatan,'');
});
console.log(`${passed} backend checks passed with simulated Apps Script services. No live data or email calls.`);
