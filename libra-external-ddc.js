// LIBRA External Dewey Adviser — public bibliographic evidence + cautious local suggestions.
// This module never writes SMARTLIB records and never calls an AI model with a client-side key.
const trim = value => String(value == null ? '' : value).trim();
const plain = value => trim(value).replace(/<[^>]*>/g, ' ').replace(/&[^;]{2,12};/g, ' ').replace(/\s+/g, ' ');
const norm = value => plain(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const arr = value => Array.isArray(value) ? value.map(plain).filter(Boolean) : (value ? [plain(value)] : []);
const validDDC = value => {
  const v = trim(value);
  if (!/^\d{1,3}(?:\.\d{1,8})?$/.test(v)) return '';
  const parts = v.split('.');
  return parts[0].padStart(3, '0') + (parts[1] ? '.' + parts[1] : '');
};
export function cleanISBN(value) {
  return trim(value).replace(/[^0-9Xx]/g, '').toUpperCase();
}
export function isValidISBN(value) {
  const s = cleanISBN(value);
  if (s.length === 13 && /^\d{13}$/.test(s)) {
    return [...s].reduce((sum, n, i) => sum + Number(n) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  }
  if (s.length === 10 && /^\d{9}[\dX]$/.test(s)) {
    return [...s].reduce((sum, n, i) => sum + (10 - i) * (n === 'X' ? 10 : Number(n)), 0) % 11 === 0;
  }
  return false;
}
function termIn(text, term) {
  const s = norm(text), t = norm(term);
  return !!t && (' ' + s + ' ').includes(' ' + t + ' ');
}
function titleMatch(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const xs = new Set(x.split(' ').filter(t => t.length > 1)), ys = new Set(y.split(' ').filter(t => t.length > 1));
  if (!xs.size || !ys.size) return 0;
  let common = 0;
  xs.forEach(t => { if (ys.has(t)) common++; });
  return common / Math.max(1, Math.min(xs.size, ys.size));
}
async function getJSON(url, timeout = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
function addUnique(list, candidate) {
  if (!candidate || !candidate.code) return;
  if (!list.some(c => c.code === candidate.code && c.source === candidate.source)) list.push(candidate);
}
function parseOLBook(data, isbn) {
  const entry = data && data['ISBN:' + isbn];
  if (!entry) return null;
  const cls = entry.classifications || {};
  return {
    title: plain(entry.title), authors: arr(entry.authors?.map(a => a.name)),
    publisher: arr(entry.publishers?.map(p => p.name)).join(', '),
    subjects: arr(entry.subjects?.map(s => s.name)),
    description: plain(entry.notes || entry.excerpts?.[0]?.text || ''),
    codes: arr(cls.dewey_decimal_class || cls.ddc).map(validDDC).filter(Boolean),
    link: 'https://openlibrary.org/isbn/' + encodeURIComponent(isbn)
  };
}
function parseOLSearch(doc, isbn) {
  if (!doc) return null;
  const isExact = isbn && Array.isArray(doc.isbn) && doc.isbn.map(cleanISBN).includes(isbn);
  return {
    title: plain(doc.title), authors: arr(doc.author_name), subjects: arr(doc.subject), 
    language: arr(doc.language).includes('may') || arr(doc.language).includes('msa') ? 'ms' : (arr(doc.language).includes('eng') ? 'en' : ''),
    codes: arr(doc.ddc).map(validDDC).filter(Boolean),
    exactISBN: !!isExact,
    link: doc.key ? 'https://openlibrary.org' + String(doc.key).replace(/[^a-zA-Z0-9/_-]/g, '') : 'https://openlibrary.org'
  };
}
function parseGB(data, isbn, expectedTitle) {
  const items = Array.isArray(data?.items) ? data.items : [];
  let item = null;
  if (isbn) item = items.find(it => (it.volumeInfo?.industryIdentifiers || []).some(x => cleanISBN(x.identifier) === isbn));
  else item = items.find(it => titleMatch(expectedTitle, it.volumeInfo?.title) >= 0.8);
  if (!item) return null;
  const v = item.volumeInfo || {};
  return {
    title: plain(v.title), authors: arr(v.authors), description: plain(v.description),
    subjects: arr(v.categories), categories: arr(v.categories), publisher: plain(v.publisher),
    language: trim(v.language), link: isbn ? 'https://books.google.com/books?vid=ISBN' + encodeURIComponent(isbn) : 'https://books.google.com/',
    codes: [] // Google Books categories are not Dewey catalogue numbers.
  };
}
const RULES = [
  {code:'641.5',label:'Cooking and recipes', terms:['cookbook','recipes','recipe collection','resipi','buku resipi','buku masakan','panduan memasak','cooking instructions']},
  {code:'741.5',label:'Comics and graphic novels',terms:['comic books','comics','graphic novel','komik','manga','novel grafik']},
  {code:'741',label:'Drawing',terms:['learn to draw','drawing techniques','drawing instruction','melukis','teknik lukisan','panduan melukis']},
  {code:'372.4',label:'Reading instruction',terms:['phonics','reading instruction','early literacy teaching','kemahiran membaca','belajar membaca','pengajaran bacaan']},
  {code:'420',label:'English language',terms:['english grammar','english vocabulary','english language learning','tatabahasa inggeris','belajar bahasa inggeris']},
  {code:'499.23',label:'Malay language',terms:['malay grammar','malay language learning','tatabahasa melayu','bahasa melayu','kamus bahasa melayu']},
  {code:'590',label:'Zoology / animals',terms:['zoology','wildlife facts','animal encyclopedia','haiwan','ensiklopedia haiwan','zoologi']},
  {code:'580',label:'Botany / plants',terms:['botany','plant science','tumbuhan','botani','sains tumbuhan']},
  {code:'550',label:'Earth sciences',terms:['earth science','geology','cuaca dan iklim','geologi']},
  {code:'520',label:'Astronomy',terms:['astronomy','solar system','space science','astronomi','sistem suria']},
  {code:'297',label:'Islam',terms:['islamic studies','quran','hadith','solat','rukun iman','pengajian islam']},
  {code:'370',label:'Education',terms:['education theory','teacher training','pedagogy','kaedah pengajaran','pedagogi']},
  {code:'620',label:'Engineering',terms:['engineering','robotics','kejuruteraan','robotik']},
  {code:'630',label:'Agriculture',terms:['agriculture','farming','pertanian','perladangan']},
  {code:'796',label:'Sports',terms:['sports training','football instruction','sukan','latihan sukan']},
  {code:'020',label:'Library science',terms:['library science','cataloguing','pengkelasan perpustakaan','sains perpustakaan']}
];
function inferClassification(book, options) {
  const genre = trim(options.bookType).toLowerCase();
  const language = trim(book.language || options.language).toLowerCase();
  const subject = arr(book.subjects).concat(arr(book.categories)).join(' ');
  const description = plain(book.description);
  const context = subject + ' ' + description;
  const fictionTerms = ['fiction','stories for children','children s stories','picture storybook','picture book fiction','buku cerita','cerita bergambar','cerita kanak kanak','novel','kisah fiksyen','story book'];
  const isFiction = genre === 'fiction' || (genre !== 'nonfiction' && fictionTerms.some(term => termIn(context, term)));
  if (isFiction) {
    const malay = /^(ms|msa|may|malay|bm)$/.test(language) || termIn(subject, 'malay literature') || termIn(context, 'bahasa melayu');
    const english = /^(en|eng|english)$/.test(language) || termIn(subject, 'english fiction');
    const code = malay ? '899.23' : english ? '823' : '800';
    return {
      code, label: malay ? 'Malay literature (general class)' : english ? 'English fiction (broad class)' : 'Literature (broad class)',
      confidence: 'low', basis: 'inference', source: 'Analisis kandungan',
      reason: 'Petunjuk fiksyen ditemui. Kelas umum sahaja; nombor khusus mengikut bahasa dan jenis karya mesti disemak GPM.'
    };
  }
  const weights = [{v:subject,w:6},{v:description,w:4},{v:plain(options.query),w:1},{v:plain(book.title),w:1}];
  let best = null;
  for (const rule of RULES) {
    let score = 0, found = [];
    for (const part of weights) {
      if (rule.terms.some(t => termIn(part.v,t))) {score += part.w;found.push(part.w >= 4 ? 'subjek/sinopsis' : 'tajuk/pertanyaan');}
    }
    if (score > 0 && (!best || score > best.score)) best={rule,score,found};
  }
  if (!best) return null;
  return {
    code:best.rule.code,label:best.rule.label,confidence:best.score>=4?'medium':'low',
    basis:'inference',source:'Analisis metadata',
    reason:'Padanan berdasarkan ' + [...new Set(best.found)].join(' dan ') + '. Perlu semakan GPM kerana ini bukan nombor DDC yang disahkan katalog.'
  };
}
export async function suggestExternalDDC(options = {}) {
  const isbn = cleanISBN(options.isbn);
  const requestedTitle = plain(options.title || options.query);
  const warnings=[], sources=[], candidates=[];
  const provided = {
    title:requestedTitle,authors:arr(options.authors),publisher:plain(options.publisher),
    description:plain(options.description),subjects:arr(options.subjects),categories:arr(options.categories),
    language:plain(options.language)
  };
  if (isbn && !isValidISBN(isbn)) warnings.push('ISBN tidak sah mengikut digit semakan. Semak semula ISBN.');
  const usableISBN = isValidISBN(isbn) ? isbn : '';
  const tasks = [];
  if (usableISBN) {
    tasks.push(getJSON('https://openlibrary.org/api/books?bibkeys=ISBN%3A' + encodeURIComponent(usableISBN) + '&jscmd=data&format=json')
      .then(x => ({source:'Open Library ISBN',data:parseOLBook(x,usableISBN)})).catch(err => ({source:'Open Library ISBN',error:String(err.message||err)})));
    tasks.push(getJSON('https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent('isbn:'+usableISBN) + '&maxResults=3')
      .then(x => ({source:'Google Books',data:parseGB(x,usableISBN,requestedTitle)})).catch(err => ({source:'Google Books',error:String(err.message||err)})));
    tasks.push(getJSON('https://openlibrary.org/search.json?isbn=' + encodeURIComponent(usableISBN) + '&fields=key,title,author_name,isbn,ddc,subject,language&limit=4')
      .then(x => ({source:'Open Library Search',data:parseOLSearch((x.docs||[]).find(d => Array.isArray(d.isbn) && d.isbn.map(cleanISBN).includes(usableISBN)),usableISBN)})).catch(err => ({source:'Open Library Search',error:String(err.message||err)})));
  } else if (requestedTitle) {
    tasks.push(getJSON('https://openlibrary.org/search.json?title=' + encodeURIComponent(requestedTitle) + '&fields=key,title,author_name,ddc,subject,language,isbn&limit=6')
      .then(x => ({source:'Open Library Title',data:parseOLSearch((x.docs||[]).find(d => titleMatch(requestedTitle,d.title)>=0.8),'')})).catch(err => ({source:'Open Library Title',error:String(err.message||err)})));
  }
  const found = await Promise.all(tasks);
  const retrieved = [];
  for (const f of found) {
    if (f.error) {warnings.push(f.source+' tidak dapat dicapai ('+f.error+').');continue;}
    if (!f.data) continue;
    retrieved.push({source:f.source, ...f.data});
    sources.push({name:f.source,url:f.data.link, matched:true});
    const matchedExact = usableISBN && (f.source==='Open Library ISBN' || f.data.exactISBN);
    for (const code of f.data.codes || []) {
      addUnique(candidates,{
        code,label:'DDC daripada rekod bibliografi luar',
        confidence:matchedExact?'high':'medium',
        basis:matchedExact?'external-isbn':'external-title',
        source:f.source, url:f.data.link,
        reason:matchedExact?'Kod DDC tersenarai bagi ISBN ini dalam rekod katalog luar. Tetap semak ketepatan edisi dan dasar PSS.':'Padanan tajuk daripada katalog luar, bukan ISBN tepat. Semak penulis/edisi sebelum menggunakannya.'
      });
    }
  }
  const joined = {
    title:provided.title || retrieved.find(x=>x.title)?.title || '',
    authors:provided.authors.length?provided.authors:retrieved.find(x=>x.authors?.length)?.authors||[],
    publisher:provided.publisher||retrieved.find(x=>x.publisher)?.publisher||'',
    description:provided.description||retrieved.find(x=>x.description)?.description||'',
    subjects:provided.subjects.length?provided.subjects:retrieved.flatMap(x=>x.subjects||[]).slice(0,28),
    categories:provided.categories.length?provided.categories:retrieved.flatMap(x=>x.categories||[]).slice(0,12),
    language:provided.language||retrieved.find(x=>x.language)?.language||''
  };
  const inferred = inferClassification(joined,options);
  if (inferred) addUnique(candidates,inferred);
  const rank={ 'external-isbn':3,'external-title':2,'inference':1 };
  candidates.sort((a,b)=>(rank[b.basis]||0)-(rank[a.basis]||0));
  if (!candidates.length) warnings.push('Maklumat belum cukup untuk cadangan DDC. Masukkan jenis buku, subjek atau sinopsis.');
  return {
    isbn:usableISBN,title:joined.title,authors:joined.authors,description:joined.description,
    language:joined.language,sources,warnings,candidates,
    recommendation:candidates[0]||null,checkedExternal:tasks.length>0
  };
}
