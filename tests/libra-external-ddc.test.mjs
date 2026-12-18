// Offline deterministic tests. Run: node tests/libra-external-ddc.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('../libra-external-ddc.js', import.meta.url), 'utf8');
const {suggestExternalDDC, isValidISBN} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

const originalFetch = globalThis.fetch;
let scenario = '';
const fixtures = {
  exact(url) {
    return url.includes('/api/books?')
      ? {'ISBN:9780140328721':{title:'Example',classifications:{dewey_decimal_class:['823.914']}}}
      : url.includes('search.json') ? {docs:[]} : {items:[]};
  },
  empty(){return {docs:[],items:[]};},
  title(){return {docs:[{title:'Panduan Membaca',ddc:['372.4'],key:'/works/OL123W',subject:['Reading instruction']}]};}
};
globalThis.fetch = async url => ({ok:true,status:200,json:async()=>fixtures[scenario](url)});
const cases = [
  ['ISBN catalog reference', 'exact', {isbn:'9780140328721',title:'Example'}, '823.914', 'high'],
  ['Malay fiction synopsis', 'empty', {title:'Dapur Emak',description:'Buku cerita bergambar',language:'ms',bookType:'fiction'}, '899.23', 'low'],
  ['Ambiguous title', 'empty', {title:'Dapur Emak'}, null],
  ['Recipe book', 'empty', {title:'Buku Resipi',description:'Koleksi resipi untuk memasak',bookType:'nonfiction'}, '641.5', 'medium'],
  ['Invalid ISBN', 'empty', {title:'Dapur Emak',isbn:'12345'}, null],
  ['Catalog title match', 'title', {title:'Panduan Membaca'}, '372.4', 'medium'],
  ['Generic title is not art', 'empty', {title:'The Art of Living'}, null]
];
let passes=0;
try{
  assert.equal(isValidISBN('9780140328721'),true);
  assert.equal(isValidISBN('9780140328722'),false);
  for(const [name,which,input,expected,confidence] of cases){
    scenario=which;
    const result=await suggestExternalDDC(input);
    assert.equal(result.recommendation?.code||null,expected,name);
    if(confidence)assert.equal(result.recommendation.confidence,confidence,name);
    if(name==='Invalid ISBN')assert.ok(result.warnings.some(x=>x.includes('ISBN tidak sah')));
    passes++;console.log('PASS '+name);
  }
}finally{globalThis.fetch=originalFetch;}
console.log(passes+'/'+cases.length+' tests passed (mocked HTTP, not live integration).');
