const $=id=>document.getElementById(id),KEY='acquistoCasa.db';
let db={schema:1,homes:[]};try{let x=localStorage.getItem(KEY);if(x){let y=JSON.parse(x);if(Array.isArray(y.homes))db=y}}catch(e){alert('Errore archivio: '+e.message)}
let view='home',query='',sort='rating',filter='';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v).toLocaleString('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0}):'Non indicato';
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
let store=null, pending=Promise.resolve();
function openStore(){return new Promise((resolve,reject)=>{const q=indexedDB.open('AcquistoCasa',1);q.onupgradeneeded=()=>q.result.createObjectStore('data');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
function readStore(){return new Promise((resolve,reject)=>{const q=store.transaction('data').objectStore('data').get('db');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
function writeStore(snapshot){return new Promise((resolve,reject)=>{const t=store.transaction('data','readwrite');t.objectStore('data').put(snapshot,'db');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
function save(){if(!store){alert('Archivio non disponibile');return false}const snapshot=JSON.parse(JSON.stringify(db));pending=pending.catch(()=>{}).then(()=>writeStore(snapshot));pending.catch(e=>alert('Salvataggio fallito: '+e.message));return true}
const photos=h=>Array.isArray(h.photos)?h.photos.filter(v=>typeof v==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)).slice(0,4):[];
let draftPhotos=[],photoBusy=false;
function photoMarkup(h,cover=false){const p=photos(h);return p.length?'<div class="'+(cover?'cover':'photoGrid')+'">'+(cover?p.slice(0,1):p).map((v,k)=>'<img alt="Foto '+(k+1)+'" src="'+esc(v)+'" '+(cover?'':'data-photo="'+k+'"')+'>').join('')+'</div>':''}
function paintDraft(){const el=$('photoDraft');if(!el)return;el.innerHTML=draftPhotos.map((v,k)=>'<div><img src="'+esc(v)+'" alt="Foto '+(k+1)+'"><button type="button" class="alt" data-remove="'+k+'">Elimina</button></div>').join('');$('photoCount').textContent=draftPhotos.length+' / 4';$('photoInput').disabled=photoBusy||draftPhotos.length>=4;el.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{if(!photoBusy){draftPhotos.splice(Number(b.dataset.remove),1);paintDraft()}})}
async function compressPhoto(file){if(!file.type.startsWith('image/'))throw Error('File non immagine');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1280/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.75)}finally{URL.revokeObjectURL(url)}}
async function addPhotos(input){if(photoBusy)return;const form=$('homeForm'),files=Array.from(input.files);if(files.length>4-draftPhotos.length)alert('Massimo 4 foto per immobile.');photoBusy=true;paintDraft();try{for(const f of files.slice(0,4-draftPhotos.length)){const p=await compressPhoto(f);if($('homeForm')!==form||!$('modal').open)return;draftPhotos.push(p)}}catch(e){alert('Foto non caricata: '+e.message)}finally{photoBusy=false;input.value='';paintDraft()}}
function enlargePhoto(i,k){const h=db.homes.find(x=>x.id===i),p=h&&photos(h)[k];if(!p)return;openModal('<button class="alt" id="backPhoto">← Torna alla scheda</button><img class="largePhoto" alt="Foto immobile" src="'+esc(p)+'">');$('backPhoto').onclick=()=>detail(i)}

const statuses=['Da valutare','Da visitare','Visitato','In trattativa','Scartato','Acquistato'];
const fields=[['address','Indirizzo'],['city','Città'],['zone','Zona'],['price','Prezzo €','number'],['area','Superficie m²','number'],['type','Tipologia',['Monolocale','Bilocale','Trilocale','Quadrilocale','5+ locali','Villa','Altro']],['floor','Piano'],['lift','Ascensore',['Non indicato','Sì','No']],['balcony','Balcone',['Non indicato','Sì','No']],['terrace','Terrazza',['Non indicato','Sì','No']],['garden','Giardino',['Non indicato','Sì','No']],['bath','Bagni','number'],['garage','Garage',['Non indicato','Sì','No']],['cellar','Cantina',['Non indicato','Sì','No']],['heating','Riscaldamento'],['energy','Classe energetica'],['fees','Spese condominiali mensili €','number'],['year','Anno costruzione','number'],['condition','Stato immobile'],['agency','Agenzia'],['phone','Telefono','tel'],['rating','Gradimento',['0','1','2','3','4','5']],['status','Stato valutazione',statuses],['links','Link annunci (uno per riga)','textarea'],['notes','Note personali','textarea']];
const completed=h=>(h.visits||[]).filter(v=>v.status==='Effettuata').length;
const stars=h=>'★'.repeat(Math.min(5,Math.max(0,Number(h.rating)||0)))+'☆'.repeat(5-Math.min(5,Math.max(0,Number(h.rating)||0)));
const localNow=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
function page(v){view=v;render()}
function card(h){return '<article>'+photoMarkup(h,true)+'<div class="row"><h3>'+esc(h.address)+'</h3><button class="alt" onclick="favorite('+esc(JSON.stringify(h.id))+')">'+(h.favorite?'♥':'♡')+'</button></div><div class="muted">'+esc([h.city,h.type,h.status].filter(Boolean).join(' · '))+'</div><div class="price">'+money(h.price)+'</div><div class="stars">'+stars(h)+'</div><p>'+esc(h.area||'—')+' m² · Piano '+esc(h.floor||'—')+' · '+completed(h)+' visite</p><button onclick="detail('+esc(JSON.stringify(h.id))+')">Apri scheda</button></article>'}
function favorite(i){let h=db.homes.find(x=>x.id===i);if(!h)return;h.favorite=!h.favorite;save();render()}
function visitCard(v){return '<article><b>'+esc(v.home.address)+'</b><p>'+esc(v.date.replace('T',' · '))+' — '+esc(v.status)+'</p><p>'+esc(v.notes)+'</p><button onclick="detail('+esc(JSON.stringify(v.home.id))+')">Scheda immobile</button></article>'}
function render(){let m=$('main');let all=db.homes;let visits=all.flatMap(h=>(h.visits||[]).map(v=>({...v,home:h}))).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
const upcoming=visits.filter(v=>['Programmata','In attesa conferma'].includes(v.status)&&Number.isFinite(new Date(v.date).getTime())&&new Date(v.date).getTime()>=Date.now()-60000);const history=visits.filter(v=>!upcoming.includes(v)).reverse();
if(view==='home'){m.innerHTML='<div class="grid">'+[['Immobili',all.length],['Preferiti',all.filter(h=>h.favorite).length],['Da visitare',all.filter(h=>h.status==='Da visitare').length],['Già visitati',all.filter(h=>completed(h)>0).length]].map(([a,b])=>'<section>'+a+'<div class="price">'+b+'</div></section>').join('')+'</div><button class="full" onclick="edit()">＋ Aggiungi immobile</button><h2>Prossime visite</h2>'+(upcoming.length?upcoming.map(visitCard).join(''):'<section>Nessuna visita futura programmata o in attesa di conferma</section>')+'<h2>Ultimi immobili</h2>'+all.slice(-3).reverse().map(card).join('');return}
if(view==='visits'){m.innerHTML='<h2>Prossime visite</h2>'+(upcoming.map(visitCard).join('')||'<section>Nessuna visita futura</section>')+'<h2>Storico visite</h2>'+(history.map(visitCard).join('')||'<section>Nessuna visita nello storico</section>');return}
if(view==='settings'){m.innerHTML='<section><h2>Backup e ripristino</h2><p>Entrambi i formati includono tutte le fotografie. Nel ZIP sono consultabili anche separatamente.</p><button class="full" onclick="backup(\'save\',\'zip\')">Salva pacchetto ZIP</button><button class="full alt" style="margin-top:8px" onclick="backup(\'save\')">Salva backup JSON</button><button class="full alt" style="margin-top:8px" onclick="backup(\'share\',\'zip\')">Condividi pacchetto ZIP</button><button class="full alt" style="margin-top:8px" onclick="backup(\'share\')">Condividi backup JSON</button><label>Importa backup JSON o ZIP<input type="file" accept=".json,.zip,application/json,application/zip" onchange="restore(this)"></label><p class="muted">Il ripristino sostituisce l’archivio corrente.</p></section>';return}
let list=all.filter(h=>(view!=='fav'||h.favorite)&&(!filter||h.status===filter)&&[h.address,h.city,h.agency,h.type].join(' ').toLowerCase().includes(query.toLowerCase()));list.sort((a,b)=>sort==='price'?Number(a.price||Infinity)-Number(b.price||Infinity):Number(b.rating)-Number(a.rating));m.innerHTML='<h2>'+(view==='fav'?'Preferiti':'Immobili')+'</h2><button class="full" onclick="edit()">＋ Nuovo immobile</button><label>Cerca<input id="search" value="'+esc(query)+'" oninput="query=this.value;renderList()"></label><div class="grid"><label>Ordina<select onchange="sort=this.value;renderList()"><option value="rating" '+(sort==='rating'?'selected':'')+'>Gradimento</option><option value="price" '+(sort==='price'?'selected':'')+'>Prezzo crescente</option></select></label><label>Stato<select onchange="filter=this.value;renderList()"><option value="">Tutti</option>'+statuses.map(s=>'<option '+(s===filter?'selected':'')+'>'+s+'</option>').join('')+'</select></label></div><div id="results">'+(list.map(card).join('')||'<section>Nessun immobile</section>')+'</div>'}
function renderList(){let focused=document.activeElement?.id;render();if(focused==='search'){$('search').focus();$('search').setSelectionRange(query.length,query.length)}}
function openModal(html){$('modal').innerHTML=html;if(!$('modal').open)$('modal').showModal()}function closeModal(){$('modal').close()}
function edit(i){let h=db.homes.find(x=>x.id===i)||{};draftPhotos=photos(h).slice();openModal('<h2>'+(i?'Modifica':'Nuovo')+' immobile</h2><form id="homeForm"><div class="grid">'+fields.map(([k,l,t])=>'<label>'+l+(Array.isArray(t)?'<select name="'+k+'">'+t.map(v=>'<option '+(String(h[k]??t[0])===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>':t==='textarea'?'<textarea name="'+k+'" rows="3">'+esc(h[k])+'</textarea>':'<input name="'+k+'" type="'+(t||'text')+'" '+(t==='number'?'min="0" step="any"':'')+' '+(k==='address'?'required':'')+' value="'+esc(h[k])+'">')+'</label>').join('')+'</div><h3>Fotografie <span id="photoCount"></span></h3><div class="photoGrid" id="photoDraft"></div><label>Aggiungi foto dalla galleria<input id="photoInput" type="file" accept="image/*" multiple onchange="addPhotos(this)"></label><div class="row"><button>Salva</button><button type="button" class="alt" onclick="closeModal()">Annulla</button></div></form>');paintDraft();$('homeForm').onsubmit=async e=>{e.preventDefault();if(photoBusy){alert('Attendi il caricamento delle foto');return}let data=Object.fromEntries(new FormData(e.target));data.photos=draftPhotos.slice(0,4);const before=JSON.parse(JSON.stringify(db));if(i)Object.assign(h,data);else db.homes.push({...data,id:uid(),visits:[],favorite:false});if(save()){try{await pending;closeModal();render()}catch(e){db=before}}}}
function detail(i){let h=db.homes.find(x=>x.id===i);if(!h)return;let links=String(h.links||'').split('\n').map(x=>x.trim()).filter(v=>/^https?:\/\//i.test(v));openModal('<h2>'+esc(h.address)+'</h2>'+photoMarkup(h)+'<div class="price">'+money(h.price)+'</div><div class="stars">'+stars(h)+'</div><div class="row"><button onclick="edit('+esc(JSON.stringify(i))+')">Modifica</button><button class="alt" onclick="visitEdit('+esc(JSON.stringify(i))+')">＋ Visita</button></div><p>'+(Number(h.area)>0&&h.price!==''?money(Number(h.price)/Number(h.area))+' / m²':'')+'</p><div class="grid">'+fields.filter(([k])=>!['address','price','rating','links','notes'].includes(k)).map(([k,l])=>'<div><span class="muted">'+esc(l)+'</span><p>'+esc(h[k]||'—')+'</p></div>').join('')+'</div>'+(h.phone?'<a href="tel:'+esc(String(h.phone).replace(/[^+\d]/g,''))+'">Chiama agenzia</a>':'')+'<h3>Annunci</h3>'+links.map(v=>'<p><a target="_blank" rel="noopener" href="'+esc(v)+'">'+esc(v)+'</a></p>').join('')+'<h3>Note</h3><p>'+esc(h.notes)+'</p><h3>Visite effettuate: '+completed(h)+'</h3>'+(h.visits||[]).map(v=>'<section><b>'+esc(v.date.replace('T',' · '))+'</b><p>'+esc(v.status)+' — '+esc(v.notes)+'</p><button class="alt" onclick="visitEdit('+esc(JSON.stringify(i))+','+esc(JSON.stringify(v.id))+')">Modifica visita</button></section>').join('')+'<div class="row"><button class="alt" onclick="closeModal()">Chiudi</button><button class="danger" onclick="removeHome('+esc(JSON.stringify(i))+')">Elimina</button></div>');$('modal').querySelectorAll('[data-photo]').forEach(el=>el.onclick=()=>enlargePhoto(i,Number(el.dataset.photo)))}
function removeHome(i){if(confirm('Eliminare immobile e visite?')){db.homes=db.homes.filter(h=>h.id!==i);save();closeModal();render()}}
function visitEdit(i,j){let h=db.homes.find(x=>x.id===i),v=(h.visits||[]).find(x=>x.id===j)||{};openModal('<h2>Visita</h2><form id="visitForm"><label>Data e ora<input required type="datetime-local" name="date" value="'+esc(v.date||localNow())+'"></label><label>Stato<select name="status">'+['Programmata','In attesa conferma','Effettuata','Annullata'].map(s=>'<option '+(v.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label>Note<textarea name="notes">'+esc(v.notes)+'</textarea></label><div class="row"><button>Salva</button><button type="button" class="alt" onclick="detail('+esc(JSON.stringify(i))+')">Annulla</button>'+(j?'<button type="button" class="danger" onclick="deleteVisit('+esc(JSON.stringify(i))+','+esc(JSON.stringify(j))+')">Elimina</button>':'')+'</div></form>');$('visitForm').onsubmit=async e=>{e.preventDefault();const form=e.target;const data=Object.fromEntries(new FormData(form));if(!Number.isFinite(new Date(data.date).getTime())){alert('Data non valida');return}const button=form.querySelector('button');button.disabled=true;const previous=JSON.parse(JSON.stringify(h.visits||[]));try{await pending;h.visits ||= [];if(j)Object.assign(v,data);else h.visits.push({...data,id:uid()});if(!save())throw Error('Archivio non disponibile');await pending;render();detail(i)}catch(err){h.visits=previous;alert('Visita non salvata: '+err.message);render();visitEdit(i,j)}finally{button.disabled=false}}}
function deleteVisit(i,j){if(confirm('Eliminare visita?')){let h=db.homes.find(x=>x.id===i);h.visits=h.visits.filter(v=>v.id!==j);save();render();detail(i)}}
async function makeZip(source){
 const z=new JSZip(), copy=JSON.parse(JSON.stringify(source));
 copy.homes.forEach((h,i)=>{h.photos=photos(h).map((p,j)=>{const path='Fotografie/Immobile_'+String(i+1).padStart(3,'0')+'/foto_'+String(j+1).padStart(2,'0')+'.jpg';z.file(path,p.split(',')[1],{base64:true});return path;})});
 z.file('database.json',JSON.stringify(copy,null,2));
 z.file('manifest.json',JSON.stringify({format:'AcquistoCasaZIP',version:1,homes:copy.homes.length,created:new Date().toISOString()},null,2));
 return z.generateAsync({type:'base64',compression:'DEFLATE'});
}
async function readZip(file){
 if(file.size>150*1024*1024)throw Error('Pacchetto troppo grande');
 const z=await JSZip.loadAsync(await file.arrayBuffer());
 const manifest=z.file('manifest.json'), database=z.file('database.json');
 if(!manifest||!database)throw Error('Pacchetto non valido');
 const m=JSON.parse(await manifest.async('string'));
 if(m.format!=='AcquistoCasaZIP'||m.version!==1)throw Error('Formato ZIP non supportato');
 const x=JSON.parse(await database.async('string'));
 if(!Array.isArray(x.homes)||x.homes.length!==m.homes)throw Error('Archivio incompleto');
 for(const h of x.homes){
 if(!Array.isArray(h.photos)||h.photos.length>4)throw Error('Elenco foto non valido');
 h.photos=await Promise.all(h.photos.map(async path=>{
 if(typeof path!=='string'||!/^Fotografie\/Immobile_\d+\/foto_\d+\.jpg$/.test(path))throw Error('Percorso foto non valido');
 const entry=z.file(path);if(!entry)throw Error('Foto mancante: '+path);
 const bytes=await entry.async('uint8array');
 if(bytes.length<3||bytes.length>5*1024*1024||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error('Foto JPEG non valida');
 return 'data:image/jpeg;base64,'+await entry.async('base64');
 }));
 }
 return x;
}
let backupBusy=false;
async function backup(mode='save',format='json'){
 if(backupBusy)return;backupBusy=true;
 try{
 await pending;
 const zip=format==='zip';
 const data=zip?await makeZip(db):JSON.stringify(db,null,2), name='AcquistoCasa_backup_'+localNow().replace(/[:T]/g,'-')+'.'+format;
 if(globalThis.Capacitor?.isNativePlatform?.()){
 if(mode==='save'){
 const plugin=Capacitor.Plugins?.BackupSaver;
 if(typeof plugin?.save!=='function')throw Error('Modulo nativo BackupSaver non disponibile');
 const saved=await plugin.save({name,data,binary:zip});
 if(!saved.cancelled)alert('Backup salvato: '+name);
 return;
 }
 const {Filesystem,Share}=Capacitor.Plugins;
 if(!Filesystem||!Share)throw Error('Moduli Android non disponibili');
 const result=await Filesystem.writeFile({path:name,data,directory:'CACHE',...(zip?{}:{encoding:'utf8'})});
 await Share.share({title:'Backup Acquisto Casa',files:[result.uri],dialogTitle:'Condividi il backup '+format.toUpperCase()});
 }else{
 const a=document.createElement('a'),u=URL.createObjectURL(new Blob([zip?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data],{type:zip?'application/zip':'application/json'}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
 }
 }catch(e){alert('Esportazione non riuscita: '+(e.message||e))}finally{backupBusy=false}
}
async function restore(input){try{const file=input.files[0];if(!file)return;let x=/\.zip$/i.test(file.name)?await readZip(file):JSON.parse(await file.text());if(x.schema!==1||!Array.isArray(x.homes)||!x.homes.every(h=>typeof h.address==='string'&&Array.isArray(h.visits)&&Number(h.rating)>=0&&Number(h.rating)<=5&&h.visits.every(v=>typeof v.date==='string')))throw Error('Formato non valido');if(confirm('Sostituire tutti i dati attuali?')){x.homes.forEach(h=>{h.id=uid();h.visits.forEach(v=>v.id=uid())});x.homes.forEach(h=>h.photos=photos(h));const previous=db;await pending;db=x;try{if(!save())throw Error('Archivio non disponibile');await pending;render();alert('Backup ripristinato')}catch(e){db=previous;throw e}}}catch(e){alert(e.message)}finally{input.value=''}}
(async()=>{try{store=await openStore();const saved=await readStore();if(saved&&Array.isArray(saved.homes))db=saved;else await writeStore(db);render()}catch(e){$('main').textContent='Impossibile aprire il database: '+e.message}})();