const CSV='https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv';
const map=L.map('map').setView([25,10],2);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
let airports=[],visible=[],selected=null,lang='ar',layers=[];
function readLocalArray(key){try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value:[];}catch(error){return [];}}
let favorites=readLocalArray('wac_favorites');

let partners=readLocalArray('wac_partner_drafts');
function renderPartners(){
 const box=$('partnerList');if(!box)return;
 if(!partners.length){box.textContent=lang==='ar'?'لا توجد شركات مضافة على هذا الجهاز بعد.':'No businesses added on this device yet.';return;}
 box.innerHTML=partners.map((p,i)=>'<div class="result"><b>'+esc(p.name)+'</b><br><span class="muted">'+esc(p.categoryLabel)+' · '+esc(p.city)+' · '+esc(p.airport||'')+'</span><br>'+esc(p.contact)+'<br><button class="secondary" data-partner-remove="'+i+'">'+(lang==='ar'?'حذف':'Remove')+'</button></div>').join('');
 [...box.querySelectorAll('[data-partner-remove]')].forEach(b=>b.onclick=()=>{partners.splice(+b.dataset.partnerRemove,1);localStorage.setItem('wac_partner_drafts',JSON.stringify(partners));renderPartners();});
}
function exportPartners(){
 if(!partners.length){$('partnerStatus').textContent=lang==='ar'?'لا توجد بيانات شركات لتصديرها.':'There are no business records to export.';return;}
 const payload={app:'WORLD AIRPORT & CITY',type:'local-business-backup',version:1,exportedAt:new Date().toISOString(),businesses:partners};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='world-airport-city-business-backup.json';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
 $('partnerStatus').textContent=lang==='ar'?'تم تجهيز نسخة احتياطية من بيانات الشركات على هذا الجهاز.':'Business backup file generated on this device.';
}
function importPartners(event){
 const file=event.target.files&&event.target.files[0];
 if(!file)return;
 if(file.size>5*1024*1024){$('partnerStatus').textContent=lang==='ar'?'حجم الملف أكبر من 5 ميغابايت.':'File is larger than 5 MB.';event.target.value='';return;}
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const payload=JSON.parse(String(reader.result||''));
   const rows=Array.isArray(payload)?payload:payload&&payload.type==='local-business-backup'&&Array.isArray(payload.businesses)?payload.businesses:null;
   if(!rows||rows.length>5000||rows.some(p=>!p||typeof p.name!=='string'||typeof p.city!=='string'||typeof p.contact!=='string'||!['hotel','taxi','rental'].includes(p.category))){
    throw Error('Invalid backup format');
   }
   const clean=rows.map(p=>({name:p.name.slice(0,100),city:p.city.slice(0,100),contact:p.contact.slice(0,160),category:p.category,categoryLabel:p.categoryLabel||p.category,airport:typeof p.airport==='string'?p.airport.slice(0,100):'',description:typeof p.description==='string'?p.description.slice(0,500):'',createdAt:p.createdAt||new Date().toISOString()}));
   if(!window.confirm(lang==='ar'?'سيتم استبدال قائمة الشركات الحالية بالنسخة المستوردة. هل تريد المتابعة؟':'This will replace the current business list with the imported backup. Continue?'))return;
   localStorage.setItem('wac_partner_drafts',JSON.stringify(clean));partners=clean;renderPartners();
   $('partnerStatus').textContent=lang==='ar'?'تم استيراد '+clean.length+' سجل شركة بنجاح.':'Imported '+clean.length+' business records successfully.';
  }catch(error){$('partnerStatus').textContent=lang==='ar'?'ملف النسخة الاحتياطية غير صالح أو لا يمكن قراءته.':'The backup file is invalid or could not be read.';}
  finally{event.target.value='';}
 };
 reader.onerror=()=>{$('partnerStatus').textContent=lang==='ar'?'تعذرت قراءة الملف.':'Could not read the file.';event.target.value='';};
 reader.readAsText(file);
}
function addPartner(event){
 event.preventDefault();
 const name=$('partnerName').value.trim(),city=$('partnerCity').value.trim(),contact=$('partnerContact').value.trim();
 if(!name||!city||!contact){$('partnerStatus').textContent=lang==='ar'?'يرجى إدخال اسم الشركة والمدينة ووسيلة الاتصال.':'Please enter business name, city and contact.';return;}
 const category=$('partnerCategory').value,categoryLabel=category==='hotel'?(lang==='ar'?'فندق':'Hotel'):category==='taxi'?(lang==='ar'?'سيارات أجرة':'Taxi company'):(lang==='ar'?'تأجير سيارات':'Car rental');
 partners.unshift({name,city,contact,category,categoryLabel,airport:$('partnerAirport').value.trim(),description:$('partnerDescription').value.trim(),createdAt:new Date().toISOString()});
 localStorage.setItem('wac_partner_drafts',JSON.stringify(partners));$('partnerForm').reset();
 $('partnerStatus').textContent=lang==='ar'?'تم الحفظ على هذا الجهاز فقط، ولم تُرسل البيانات إلى خادم.':'Saved on this device only; no data was sent to a server.';
 renderPartners();
}

const $=id=>document.getElementById(id);
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function parseCSV(line){let out=[],v='',q=false;for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'&&line[i+1]==='"'&&q){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){out.push(v);v='';}else v+=c;}out.push(v);return out;}
let countryNames={};
async function load(){
 try{
  const [airportResponse,countryResponse]=await Promise.all([fetch(CSV),fetch('https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/countries.csv')]);
  if(!airportResponse.ok)throw Error('Airport CSV');
  const airportText=await airportResponse.text();
  if(countryResponse.ok){
   const countryText=await countryResponse.text();
   const countryLines=countryText.split(/\r?\n/),countryHeader=parseCSV(countryLines.shift()),countryIx=Object.fromEntries(countryHeader.map((x,i)=>[x,i]));
   countryLines.forEach(line=>{if(!line.trim())return;const row=parseCSV(line),code=row[countryIx.code],name=row[countryIx.name];if(code&&name)countryNames[code]=name;});
  }
  const lines=airportText.split(/\r?\n/),h=parseCSV(lines.shift()),ix=Object.fromEntries(h.map((x,i)=>[x,i]));
  airports=lines.map(line=>{const a=parseCSV(line),code=a[ix.iso_country];return {name:a[ix.name],city:a[ix.municipality],country:code,countryName:countryNames[code]||code,iata:a[ix.iata_code],icao:a[ix.icao_code],ident:a[ix.ident],website:a[ix.home_link],wikipedia:a[ix.wikipedia_link],gps:a[ix.gps_code],local:a[ix.local_code],elevation:a[ix.elevation_ft],type:a[ix.type],scheduled:a[ix.scheduled_service],continent:a[ix.continent],keywords:a[ix.keywords],lat:+a[ix.latitude_deg],lon:+a[ix.longitude_deg]};}).filter(a=>a.name&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&['large_airport','medium_airport','small_airport'].includes(a.type));
  populateCountryFilter();
  $('count').textContent=airports.length.toLocaleString()+(lang==='ar'?' مطاراً تم تحميلها':' airports loaded');
  applyFilter();
 }catch(e){
  $('count').textContent=lang==='ar'?'تعذر تحميل قاعدة البيانات. تحقق من اتصال الإنترنت.':'Could not load the airport database. Check your internet connection.';
  $('results').textContent=lang==='ar'?'تعذر تحميل قاعدة بيانات المطارات العالمية.':'The global airport dataset could not be loaded.';
 }
}
function populateCountryFilter(){
 const select=$('countryFilter');if(!select)return;
 const current=select.value;
 const countries=[...new Map(airports.filter(a=>a.country).map(a=>[a.country,{code:a.country,name:a.countryName||a.country}])).values()].sort((a,b)=>a.name.localeCompare(b.name));
 select.innerHTML='';
 const all=document.createElement('option');all.value='all';all.id='allCountries';all.textContent=lang==='ar'?'كل الدول':'All countries';select.appendChild(all);
 countries.forEach(country=>{const option=document.createElement('option');option.value=country.code;option.textContent=country.name+' ('+country.code+')';select.appendChild(option);});
 if(countries.some(c=>c.code===current))select.value=current;
}
function applyFilter(){
 const size=$('sizeFilter').value,country=$('countryFilter')?.value||'all';
 visible=airports.filter(a=>(size==='all'||a.type===size+'_airport')&&(country==='all'||a.country===country));
 $('shown').textContent=visible.length.toLocaleString()+(lang==='ar'?' مطار معروض':' airports shown');
}
function search(){const q=$('q').value.trim().toLowerCase();if(!q)return;const found=visible.filter(a=>[a.name,a.city,a.country,a.countryName,a.iata,a.icao,a.ident,a.keywords].some(v=>(v||'').toLowerCase().includes(q))).slice(0,80);$('results').innerHTML=found.length?found.map((a,i)=>'<div class="result" data-i="'+i+'"><b>'+esc(a.name)+'</b><br><span class="muted">'+esc([a.city,a.countryName||a.country].filter(Boolean).join(', '))+' · '+esc(a.iata||a.icao||'')+'</span></div>').join('') : (lang==='ar'?'لم يتم العثور على مطار مطابق.':'No matching airport found.');[...$('results').querySelectorAll('.result')].forEach((el,i)=>el.onclick=()=>selectAirport(found[i]));}
$('q').addEventListener('keydown',e=>{if(e.key==='Enter')search();});
$('q').addEventListener('input',()=>{if($('q').value.trim().length>=2)search();else $('results').innerHTML='';});
function selectAirport(a){selected=a;updateAirportDetails();updateAlertSources();map.setView([a.lat,a.lon],10);L.popup().setLatLng([a.lat,a.lon]).setContent('<b>'+esc(a.name)+'</b><br>'+esc(a.city||'')+' '+esc(a.countryName||a.country||'')+'<br>'+esc(a.iata||'')).openOn(map);$('nearby').textContent=(lang==='ar'?'المطار المختار: ':'Selected airport: ')+a.name+' — '+(a.city||'')+'. '+(lang==='ar'?'اختر نوع الخدمة أعلاه.':'Choose a service above.');}
function toggleFavorite(){
 if(!selected)return;
 const key=selected.ident||selected.iata||selected.name;
 const exists=favorites.some(x=>x.key===key);
 favorites=exists?favorites.filter(x=>x.key!==key):[...favorites,{key,name:selected.name,city:selected.city||'',country:selected.countryName||selected.country||'',iata:selected.iata||'',icao:selected.icao||'',lat:selected.lat,lon:selected.lon}];
 localStorage.setItem('wac_favorites',JSON.stringify(favorites));
 updateAirportDetails();renderFavorites();
}
function renderFavorites(){
 const box=$('favoritesList');
 if(!favorites.length){box.textContent=lang==='ar'?'لا توجد مطارات محفوظة بعد.':'No saved airports yet.';return;}
 box.innerHTML=favorites.map((f,i)=>'<div class="result"><b>'+esc(f.name)+'</b><br><span class="muted">'+esc([f.city,f.country].filter(Boolean).join(', '))+' · '+esc(f.iata||f.icao||'')+'</span><br><button class="secondary" data-fav="'+i+'">'+(lang==='ar'?'عرض على الخريطة':'Show on map')+'</button> <button class="secondary" data-remove="'+i+'">'+(lang==='ar'?'حذف':'Remove')+'</button></div>').join('');
 [...box.querySelectorAll('[data-fav]')].forEach(b=>b.onclick=()=>{const f=favorites[+b.dataset.fav];const found=airports.find(x=>(x.ident||x.iata||x.name)===f.key);if(found)selectAirport(found);else{map.setView([f.lat,f.lon],10);$('nearby').textContent=f.name;}});
 [...box.querySelectorAll('[data-remove]')].forEach(b=>b.onclick=()=>{favorites.splice(+b.dataset.remove,1);localStorage.setItem('wac_favorites',JSON.stringify(favorites));renderFavorites();if(selected)updateAirportDetails();});
}
function exportFavorites(){
 if(!favorites.length){$('favoriteStatus').textContent=lang==='ar'?'لا توجد مطارات محفوظة لتصديرها.':'There are no saved airports to export.';return;}
 const payload={app:'WORLD AIRPORT & CITY',type:'airport-favorites-backup',version:1,exportedAt:new Date().toISOString(),favorites};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='world-airport-city-favorites.json';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
 $('favoriteStatus').textContent=lang==='ar'?'تم تصدير المطارات المحفوظة.':'Saved airports backup exported.';
}
function importFavorites(event){
 const file=event.target.files&&event.target.files[0];if(!file)return;
 if(file.size>2*1024*1024){$('favoriteStatus').textContent=lang==='ar'?'حجم الملف أكبر من 2 ميغابايت.':'File is larger than 2 MB.';event.target.value='';return;}
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const payload=JSON.parse(String(reader.result||'')),rows=payload&&payload.type==='airport-favorites-backup'&&Array.isArray(payload.favorites)?payload.favorites:null;
   if(!rows||rows.length>10000||rows.some(f=>!f||typeof f.name!=='string'||typeof f.key!=='string'||!Number.isFinite(Number(f.lat))||!Number.isFinite(Number(f.lon))||Math.abs(Number(f.lat))>90||Math.abs(Number(f.lon))>180))throw Error('Invalid favorites backup');
   const clean=[...new Map(rows.map(f=>[f.key,{key:f.key.slice(0,120),name:f.name.slice(0,180),city:typeof f.city==='string'?f.city.slice(0,120):'',country:typeof f.country==='string'?f.country.slice(0,120):'',iata:typeof f.iata==='string'?f.iata.slice(0,8):'',icao:typeof f.icao==='string'?f.icao.slice(0,8):'',lat:Number(f.lat),lon:Number(f.lon)}])).values()];
   if(!window.confirm(lang==='ar'?'سيتم استبدال قائمة المطارات المحفوظة الحالية. هل تريد المتابعة؟':'This will replace your current saved airports. Continue?'))return;
   favorites=clean;localStorage.setItem('wac_favorites',JSON.stringify(favorites));renderFavorites();if(selected)updateAirportDetails();
   $('favoriteStatus').textContent=lang==='ar'?'تم استيراد '+clean.length+' مطاراً محفوظاً.':'Imported '+clean.length+' saved airports.';
  }catch(error){$('favoriteStatus').textContent=lang==='ar'?'ملف المطارات المحفوظة غير صالح.':'The saved-airports backup is invalid.';}
  finally{event.target.value='';}
 };
 reader.onerror=()=>{$('favoriteStatus').textContent=lang==='ar'?'تعذرت قراءة الملف.':'Could not read the file.';event.target.value='';};
 reader.readAsText(file);
}
function updateAirportDetails(){
 const box=$('airportDetails');
 if(!selected){box.textContent=lang==='ar'?'اختر مطاراً لعرض بياناته.':'Select an airport to view its details.';return;}
 const a=selected,coords=a.lat.toFixed(5)+', '+a.lon.toFixed(5);
 const typeName=({large_airport:lang==='ar'?'مطار كبير':'Large airport',medium_airport:lang==='ar'?'مطار متوسط':'Medium airport',small_airport:lang==='ar'?'مطار صغير':'Small airport'})[a.type]||a.type||'—';
 const site=(a.website||'').trim(),safeSite=/^https?:\/\//i.test(site)?site:'';
 const wiki=(a.wikipedia||'').trim(),safeWiki=/^https?:\/\//i.test(wiki)?wiki:'';
 const row=(label,value)=>'<div class="result"><b>'+label+':</b> '+esc(value||'—')+'</div>';
 box.innerHTML='<h3>'+esc(a.name)+'</h3>'+
 row(lang==='ar'?'المدينة':'City',a.city)+
 row(lang==='ar'?'الدولة':'Country',a.countryName||a.country)+
 row('IATA',a.iata)+row('ICAO',a.icao)+row(lang==='ar'?'المعرّف':'Airport identifier',a.ident)+
 row(lang==='ar'?'رمز GPS':'GPS code',a.gps)+row(lang==='ar'?'الرمز المحلي':'Local code',a.local)+
 row(lang==='ar'?'نوع المطار':'Airport type',typeName)+
 row(lang==='ar'?'رحلات مجدولة':'Scheduled service',a.scheduled==='yes'?(lang==='ar'?'نعم':'Yes'):a.scheduled==='no'?(lang==='ar'?'لا':'No'):'—')+
 row(lang==='ar'?'القارة':'Continent',a.continent)+
 row(lang==='ar'?'الارتفاع (قدم)':'Elevation (ft)',a.elevation)+
 row(lang==='ar'?'الإحداثيات':'Coordinates',coords)+
 '<p><button class="secondary" onclick="toggleFavorite()">'+(favorites.some(f=>f.key===(a.ident||a.iata||a.name))?(lang==='ar'?'★ إزالة من المحفوظات':'★ Remove saved'):(lang==='ar'?'☆ حفظ هذا المطار':'☆ Save this airport'))+'</button></p>'+
 '<p><a href="https://www.google.com/maps?q='+a.lat+','+a.lon+'" target="_blank" rel="noopener noreferrer">'+(lang==='ar'?'فتح الموقع على خرائط Google':'Open location in Google Maps')+'</a></p>'+
 (safeSite?'<p><a href="'+esc(safeSite)+'" target="_blank" rel="noopener noreferrer">'+(lang==='ar'?'الموقع الرسمي للمطار':'Official airport website')+'</a></p>':'')+
 (safeWiki?'<p><a href="'+esc(safeWiki)+'" target="_blank" rel="noopener noreferrer">'+(lang==='ar'?'معلومات إضافية على ويكيبيديا':'More information on Wikipedia')+'</a></p>':'')+
 '<p class="muted">'+(lang==='ar'?'المصدر: قاعدة بيانات OurAirports. قد لا تتوفر بعض الحقول أو تكون فارغة؛ تحقق من الموقع الرسمي قبل السفر.':'Source: OurAirports. Some fields may be unavailable; verify details with the official airport before travelling.')+'</p>';
}
function updateAlertSources(){
 const box=$('alertSources');
 if(!selected){box.textContent=lang==='ar'?'اختر مطاراً أولاً.':'Select an airport first.';return;}
 const q=[selected.name,selected.city,selected.countryName||selected.country,'airport delays disruption'].filter(Boolean).join(' ');
 const news='https://news.google.com/search?q='+encodeURIComponent(q);
 const site=(selected.website||'').trim(),safeSite=/^https?:\/\//i.test(site)?site:'';
 const title=esc(selected.name)+' ('+esc(selected.iata||selected.icao||'')+')';
 box.innerHTML='<p><b>'+title+'</b></p>'+(safeSite?'<p><a href="'+esc(safeSite)+'" target="_blank" rel="noopener noreferrer">'+(lang==='ar'?'الموقع الرسمي للمطار':'Official airport website')+'</a></p>':'')+'<p><a href="'+news+'" target="_blank" rel="noopener noreferrer">'+(lang==='ar'?'ابحث عن آخر أخبار التأخير والاضطرابات':'Search latest delay and disruption news')+'</a></p><p class="muted">'+(lang==='ar'?'روابط خارجية للمراجعة فقط؛ نتائج الأخبار ليست تنبيهات مؤكدة أو مراقبة مباشرة.':'External reference links only; news results are not verified alerts or live monitoring.')+'</p>';
}
function drawMarkers(){layers.forEach(l=>map.removeLayer(l));layers=[];const sample=visible.filter(a=>a.type==='large_airport');sample.forEach(a=>{const m=L.circleMarker([a.lat,a.lon],{radius:5,color:'#087ac5',fillOpacity:.8}).addTo(map);m.bindPopup('<b>'+esc(a.name)+'</b><br>'+esc(a.city||'')+', '+esc(a.countryName||a.country||''));m.on('click',()=>selectAirport(a));layers.push(m);});}
const oldApply=applyFilter;applyFilter=function(){oldApply();drawMarkers();};
function flightLinks(direction){
 const box=$('flightResults');
 if(!selected){box.textContent=lang==='ar'?'اختر مطاراً أولاً من البحث أو الخريطة.':'Select an airport from search or the map first.';return;}
 const code=(selected.iata||'').trim().toUpperCase();
 if(!/^[A-Z]{3}$/.test(code)){box.textContent=lang==='ar'?'هذا المطار لا يحتوي على رمز IATA من 3 أحرف؛ لا يمكن إنشاء روابط الرحلات بدقة.':'This airport has no valid 3-letter IATA code, so flight links cannot be generated reliably.';return;}
 const label=esc(selected.name)+' ('+esc(code)+')';
 const flightAware='https://www.flightaware.com/live/airport/'+encodeURIComponent(code)+'/'+(direction==='all'?'':direction);
 const radar='https://www.flightradar24.com/data/airports/'+encodeURIComponent(code.toLowerCase());
 const directionName=direction==='departures'?(lang==='ar'?'المغادرة':'Departures'):direction==='arrivals'?(lang==='ar'?'الوصول':'Arrivals'):(lang==='ar'?'كل الرحلات':'All flights');
 box.innerHTML='<p><b>'+label+' · '+directionName+'</b></p><p><a href="'+flightAware+'" target="_blank" rel="noopener noreferrer">FlightAware</a> · <a href="'+radar+'" target="_blank" rel="noopener noreferrer">Flightradar24</a></p><p class="muted">'+(lang==='ar'?'هذه روابط لمزوّدي معلومات خارجيين؛ قد تتطلب بعض التفاصيل اشتراكاً أو لا تكون متاحة لكل المطارات.':'These are external flight-information providers; some details may require a subscription or may not be available for every airport.')+'</p>';
}
async function nearby(kind){
 if(!selected){$('nearby').textContent=lang==='ar'?'اختر مطاراً أولاً.':'Select an airport first.';return;}
 $('nearby').textContent=lang==='ar'?'جارٍ البحث عن الخدمات القريبة…':'Searching nearby places…';
 const lat=selected.lat,lon=selected.lon,around='(around:5000,'+lat+','+lon+')';
 const hotel='nwr["tourism"~"hotel|motel|guest_house"]'+around+';';
 const taxi='nwr["amenity"="taxi"]'+around+';';
 const rental='nwr["amenity"="car_rental"]'+around+';';
 const transit='nwr["amenity"="bus_station"]'+around+';nwr["highway"="bus_stop"]'+around+';nwr["railway"~"station|halt"]'+around+';';
 const query='[out:json][timeout:25];('+ (kind==='hotel'?hotel:kind==='taxi'?taxi:kind==='rental'?rental:kind==='transport'?transit:hotel+taxi+rental+transit) +');out center 40;';
 try{
  const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:query});
  if(!r.ok)throw Error('Overpass '+r.status);
  const d=await r.json(),items=d.elements||[];
  const unique=[...new Map(items.map(x=>[x.type+'/'+x.id,x])).values()];
  if(!unique.length){$('nearby').textContent=lang==='ar'?'لم نعثر على نتائج ضمن 5 كم. قد لا تكون بيانات المنطقة متوفرة.':'No places found within 5 km. OpenStreetMap coverage may be limited.';return;}
  $('nearby').innerHTML=unique.map(x=>{
   const t=x.tags||{},isTaxi=t.amenity==='taxi',isRental=t.amenity==='car_rental',isTransit=t.amenity==='bus_station'||t.highway==='bus_stop'||!!t.railway,name=esc(t.name||t.brand||(lang==='ar'?'مكان دون اسم':'Unnamed place'));
   const p=x.type==='node'?{lat:x.lat,lon:x.lon}:x.center;
   const addr=[t['addr:street'],t['addr:city']||t['addr:town']].filter(Boolean).map(esc).join(', ');
   const maps=p?'https://www.google.com/maps/search/?api=1&query='+p.lat+','+p.lon:'#';
   const osm='https://www.openstreetmap.org/'+x.type+'/'+x.id;
   return '<div class="result"><b>'+(isTaxi?'🚕 ':isRental?'🚗 ':isTransit?'🚌 ':'🏨 ')+name+'</b>'+(addr?'<br><span class="muted">'+addr+'</span>':'')+'<br><a href="'+maps+'" target="_blank" rel="noopener">'+(lang==='ar'?'الاتجاهات على الخريطة':'Directions')+'</a> · <a href="'+osm+'" target="_blank" rel="noopener">OpenStreetMap</a></div>';
  }).join('')+'<p class="muted">'+(lang==='ar'?'المصدر: OpenStreetMap / Overpass. قد تكون البيانات غير مكتملة أو قديمة.':'Source: OpenStreetMap / Overpass. Data may be incomplete or outdated.')+'</p>';
 }catch(e){$('nearby').textContent=lang==='ar'?'تعذر الوصول إلى خدمة البحث الآن. حاول لاحقاً.':'Nearby search is temporarily unavailable. Please try again.';}
}
function setLang(l){
lang=l;
const installButton=$('installAppBtn');if(installButton&&!installButton.disabled)installButton.textContent=l==='ar'?'📲 تثبيت الموقع':'📲 Install app';
$('shown').textContent=visible.length.toLocaleString()+(l==='ar'?' مطار معروض':' airports shown');document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';
$('tagline').textContent=l==='ar'?'دليلك العالمي للمطارات والمدن والخدمات القريبة':'Your global guide to airports, cities and nearby services';
$('findTitle').textContent=l==='ar'?'البحث عن أي مطار في العالم':'Search any airport worldwide';
$('searchBtn').textContent=l==='ar'?'بحث':'Search';
$('q').placeholder=l==='ar'?'اسم المطار أو المدينة أو الدولة أو رمز IATA':'Airport, city, country or IATA code';
$('allAirports').textContent=l==='ar'?'كل المطارات':'All airports';$('allCountries').textContent=l==='ar'?'كل الدول':'All countries';$('largeAirports').textContent=l==='ar'?'كبيرة':'Large';$('mediumAirports').textContent=l==='ar'?'متوسطة':'Medium';$('smallAirports').textContent=l==='ar'?'صغيرة':'Small';
$('mapTitle').textContent=l==='ar'?'خريطة المطارات العالمية':'World airports map';$('airportInfoHeading').textContent=l==='ar'?'معلومات المطار المختار':'Selected airport details';
if(selected)updateAirportDetails();else $('airportDetails').textContent=l==='ar'?'اختر مطاراً لعرض رموزه وموقعه وبياناته.':'Select an airport to view its codes, location and details.';
 $('favoritesTitle').textContent=l==='ar'?'⭐ المطارات المحفوظة':'⭐ Saved airports';$('favoritesExport').textContent=l==='ar'?'تصدير المحفوظات':'Export favorites';$('favoritesImport').textContent=l==='ar'?'استيراد المحفوظات':'Import favorites';renderFavorites();
 $('partnersTitle').textContent=l==='ar'?'🏢 تسجيل الشركات والخدمات':'🏢 Business registration';$('partnerCategoryLabel').textContent=l==='ar'?'نوع النشاط':'Business type';$('partnerHotelOption').textContent=l==='ar'?'فندق':'Hotel';$('partnerTaxiOption').textContent=l==='ar'?'شركة سيارات أجرة':'Taxi company';$('partnerRentalOption').textContent=l==='ar'?'تأجير سيارات':'Car rental';$('partnerNameLabel').textContent=l==='ar'?'اسم الشركة':'Business name';$('partnerCityLabel').textContent=l==='ar'?'المدينة':'City';$('partnerAirportLabel').textContent=l==='ar'?'المطار القريب (اختياري)':'Nearby airport (optional)';$('partnerContactLabel').textContent=l==='ar'?'الهاتف أو البريد الإلكتروني':'Phone or email';$('partnerDescriptionLabel').textContent=l==='ar'?'وصف الخدمات (اختياري)':'Service description (optional)';$('partnerSubmit').textContent=l==='ar'?'حفظ بيانات الشركة':'Save business details';$('partnerExport').textContent=l==='ar'?'تصدير نسخة احتياطية':'Export backup';$('partnerImport').textContent=l==='ar'?'استيراد نسخة احتياطية':'Import backup';$('partnerPrivacy').textContent=l==='ar'?'الحفظ محلي على هذا الجهاز فقط، وليس تسجيلاً عاماً.':'Saved locally on this device only; not a public registration.';renderPartners();
$('nearTitle').textContent=l==='ar'?'🏨 الفنادق وسيارات الأجرة قرب المطار':'🏨 Hotels & taxis near airport';
$('chooseText').textContent=l==='ar'?'اختر مطاراً من نتائج البحث أو اضغط على علامة في الخريطة، ثم ابحث عن الخدمات القريبة ضمن 5 كم.':'Select an airport from search results or the map, then find nearby services within 5 km.';
$('hotelBtn').textContent=l==='ar'?'🏨 الفنادق':'🏨 Hotels';$('taxiBtn').textContent=l==='ar'?'🚕 سيارات الأجرة':'🚕 Taxis';$('rentalBtn').textContent=l==='ar'?'🚗 تأجير السيارات':'🚗 Car rentals';$('transportBtn').textContent=l==='ar'?'🚌 النقل العام':'🚌 Public transport';$('bothBtn').textContent=l==='ar'?'عرض الكل':'Show all';
$('flightTitle').textContent=l==='ar'?'✈️ الرحلات الجوية':'✈️ Flight information';$('flightHint').textContent=l==='ar'?'اختر مطاراً أولاً، ثم افتح صفحات المغادرة أو الوصول لدى مزوّدي معلومات الرحلات.':'Select an airport first, then open departure or arrival pages from flight-information providers.';
$('departuresBtn').textContent=l==='ar'?'🛫 المغادرة':'🛫 Departures';$('arrivalsBtn').textContent=l==='ar'?'🛬 الوصول':'🛬 Arrivals';$('allFlightsBtn').textContent=l==='ar'?'كل الرحلات':'All flights';
$('flightDisclaimer').textContent=l==='ar'?'ستُفتح مصادر خارجية. توافر البيانات وتحديثها يخضعان لكل مزوّد؛ لا نعرضها كبيانات مباشرة داخل التطبيق.':'External sources will open. Data availability and freshness depend on each provider; this app does not present them as a live feed.';
$('alertsTitle').textContent=l==='ar'?'🔔 تنبيهات المطارات والاضطرابات':'🔔 Airport disruption alerts';$('alertsHint').textContent=l==='ar'?'اختر مطاراً لعرض مصادر المتابعة.':'Select an airport to view monitoring sources.';
if(selected)updateAlertSources();else $('alertSources').textContent=l==='ar'?'لم يتم اختيار مطار بعد.':'No airport selected yet.';
$('alertText').textContent=l==='ar'?'ميزة التنبيهات الحية والإشعارات الفورية لم تُربط بعد بمصدر موثوق. لا توجد حالياً مراقبة مؤكدة للإضرابات أو التأخيرات؛ لن نعرض معلومات غير متحققة على أنها مباشرة.':'Live alerts and push notifications are not connected to a verified source yet. Strikes and delays are not currently monitored; unverified information will not be presented as live.';
}
renderFavorites();renderPartners();$('partnerForm').addEventListener('submit',addPartner);
load();
// Installable app experience
let deferredInstallPrompt=null;
const installToolbar=document.querySelector('.toolbar');
if(installToolbar){
 const installButton=document.createElement('button');
 installButton.type='button';
 installButton.className='secondary';
 installButton.id='installAppBtn';
 installButton.textContent=lang==='ar'?'📲 تثبيت الموقع':'📲 Install app';
 installToolbar.appendChild(installButton);
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  installButton.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{
  deferredInstallPrompt=null;
  installButton.textContent='✓ تم التثبيت';
  installButton.disabled=true;
 });
 installButton.addEventListener('click',async()=>{
  if(deferredInstallPrompt){
   deferredInstallPrompt.prompt();
   await deferredInstallPrompt.userChoice;
   deferredInstallPrompt=null;
  }else if(/iphone|ipad|ipod/i.test(navigator.userAgent)){
   alert('لتثبيت الموقع على iPhone أو iPad: اضغط مشاركة في Safari ثم اختر إضافة إلى الشاشة الرئيسية.');
  }else{
   alert('إذا كان المتصفح يدعم التثبيت، افتح قائمة المتصفح واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.');
  }
 });
}
if('serviceWorker' in navigator && location.protocol==='https:'){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
