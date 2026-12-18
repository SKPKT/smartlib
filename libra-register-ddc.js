// Register-page integration: external cataloguing replaces weak keyword-only Auto DDC.
// Additive: existing stock registration, call-number generation, and teacher edits remain intact.
import {suggestExternalDDC} from './libra-external-ddc.js';
(() => {
  const cache = new Map();
  let serial = 0;
  const v = id => String(document.getElementById(id)?.value || '').trim();
  const add = (parent, tag, text) => {
    const el=document.createElement(tag);
    if(text != null) el.textContent=String(text);
    parent.appendChild(el);
    return el;
  };
  function attachSynopsis(){
    const title=document.getElementById('db-jdl');
    if(!title || document.getElementById('db-sinopsis'))return;
    const host=title.closest('.fg');
    if(!host)return;
    const field=document.createElement('div');
    field.className='fg';
    const label=add(field,'label','Sinopsis / jenis kandungan (untuk Auto DDC)');
    label.htmlFor='db-sinopsis';
    const ta=add(field,'textarea');
    ta.id='db-sinopsis';ta.rows=3;ta.maxLength=1800;
    ta.placeholder='Contoh: Buku cerita bergambar tentang anak membantu emak memasak, bukan buku resipi.';
    ta.style.cssText='width:100%;padding:9px;border:1px solid var(--bd);border-radius:8px;background:var(--inp);color:var(--tx);font:inherit;';
    add(field,'small','Sinopsis membantu membezakan buku cerita daripada buku fakta atau resipi.');
    host.insertAdjacentElement('afterend',field);
  }
  function inputs(){
    const old=window._lastIsbnMetadata||{};
    return {
      isbn:v('db-isbn')||old.isbn||'',
      title:v('db-jdl')||old.judul||old.title||'',
      authors:v('db-pgr')||old.pengarang||old.authors||'',
      publisher:v('db-pnb')||old.penerbit||old.publisher||'',
      description:v('db-sinopsis')||old.sinopsis||old.description||'',
      subjects:old.subjects||old.subjek||'',
      categories:old.categories||old.kategori||'',
      language:old.language||'',
      query:v('db-jdl')
    };
  }
  function applyCandidate(candidate) {
    const input=document.getElementById('db-ddc');
    if(!input)return;
    if(candidate.confidence==='low' && !window.confirm('Keyakinan DDC rendah. Pastikan GPM sudah menyemak sebelum menggunakan kod '+candidate.code+'. Teruskan?'))return;
    if(input.value.trim() && input.value.trim()!==candidate.code &&
      !window.confirm('Gantikan DDC '+input.value.trim()+' dengan '+candidate.code+'?'))return;
    input.value=candidate.code;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    if(typeof window.autoNP==='function')window.autoNP();
  }
  function renderAdvice(box,data){
    box.replaceChildren();
    const cls=data.recommendation;
    if(cls){
      const card=add(box,'div');
      card.className='al '+(cls.confidence==='high'?'a-ok':'a-wa');
      card.style.cssText='padding:9px;margin:4px 0;line-height:1.55';
      add(card,'strong','LIBRA Auto DDC: '+cls.code+' — '+cls.label);
      add(card,'div',cls.basis==='external-isbn'?'Sumber: Rekod katalog luar melalui ISBN':'Sumber: '+cls.source);
      add(card,'div','Keyakinan: '+(cls.confidence==='high'?'Tinggi':cls.confidence==='medium'?'Sederhana':'Rendah')+' — semak GPM');
      add(card,'small',cls.reason);
      const btn=add(card,'button','Guna Cadangan');
      btn.type='button';btn.className='btn b-gh b-xs';btn.style.marginLeft='8px';btn.onclick=()=>applyCandidate(cls);
    } else {
      const p=add(box,'div','DDC tidak dapat dikenal pasti. Tambah sinopsis atau semak katalog bersama GPM.');
      p.className='al a-wa';
    }
    for(const source of (data.sources||[])){
      const a=add(box,'a','Sumber: '+source.name);
      a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';
      a.style.cssText='display:block;margin-top:3px';
    }
    for(const item of (data.warnings||[])){
      const w=add(box,'small',item);w.style.cssText='display:block;color:var(--mu);margin-top:3px';
    }
  }
  async function autoDDC(){
    attachSynopsis();
    const box=document.getElementById('ddc-suggest');
    if(!box)return null;
    const payload=inputs();
    if(!payload.isbn && !payload.title && !payload.description){
      box.textContent='Masukkan ISBN, tajuk atau sinopsis dahulu.';
      return null;
    }
    const serialNow=++serial;
    box.textContent='Menyemak metadata ISBN, katalog luar dan kandungan...';
    try {
      const key=JSON.stringify(payload);
      let data=cache.get(key);
      if(!data){data=await suggestExternalDDC(payload);if(cache.size>20)cache.clear();cache.set(key,data);}
      if(serialNow!==serial || !box.isConnected)return data;
      renderAdvice(box,data);
      // Never silently overwrite a teacher-entered DDC, even on forced "Auto DDC" clicks.
      return data;
    } catch(error) {
      if(serialNow===serial && box.isConnected)box.textContent='Carian luar tidak berjaya: '+String(error.message||error)+'. Sila semak nombor DDC secara manual.';
      return null;
    }
  }
  window.runAutoDDC=autoDDC;
  const prior=window.pgDaftar;
  if(typeof prior==='function')window.pgDaftar=function(...args){const result=prior.apply(this,args);attachSynopsis();return result;};
  if(document.getElementById('db-jdl'))attachSynopsis();
})();
