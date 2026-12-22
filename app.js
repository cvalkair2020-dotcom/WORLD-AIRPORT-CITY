const CSV='https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv';
const map=L.map('map').setView([25,10],2);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
let airports=[],visible=[],selected=null,lang='ar',layers=[];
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
  airports=lines.map(line=>{const a=parseCSV(line),code=a[ix.iso_country];return {name:a[ix.name],city:a[ix.municipality],country:code,countryName:countryNames[code]||code,iata:a[ix.iata_code],icao:a[ix.icao_code],type:a[ix.type],lat:+a[ix.latitude_deg],lon:+a[ix.longitude_deg]};}).filter(a=>a.name&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&['large_airport','medium_airport','small_airport'].includes(a.type));
  $('count').textContent=airports.length.toLocaleString()+(lang==='ar'?' مطاراً تم تحميلها':' airports loaded');
  applyFilter();
 }catch(e){
  $('count').textContent=lang==='ar'?'تعذر تحميل قاعدة البيانات. تحقق من اتصال الإنترنت.':'Could not load the airport database. Check your internet connection.';
  $('results').textContent=lang==='ar'?'تعذر تحميل قاعدة بيانات المطارات العالمية.':'The global airport dataset could not be loaded.';
 }
}
function applyFilter(){const f=$('sizeFilter').value;visible=airports.filter(a=>f==='all'||a.type===f+'_airport');$('shown').textContent=visible.length.toLocaleString()+' shown';}
function search(){const q=$('q').value.trim().toLowerCase();if(!q)return;const found=visible.filter(a=>[a.name,a.city,a.country,a.countryName,a.iata,a.icao].some(v=>(v||'').toLowerCase().includes(q))).slice(0,80);$('results').innerHTML=found.length?found.map((a,i)=>'<div class="result" data-i="'+i+'"><b>'+esc(a.name)+'</b><br><span class="muted">'+esc([a.city,a.countryName||a.country].filter(Boolean).join(', '))+' · '+esc(a.iata||a.icao||'')+'</span></div>').join(''):'لم يتم العثور على مطار مطابق.';[...$('results').querySelectorAll('.result')].forEach((el,i)=>el.onclick=()=>selectAirport(found[i]));}
$('q').addEventListener('keydown',e=>{if(e.key==='Enter')search();});
$('q').addEventListener('input',()=>{if($('q').value.trim().length>=2)search();else $('results').innerHTML='';});
function selectAirport(a){selected=a;map.setView([a.lat,a.lon],10);L.popup().setLatLng([a.lat,a.lon]).setContent('<b>'+esc(a.name)+'</b><br>'+esc(a.city||'')+' '+esc(a.countryName||a.country||'')+'<br>'+esc(a.iata||'')).openOn(map);$('nearby').textContent=(lang==='ar'?'المطار المختار: ':'Selected airport: ')+a.name+' — '+(a.city||'')+'. '+(lang==='ar'?'اختر نوع الخدمة أعلاه.':'Choose a service above.');}
function drawMarkers(){layers.forEach(l=>map.removeLayer(l));layers=[];const sample=visible.filter(a=>a.type==='large_airport');sample.forEach(a=>{const m=L.circleMarker([a.lat,a.lon],{radius:5,color:'#087ac5',fillOpacity:.8}).addTo(map);m.bindPopup('<b>'+esc(a.name)+'</b><br>'+esc(a.city||'')+', '+esc(a.countryName||a.country||''));m.on('click',()=>selectAirport(a));layers.push(m);});}
const oldApply=applyFilter;applyFilter=function(){oldApply();drawMarkers();};
async function nearby(kind){
 if(!selected){$('nearby').textContent=lang==='ar'?'اختر مطاراً أولاً.':'Select an airport first.';return;}
 $('nearby').textContent=lang==='ar'?'جارٍ البحث عن الخدمات القريبة…':'Searching nearby places…';
 const lat=selected.lat,lon=selected.lon,around='(around:5000,'+lat+','+lon+')';
 const hotel='nwr["tourism"~"hotel|motel|guest_house"]'+around+';';
 const taxi='nwr["amenity"="taxi"]'+around+';';
 const query='[out:json][timeout:25];('+ (kind==='hotel'?hotel:kind==='taxi'?taxi:hotel+taxi) +');out center 40;';
 try{
  const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:query});
  if(!r.ok)throw Error('Overpass '+r.status);
  const d=await r.json(),items=d.elements||[];
  const unique=[...new Map(items.map(x=>[x.type+'/'+x.id,x])).values()];
  if(!unique.length){$('nearby').textContent=lang==='ar'?'لم نعثر على نتائج ضمن 5 كم. قد لا تكون بيانات المنطقة متوفرة.':'No places found within 5 km. OpenStreetMap coverage may be limited.';return;}
  $('nearby').innerHTML=unique.map(x=>{
   const t=x.tags||{},isTaxi=t.amenity==='taxi',name=esc(t.name||t.brand||(lang==='ar'?'مكان دون اسم':'Unnamed place'));
   const p=x.type==='node'?{lat:x.lat,lon:x.lon}:x.center;
   const addr=[t['addr:street'],t['addr:city']||t['addr:town']].filter(Boolean).map(esc).join(', ');
   const maps=p?'https://www.google.com/maps/search/?api=1&query='+p.lat+','+p.lon:'#';
   const osm='https://www.openstreetmap.org/'+x.type+'/'+x.id;
   return '<div class="result"><b>'+(isTaxi?'🚕 ':'🏨 ')+name+'</b>'+(addr?'<br><span class="muted">'+addr+'</span>':'')+'<br><a href="'+maps+'" target="_blank" rel="noopener">'+(lang==='ar'?'الاتجاهات على الخريطة':'Directions')+'</a> · <a href="'+osm+'" target="_blank" rel="noopener">OpenStreetMap</a></div>';
  }).join('')+'<p class="muted">'+(lang==='ar'?'المصدر: OpenStreetMap / Overpass. قد تكون البيانات غير مكتملة أو قديمة.':'Source: OpenStreetMap / Overpass. Data may be incomplete or outdated.')+'</p>';
 }catch(e){$('nearby').textContent=lang==='ar'?'تعذر الوصول إلى خدمة البحث الآن. حاول لاحقاً.':'Nearby search is temporarily unavailable. Please try again.';}
}
function setLang(l){
lang=l;document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';
$('tagline').textContent=l==='ar'?'دليلك العالمي للمطارات والمدن والخدمات القريبة':'Your global guide to airports, cities and nearby services';
$('findTitle').textContent=l==='ar'?'البحث عن أي مطار في العالم':'Search any airport worldwide';
$('searchBtn').textContent=l==='ar'?'بحث':'Search';
$('q').placeholder=l==='ar'?'اسم المطار أو المدينة أو الدولة أو رمز IATA':'Airport, city, country or IATA code';
$('allAirports').textContent=l==='ar'?'كل المطارات':'All airports';
$('largeAirports').textContent=l==='ar'?'كبيرة':'Large';
$('mediumAirports').textContent=l==='ar'?'متوسطة':'Medium';
$('smallAirports').textContent=l==='ar'?'صغيرة':'Small';
$('mapTitle').textContent=l==='ar'?'خريطة المطارات العالمية':'World airports map';
$('nearTitle').textContent=l==='ar'?'🏨 الفنادق وسيارات الأجرة قرب المطار':'🏨 Hotels & taxis near airport';
$('chooseText').textContent=l==='ar'?'اختر مطاراً من نتائج البحث أو اضغط على علامة في الخريطة، ثم ابحث عن الخدمات القريبة ضمن 5 كم.':'Select an airport from search results or the map, then find nearby services within 5 km.';
$('hotelBtn').textContent=l==='ar'?'🏨 الفنادق':'🏨 Hotels';
$('taxiBtn').textContent=l==='ar'?'🚕 سيارات الأجرة':'🚕 Taxis';
$('bothBtn').textContent=l==='ar'?'عرض الكل':'Show all';
$('alertsTitle').textContent=l==='ar'?'🔔 تنبيهات المطارات والاضطرابات':'🔔 Airport disruption alerts';
$('alertText').textContent=l==='ar'?'ميزة التنبيهات الحية والإشعارات الفورية لم تُربط بعد بمصدر موثوق. لا توجد حالياً مراقبة مؤكدة للإضرابات أو التأخيرات؛ لن نعرض معلومات غير متحققة على أنها مباشرة.':'Live alerts and push notifications are not connected to a verified source yet. Strikes and delays are not currently monitored; unverified information will not be presented as live.';
}
load();