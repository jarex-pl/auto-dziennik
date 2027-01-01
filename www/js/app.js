import * as store from './store.js';
import { APP_URL, APK_URL, APK_VERSION } from './config.js';
import { VERSION, CHANGELOG } from './version.js';
import * as backup from './backup.js';
import { updates } from './updates.js';

const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const main=$('#main'), dlg=$('#dialog');
// Most do aplikacji na Androida (APK). W przeglądarce go nie ma.
const droid=window.AutoDziennikAndroid,droidVersion=Number(/AutoDziennikAndroid\/(\d+)/.exec(navigator.userAgent)?.[1]||0),droidWait=new Map();
if(droid)droid.onmessage=e=>{const m=JSON.parse(e.data);droidWait.get(m.id)?.(m.data??m.ok);droidWait.delete(m.id)};
const toDroid=m=>new Promise(ok=>{const id=Math.random().toString(36).slice(2);droidWait.set(id,ok);droid.postMessage(JSON.stringify({...m,id}))});
const base64=async b=>(await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)})).split(',')[1];
window.autoBack=()=>{if($('#dialog2').open){$('#dialog2').close();return true}if(dlg.open){dlg.close();return true}if(signed&&cars.length&&page!==startPage()){navigate('start');return true}return false};
const paths={
 home:'M3 10L12 3 21 10V20Q21 21 20 21H15V14H9V21H4Q3 21 3 20Z',
 book:'M4 5A2 2 0 0 1 6 3H20V21H6A2 2 0 0 1 4 19ZM4 19A2 2 0 0 1 6 17H20M8 8H16M8 12H13',
 cost:'M3 20V12H7V20ZM10 20V4H14V20ZM17 20V9H21V20Z',
 car:'M3 10L5.5 4.8Q6 4 7 4H17Q18 4 18.5 4.8L21 10M2 9L4 10H20L22 9M3 10L2 13V18H22V13L21 10M4 18V20M20 18V20M6 14H8M16 14H18',
 bell:'M5 10A7 7 0 0 1 19 10C19 16 22 15 21 18H3C2 15 5 16 5 10ZM10 21Q12 23 14 21',
 shield:'M12 2C15 4 18 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q7 5 12 2ZM8 12L11 15 16 9',
 down:'M6 9L12 15 18 9',plus:'M12 4V20M4 12H20',x:'M6 6L18 18M6 18L18 6',
 camera:'M8 6L10 3H14L16 6H20Q22 6 22 8V18Q22 20 20 20H4Q2 20 2 18V8Q2 6 4 6ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13Z',
 speed:'M3 18A10 10 0 1 1 21 18ZM12 14L17 9M6 12L7 12.5M11 7V8',
 wallet:'M20 8H5A2 2 0 0 1 5 4H18V8M3 6V18Q3 20 5 20H20V8M21 12H16A2 2 0 0 0 16 16H21Z',
 fuel:'M3 21V5Q3 3 5 3H12Q14 3 14 5V21M2 21H15M4 10H13M14 13Q17 12 17 15V17A2 2 0 0 0 21 17V8L17 4M18 5V9H21',
 wrench:'M21 7A6 6 0 0 1 13 14L6 21A2.2 2.2 0 0 1 3 18L10 11A6 6 0 0 1 17 3L13 7 17 11Z',
 tire:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM18 12A6 6 0 1 1 6 12A6 6 0 1 1 18 12ZM12 12L12 6M12 12L6 11M12 12L9 17M12 12L16 17M12 12L18 10',
 calendar:'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5ZM3 10H21M8 3V7M16 3V7M9 15L11 17 15 13',
 other:'M4 12H4.4M11.8 12H12.2M19.6 12H20',edit:'M15 5L19 9M4 16L17 3Q18 2 19 3L21 5Q22 6 21 7L8 20 3 21ZM13 21H21',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 1 1 18 10.5ZM16 16L21 21',
 trash:'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',
 check:'M5 12L10 17 20 6',
 lock:'M6 10H18Q20 10 20 12V19Q20 21 18 21H6Q4 21 4 19V12Q4 10 6 10ZM7 10V7A5 5 0 0 1 17 7V10M12 14V17',
 backup:'M7 18H6A5 5 0 0 1 5 8A7 7 0 0 1 18 8A5 5 0 0 1 18 18H17M12 21V11M8 15L12 11 16 15',
 pdf:'M14 2H6Q4 2 4 4V20Q4 22 6 22H18Q20 22 20 20V8ZM14 2V8H20M12 11V18M9 15L12 18 15 15',
 warn:'M12 3L22 20H2ZM12 9.5V14M12 17V17.1',
 parking:'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3ZM9.5 17V7H13A3 3 0 0 1 13 13H9.5',
 wash:'M12 3C8 8 5 11 5 14.5A7 7 0 0 0 19 14.5C19 11 16 8 12 3ZM9 15A3 3 0 0 0 12 18',
 users:'M15 20V18A4 4 0 0 0 11 14H6A4 4 0 0 0 2 18V20M12.5 7A4 4 0 1 1 4.500 7A4 4 0 1 1 12.5 7ZM22 20V18A4 4 0 0 0 19 14.200M16 3.200A4 4 0 0 1 16 10.800',
 restore:'M4 5V10H9M4.500 10A8.500 8.500 0 1 1 4 14.500',
 user:'M20 21V19A5 5 0 0 0 15 14H9A5 5 0 0 0 4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7Z',
 phone:'M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2ZM11 18H13',
 list:'M8 6H21M8 12H21M8 18H21M3.5 6H3.600M3.500 12H3.600M3.500 18H3.600',
 qr:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H17V17H14ZM21 14V17M17 21H21V20M14 21V20',
 exit:'M9 21H5Q3 21 3 19V5Q3 3 5 3H9M16 17L21 12 16 7M21 12H9',
 dots:'M12 5V5.100M12 12V12.100M12 19V19.100',right:'M9 6L15 12 9 18',
 minus:'M5 12H19',clock:'M12 7V12L15 14M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12Z',undo:'M9 14L4 9L9 4M4 9H14A6 6 0 0 1 14 21H11',copy:'M10 8H19Q21 8 21 10V19Q21 21 19 21H10Q8 21 8 19V10Q8 8 10 8ZM4.500 16Q3 16 3 14V5Q3 3 5 3H14Q16 3 16 4.500',out:'M14 4H20V10M20 4L11 13M18 14V18Q18 20 16 20H6Q4 20 4 18V8Q4 6 6 6H10',
 scan:'M3 8V5Q3 3 5 3H8M16 3H19Q21 3 21 5V8M21 16V19Q21 21 19 21H16M8 21H5Q3 21 3 19V16M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z',
 photo:'M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM3 17L9 11 14 16 16 14 21 19M17 8A1.5 1.5 0 1 1 14 8A1.5 1.5 0 1 1 17 8Z'
};
function ic(k,n=22){return '<svg class="ico" style="--i:'+n+'px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='other'||k==='dots'?3.2:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
const types={fuel:['Paliwo','#70e7c7','Tankowanie'],wrench:['Serwis','#7fb7ff','Wymiana oleju'],warn:['Naprawa','#ff9fb2','Naprawa'],tire:['Opony','#bd9bfa','Wymiana opon'],shield:['Polisa','#ffbc79','Ubezpieczenie OC'],calendar:['Badanie','#7fdee9','Badanie techniczne'],parking:['Opłaty','#ead67a','Parking'],wash:['Myjnia','#a9df76','Mycie auta'],other:['Inne','#bac4d7','Inny wydatek']};
const untilTypes=['shield','calendar','parking'],dateLabel={shield:'Data zakupu',calendar:'Data badania'};
function localGet(k){try{return localStorage.getItem('autodziennik.'+k)}catch{return null}}
function localSet(k,v){try{v==null?localStorage.removeItem('autodziennik.'+k):localStorage.setItem('autodziennik.'+k,v)}catch{}}
const names=['Toyota Yaris Cross','Toyota Auris','Audi A6'];
function esc(x){return String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')}
const grp=s=>s.replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0');
const loc=(n,d=0)=>{const [i,f]=Math.abs(Number(n)).toFixed(d).split('.');return (n<0?'-':'')+grp(i)+(f?','+f:'')};
const money=n=>loc(n/100,n%100?2:0)+' zł';
function dateStr(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function day(n=0){const d=new Date();d.setDate(d.getDate()+n);return dateStr(d)}
let today=day(),year=Number(today.slice(0,4));
const dt=(s,full=false)=>new Date(s+'T12:00:00').toLocaleDateString('pl-PL',{day:'numeric',month:full?'long':'short',year:'numeric'});
const diff=s=>Math.round((Date.parse(s)-Date.parse(today))/86400000);
let cars=[],wanted=localGet('auto');
let leaving=false,trash=[],signed=null,ready=false,pendingCode='',idx=0,page='home',ft='all',q='',period='all',histPeriod='all',draftPic,draftCrop,toastTimer,remAll=false,lastHtml='',askCars=false,allCars=[];
const car=()=>cars[idx], mileage=()=>Math.max(car().km,...car().entries.map(e=>e.km)),kmOf=c=>Math.max(c.km,...c.entries.map(e=>e.km)),sum=arr=>arr.reduce((v,e)=>v+e.cost,0),selected=p=>car().entries.filter(e=>p==='all'||e.date.startsWith(p));
const sorted=a=>[...a].sort((a,b)=>b.date.localeCompare(a.date)||(a.km&&b.km?b.km-a.km:0)||(b.at||0)-(a.at||0));
// Każde zdjęcie jest w tej samej ramce. Kadr (położenie i przybliżenie) dopisujemy na końcu adresu zdjęcia: #kadr=x,y,zoom.
const CROP={x:50,y:50,z:1};
function crop(pic,y=50){
const i=typeof pic==='string'?pic.lastIndexOf('#kadr='):-1;if(i<0)return {src:pic,...CROP,y};
const [x,yy,z]=pic.slice(i+6).split(',').map(Number),ok=(v,a,b,d)=>v>=a&&v<=b?v:d;return {src:pic.slice(0,i),x:ok(x,0,100,50),y:ok(yy,0,100,50),z:ok(z,.4,4,1)}
}
const withCrop=(src,k)=>src+'#kadr='+[k.x,k.y].map(v=>Math.round(v*10)/10).join(',')+','+Math.round(k.z*100)/100;
/** Proporcje zdjęcia odczytane wprost z nagłówka JPEG, więc układ jest gotowy, zanim zdjęcie się wyświetli. */
const ratios=new Map();
function ratioOf(src){
const key=src.length+src.slice(-40);if(ratios.has(key))return ratios.get(key);let out=1.5;
try{
const b=Uint8Array.from(atob(src.slice(23,23+16000)),c=>c.charCodeAt(0));
for(let i=2;i<b.length-9&&b[i]===255;){const m=b[i+1];if(m>=0xC0&&m<=0xCF&&![0xC4,0xC8,0xCC].includes(m)){out=((b[i+7]<<8)+b[i+8])/((b[i+5]<<8)+b[i+6]);break}i+=2+(b[i+2]<<8)+b[i+3]}
}catch{}
if(!(out>.1&&out<10))out=1.5;ratios.set(key,out);return out
}
/** Skala, przy której widać całe zdjęcie w ramce 2,35:1 (1 = zdjęcie wypełnia ramkę). */
const FRAME=2.35,wholeZoom=r=>Math.min(r/FRAME,FRAME/r);
/** Rysuje zdjęcie tak jak w aplikacji: wykadrowane, a gdy jest oddalone, na rozmytym tle z tego samego zdjęcia. */
function drawCrop(g,W,H,im,k){
const w0=im.naturalWidth,h0=im.naturalHeight,cover=Math.max(W/w0,H/h0),w=w0*cover*k.z,h=h0*cover*k.z,x=(W-w)*k.x/100,y=(H-h)*k.y/100;
if(w>=W-1&&h>=H-1){g.drawImage(im,x,y,w,h);return}
const small=document.createElement('canvas');small.width=24;small.height=Math.max(4,Math.round(24*H/W));const q=small.getContext('2d'),c2=Math.max(24/w0,small.height/h0);q.drawImage(im,(24-w0*c2)/2,(small.height-h0*c2)/2,w0*c2,h0*c2);
g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(small,-W*.04,-H*.04,W*1.08,H*1.08);g.fillStyle='rgba(8,12,17,.45)';g.fillRect(0,0,W,H);
const cv=document.createElement('canvas');cv.width=Math.ceil(w);cv.height=Math.ceil(h);const t=cv.getContext('2d');t.drawImage(im,0,0,w,h);t.globalCompositeOperation='destination-in';
for(const [on,x1,y1] of [[w<W-1,w,0],[h<H-1,0,h]])if(on){const f=t.createLinearGradient(0,0,x1,y1);[[0,0],[.07,1],[.93,1],[1,0]].forEach(([p,a])=>f.addColorStop(p,'rgba(0,0,0,'+a+')'));t.fillStyle=f;t.fillRect(0,0,cv.width,cv.height)}
g.drawImage(cv,x,y)
}
/** Zdjęcie z bazy jako adres w pamięci przeglądarki. Dzięki temu ekran nie przerabia za każdym razem setek kilobajtów tekstu. */
const picUrls=new Map();
function picUrl(src){
if(!src.startsWith('data:image/jpeg;base64,'))return src;
let u=picUrls.get(src);if(u)return u;
try{u=URL.createObjectURL(new Blob([Uint8Array.from(atob(src.slice(23)),c=>c.charCodeAt(0))],{type:'image/jpeg'}))}catch{return src}
if(picUrls.size>40){const [k,old]=picUrls.entries().next().value;picUrls.delete(k);setTimeout(()=>URL.revokeObjectURL(old),60000)}
picUrls.set(src,u);return u
}
function photo(c){
const own=typeof c.pic==='string',k=own&&c.pic?crop(c.pic,c.y):null;let body='';
if(!own)body='<img alt="" class="sprite" src="garaz.png" style="--shift:'+[-.12,-100.68,-201.45][c.pic]+'%">';
else if(k){const r=ratioOf(k.src),src=esc(picUrl(k.src)),cw=Math.max(1,r/FRAME)*k.z,ch=Math.max(1,FRAME/r)*k.z;body=(k.z<1?'<img alt="" class="fill" src="'+src+'">':'')+'<img alt="" class="main'+(cw<.99?' fx':'')+(ch<.99?' fy':'')+'" src="'+src+'" style="--r:'+r.toFixed(4)+';--z:'+k.z+';--x:'+k.x+';--y:'+k.y+'">'}
return '<div class="bgpic '+(own?'own':'')+'">'+body+'</div>';
}
const plates={};
function plate(c){
const t=c.plate;return plates[t]??=(()=>{
const w=Math.round([...t].reduce((a,x)=>a+(x===' '?7:x==='I'||x==='1'?10.5:13),0)),W=w+38,star='M0-1.5L.45-.45 1.45-.45.6.2.9 1.3 0 .65-.9 1.3-.6.2-1.45-.45-.45-.45Z';
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' 32" width="'+W*2+'" height="64"><rect x=".75" y=".75" width="'+(W-1.5)+'" height="30.5" rx="4.5" fill="#fbfcfa" stroke="#10151b" stroke-width="1.5"/><path d="M5.2 1.5H20.500V30.500H5.200A3.700 3.700 0 0 1 1.500 26.800V5.200A3.700 3.700 0 0 1 5.200 1.500Z" fill="#003f99"/><g fill="#ffd21f">'+Array.from({length:12},(_,k)=>'<path transform="translate('+(11+5*Math.sin(k*Math.PI/6)).toFixed(2)+' '+(10.5-5*Math.cos(k*Math.PI/6)).toFixed(2)+')" d="'+star+'"/>').join('')+'</g><text x="11" y="27" fill="#fff" font-family="Arial,sans-serif" font-weight="700" font-size="8.500" text-anchor="middle">PL</text><text x="29" y="24" fill="#111" font-family="\'DIN Alternate\',Bahnschrift,\'Roboto Condensed\',Roboto,Arial,sans-serif" font-weight="700" font-size="22" textLength="'+w+'" lengthAdjust="spacingAndGlyphs" xml:space="preserve">'+esc(t)+'</text></svg>';
return '<img class="plate" alt="'+esc(t)+'" src="data:image/svg+xml,'+encodeURIComponent(svg).replaceAll("'",'%27')+'">'})()
}
const badge=(t,clr)=>'<span class="badge" style="--c:'+(clr||types[t][1])+'">'+ic(t,23)+'</span>';
const btn=(a,html,cl='btn',label='')=>'<button type="button" class="'+cl+'" data-a="'+a+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+html+'</button>';
const addButton=(action='entry',label='Dodaj wpis')=>btn(action,ic('plus',21)+label);
// Dwa główne ekrany: „Garaż” (wszystkie auta, start) i „Auto” (dane jednego, wybranego auta).
const tabs=[['car','Garaż','home'],['home','Auto','car'],['book','Historia','book'],['cost','Koszty','cost']];
const startPage=()=>cars.length>1?'car':'home';
const urgentCount=()=>cars.reduce((n,c)=>n+c.rem.filter(e=>urgent(e,c)).length,0);
function header(){
const alarm=urgentCount(),items=tabs.map(([id,n,icon])=>btn('page:'+id,ic(icon,20)+n,'navbtn '+(page===id?'active':'')));
$('#head').innerHTML='<div class="headbar">'+btn('page:start','<span class="logo"><i></i><i></i><i></i></span><span>Auto<i>Dziennik</i></span>','brand','AutoDziennik, ekran startowy')+'<nav class="tabs">'+items.join('')+'</nav><div class="actions">'+btn('account',ic('user',18)+(navigator.onLine?'Konto':'Offline'),'demo'+(updates.ready||oldShell()?' upd':''),'Konto i ustawienia')+btn('remall',ic('bell',22)+(alarm?'<i class="num">'+(alarm>9?'9+':alarm)+'</i>':''),'circle bell'+(alarm?' on':''),alarm?'Terminy, zbliża się: '+alarm:'Terminy i przypomnienia')+'</div></div>';
items.splice(2,0,btn('entryask',ic('plus',29),'plus','Dodaj wpis'));
$('#mobile').innerHTML=items.join('');
$$('.navbtn.active').forEach(el=>el.setAttribute('aria-current','page'));
}
const sep='<span class="sep">·</span>';
const isMe=u=>u===store.me()?.uid,personName=(u,c=car())=>c?.people.find(p=>p.uid===u)?.name||'była osoba';
/** Dodatkowe dane wpisu i terminu (stan, opis, odłożenie). null usuwa pole. */
function put(o,patch){const d={...o.dane,...patch};for(const k in d)if(d[k]===null||d[k]===''||d[k]===undefined)delete d[k];if(Object.keys(d).length)o.dane=d;else delete o.dane}
const fixTypes=['wrench','warn','tire','other'],stateOf=e=>e.dane?.stan||'',okWord=t=>t==='warn'?'Naprawione':'Wykonane';
const stateChip=e=>{const x=stateOf(e);return x?'<span class="state '+x+'">'+ic(x==='ok'?'check':x==='problem'?'warn':'clock',14)+(x==='ok'?okWord(e.t):x==='problem'?'Problem':'Ciąg dalszy')+'</span>':''};
const problems=c=>sorted(c.entries).filter(e=>stateOf(e)==='problem'),fixTerm=(e,c=car())=>c.rem.find(k=>k.dane?.fix===e.id);
const snoozed=e=>e.dane?.odloz>Date.now()?e.dane.odloz:0,stamp=t=>{const d=new Date(t);return (dateStr(d)===today?'dziś':dateStr(d)===day(1)?'jutro':dt(dateStr(d)))+', '+d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'})};
/** Nierozwiązany problem na ekranie auta. */
function problemCard(e){
const f=fixTerm(e);
return '<div class="probcard">'+btn('state:'+e.id,badge(e.t,'#ffc177')+'<span class="grow"><b class="ell">'+esc(e.title)+'</b><small>'+dt(e.date)+(e.cost?sep+money(e.cost):'')+'</small></span>'+stateChip(e),'item')+(e.dane.prob?'<p>'+esc(e.dane.prob)+'</p>':'')+(f?'<p class="belled">'+ic('calendar',15)+'Nowy termin: '+esc(termText(f))+'</p>':'')+'<div class="two">'+btn(f?'remind:'+f.id:'refix:'+e.id,f?'Zobacz termin':'Nowy termin','ghost')+btn('fixed:'+e.id,ic('check',18)+okWord(e.t))+'</div></div>'
}
/** Wiersz wpisu. look: 'rok' gęsta lista z pełną datą, 'miesiac' Historia, gdzie rok stoi już w nagłówku miesiąca. */
function record(e,look){
const short=look==='rok'||look==='miesiac',when=s=>dt(s,!short);
const bell=car().rem.find(k=>k.src==='w:'+e.id);
return btn('entry:'+e.id,badge(e.t)+'<span class="grow"><b class="ell">'+esc(e.title)+'</b><small class="meta"><span>'+(look==='miesiac'?dt(e.date).replace(/\s\d{4}.*$/,''):dt(e.date))+(e.km?sep+loc(e.km)+' km':'')+(e.by&&!isMe(e.by)?sep+'<span class="who" title="Wpis dodała ta osoba">'+ic('user',12)+esc(personName(e.by))+'</span>':'')+'</span>'+(short?stateChip(e):'')+'</small>'+(e.until?'<small>Ważne do '+when(e.until)+'</small>':'')+(bell?'<small class="belled">'+ic('bell',short?12:14)+when(bell.date)+(bell.time?', '+bell.time:'')+'</small>':'')+(short?'':stateChip(e))+(stateOf(e)==='problem'&&e.dane.prob?'<small class="prob">'+esc(e.dane.prob)+'</small>':'')+'</span><span class="sum">'+money(e.cost)+'</span>','item line')
}
function urgent(e,c=car()){return (e.date&&diff(e.date)<=14)||(e.km&&e.km-kmOf(c)<=500)}
/** Jak pilny jest termin: im mniej, tym pilniejszy (dni, a kilometry przeliczone na dni). */
const pressure=(e,c)=>Math.min(e.date?diff(e.date)+(e.time?Number(e.time.slice(0,2))/100:0):1e9,e.km?(e.km-kmOf(c))*14/500:1e9);
const allTerms=()=>cars.flatMap(c=>c.rem.map(e=>({e,c}))).sort((a,b)=>pressure(a.e,a.c)-pressure(b.e,b.c));
const nearKm=(e,km)=>!e.date||(!!e.km&&(e.km-km)/10000<diff(e.date)/365);
const termText=e=>e.time?dt(e.date,true)+', '+e.time:e.date&&e.km?'Do '+dt(e.date)+' lub '+loc(e.km)+' km':e.date?termWord(e.t)+dt(e.date,true):'Do '+loc(e.km)+' km';
/** Termin na ekranie auta: słowo w pierwszym wierszu, data w drugim. Data nigdy nie łamie się w połowie. */
const termHtml=(e,split)=>{const gap=split?'<br>':' ',nb=x=>'<span class="nb">'+x+'</span>';return e.time?(split&&!manual(e)?'Zaplanowane<br>':'')+nb(termText(e)):!e.date?nb(termText(e)):e.km?nb('Do '+dt(e.date))+gap+nb('lub '+loc(e.km)+' km'):termWord(e.t).trim()+gap+nb(dt(e.date,true))};
const termWord=t=>untilTypes.includes(t)?'Ważne do ':'Do ';
function remLeft(e,km=mileage()){
const byKm=nearKm(e,km),gap=byKm?e.km-km:diff(e.date);
return !byKm?(gap===0?'Dzisiaj':gap===1?'Jutro':gap===-1?'Wczoraj':(gap>0?'Za ':'')+loc(Math.abs(gap))+' dni'+(gap<0?' temu':'')):(gap===0?'Teraz':(gap>0?'Za ':'')+loc(Math.abs(gap))+' km'+(gap<0?' po':''))
}
function reminder(e,c=car(),named=false,brief=false){
const km=kmOf(c),gap=nearKm(e,km)?e.km-km:diff(e.date),hot=urgent(e,c),color=gap<0?'#ff8b89':hot?'#ffc177':'#6de7c6';
const left=remLeft(e,km);
return btn('remind:'+e.id+':'+c.id,badge(e.t,color)+'<span class="grow"><b class="ell">'+esc(e.title)+'</b>'+(named?'<small class="which">'+esc(c.name)+'</small>'+(c.plate?plate(c):''):'')+'<small>'+termHtml(e,!named)+'</small>'+(e.place&&!brief?'<small>'+esc(e.place)+'</small>':'')+(snoozed(e)?'<small class="belled">'+ic('bell',14)+'Odłożone: '+stamp(snoozed(e))+'</small>':'')+'</span><span class="timeleft" style="--c:'+color+'">'+left+'</span>','item line'+(hot?gap<0?' late':' hot':''));
}
const reminders=()=>[...car().rem].sort((a,b)=>(Number(!!urgent(b))-Number(!!urgent(a)))||((a.date&&b.date)?(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')):a.date?-1:b.date?1:a.km-b.km));
// Powiadomienia: ile minut przed terminem. Bez godziny liczymy od 9:00 w dniu terminu.
const NOTIFY={timed:[[0,'O tej godzinie'],[30,'30 minut'],[60,'1 godzina'],[120,'2 godziny'],[1440,'1 dzień'],[2880,'2 dni'],[10080,'7 dni']],day:[[0,'Tego dnia'],[1440,'1 dzień'],[10080,'7 dni'],[20160,'14 dni'],[43200,'30 dni']]};
const defaultNotify=e=>e.time?[1440,60]:[10080,1440],notifyOf=e=>e.date?(e.notify||defaultNotify(e)):[];
const notifyText=n=>{const l=n.map(m=>[...NOTIFY.day,...NOTIFY.timed].find(x=>x[0]===m)?.[1]||m+' minut').map(x=>x[0].toLowerCase()+x.slice(1).replace('godzina','godzinę'));return n.length===1&&n[0]===0?'tego dnia':(l.length>1?l.slice(0,-1).join(', ')+' i '+l.at(-1):l[0])+' wcześniej'};
const termAt=e=>new Date(e.date+'T'+(e.time||'09:00')+':00').getTime();
function empty(s,action,title){return '<div class="empty">'+s+(action?btn(action,ic('plus',17)+title,'txtbtn'):'')+'</div>'}
function section(title,link,act,body,cls=''){return '<section class="'+cls+'"><div class="sectiontop"><h2>'+title+'</h2>'+btn(act,link,'txtbtn')+'</div><div class="panel">'+body+'</div></section>'}
function heading(name,extra=''){
return '<div class="titlebar"><div class="grow"><h1>'+name+'</h1>'+(page==='car'?'':page==='rem'&&allTermsView()?'<div class="carheader">Wszystkie auta</div>':btn('choose','<span class="carof"><span>'+esc(car().name)+ic('down',17)+'</span>'+(car().plate?plate(car()):'')+'</span>','switch'))+'</div>'+extra+'</div>';
}
function dash(){
const c=car(), yr=String(year),total=sum(selected(yr));
return '<section class="hero"><div class="view">'+photo(c)+'</div>'+btn('choose','<h1>'+esc(c.name)+'</h1>'+ic('down',25),'switch')+'<div class="model"><span>'+esc(c.engine)+(c.engine?sep:'')+c.year+'</span>'+(c.plate?btn('editcar:'+c.id,plate(c),'platebtn','Numer rejestracyjny '+c.plate+', edytuj'):btn('editcar:'+c.id,ic('plus',15)+'Dodaj nr rejestracyjny','addplate'))+'</div>'+(c.vin?btn('vin','<span>VIN</span><b>'+esc(c.vin)+'</b>'+ic('copy',17),'vinbar','Numer VIN '+c.vin+', kopiuj'):btn('editcar:'+c.id+':vin','<span>VIN</span><i>Dodaj numer</i>'+ic('plus',17),'vinbar'))+'<div class="metrics">'+
btn('mileage','<span>'+ic('speed',19)+'Przebieg</span><b>'+loc(mileage())+' <em>km</em></b>','metric')+
btn('annual','<span>'+ic('wallet',18)+'Koszty w '+yr+'</span><b>'+loc(total/100,total%100?2:0)+' <em>zł</em></b>','metric')+'</div>'+addButton()+
'<div class="dotbar">'+cars.map((c,i)=>btn('pick:'+c.id,'<i></i>',(i===idx?'on':'')+(c.rem.some(e=>urgent(e,c))?' warn':''),c.name)).join('')+'</div>'+btn('photo',ic('camera',20),'circle camera','Zmień tło samochodu')+'</section><div class="columns">'+btn('scan:'+c.id,badge('scan','#69f1cf')+'<span class="grow"><b>Zrób zdjęcie komunikatu</b></span>'+ic('right',18),'panel item scanbtn')+btn('card',badge('list','#69f1cf')+'<span class="grow"><b>Karta auta</b>'+(Object.keys(c.karta).length?'':'<small>Olej, filtry, opony, polisa</small>')+'</span>'+ic('right',18),'panel item scanbtn')+(problems(c).length?'<section class="problems">'+problems(c).map(problemCard).join('')+'</section>':'')+
section('Ostatnie wpisy','Cała historia','page:book',sorted(c.entries).slice(0,4).map(e=>record(e,'rok')).join('')||empty('Brak wpisów','entry','Dodaj pierwszy wpis'),'dense')+
section('Najbliższe terminy','Wszystkie','page:rem',reminders().slice(0,3).map(e=>reminder(e)).join('')||empty('Brak przypomnień','remind','Dodaj termin'),'next dense')+'</div>';
}
/** Zbliżające się terminy pozostałych aut, żeby żaden nie umknął. */
const allTermsView=()=>remAll&&cars.length>1;
function termsPage(){
const all=allTermsView(),list=all?allTerms():reminders().map(e=>({e,c:car()})),part=(title,l)=>l.length?'<section class="group"><h3>'+title+'</h3><div class="panel">'+l.map(t=>reminder(t.e,t.c,all)).join('')+'</div></section>':'';
return heading('Terminy',addButton('remindask','Dodaj termin'))+(cars.length>1?'<div class="switchrow">'+chips([['all','Wszystkie'],['one',esc(car().name)]],all?'all':'one','remset')+'</div>':'')+
(part('Zbliżają się',list.filter(t=>urgent(t.e,t.c)))+part('Później',list.filter(t=>!urgent(t.e,t.c)))||'<div class="panel">'+empty('Tu pojawią się wizyty i terminy.')+'</div>')
}
function chips(arr,sel,a){return '<div class="filters">'+arr.map(([k,t])=>btn(a+':'+k,t,'chip '+(sel===k?'sel':''))).join('')+'</div>'}
const years=()=>[['all','Cały okres'],...Array.from(new Set([String(year),...car().entries.map(e=>e.date.slice(0,4))])).sort().reverse().map(y=>[y,y])];
function history(){
return '<div class="dense">'+heading('Historia',addButton())+'<div class="stack"><div class="searchrow"><div class="search">'+ic('search',20)+'<input type="search" id="query" placeholder="Szukaj w historii" aria-label="Szukaj w historii" value="'+esc(q)+'"></div>'+btn('report',ic('pdf',20)+'PDF','ghost','Raport PDF')+'</div>'+chips([['all','Wszystkie'],...Object.keys(types).map(t=>[t,types[t][0]])],ft,'filter')+'</div>'+(histPeriod!=='all'?btn('everyyear','Rok '+histPeriod+ic('x',16),'txtbtn'):'')+'<div id="results">'+results()+'</div></div>';
}
function results(){
const list=sorted(selected(histPeriod).filter(e=>(ft==='all'||e.t===ft)&&[e.title,e.note,types[e.t][0],e.km||'',e.km?loc(e.km)+' km':'',money(e.cost),e.l?loc(e.l,2)+' l':'',dt(e.date,true)].join(' ').replaceAll('\u00a0',' ').toLowerCase().includes(q.trim().toLowerCase())));
return [...new Set(list.map(e=>e.date.slice(0,7)))].map(k=>{
let m=new Date(k+'-01T12:00:00').toLocaleDateString('pl-PL',{month:'long',year:'numeric'});
return '<section class="group"><h3>'+m[0].toUpperCase()+m.slice(1)+'</h3><div class="panel">'+list.filter(e=>e.date.startsWith(k)).map(e=>record(e,'miesiac')).join('')+'</div></section>'}).join('')||empty('Brak wpisów dla wybranych kryteriów.');
}
function costs(){
const a=selected(period),total=sum(a),parts=Object.keys(types).map(t=>[t,sum(a.filter(e=>e.t===t))]).filter(v=>v[1]).sort((a,b)=>b[1]-a[1]);
let last=0;
const grad=parts.map(([t,v])=>{let start=last;last+=v*100/total;return types[t][1]+' '+start+'% '+last+'%'}).join(',');
return heading('Koszty',addButton())+'<div class="stack">'+chips(years(),period,'period')+'<div class="panel summary breakdown"><div class="ring" style="background:'+(total?'conic-gradient('+grad+')':'#263341')+'"><div><small>Łącznie</small><b>'+money(total)+'</b></div></div><div>'+
(parts.map(([t,v])=>btn('part:'+t,'<span class="paint" style="--c:'+types[t][1]+'"></span><b class="grow">'+types[t][0]+'</b><span class="sum">'+money(v)+'</span>','item')).join('')||empty('Brak kosztów w tym okresie.'))+'</div></div>'+
btn('report',ic('pdf',20)+'Raport PDF','ghost w100')+section('Wydatki','Historia','fromcost',sorted(a).filter(e=>e.cost).map(record).join('')||empty('Brak wydatków'))+'</div>'
}
/** Jeden wiersz statusu na karcie auta: co się zbliża albo co będzie następne. */
function carStatus(c){
const km=kmOf(c),l=[...c.rem].sort((a,b)=>pressure(a,c)-pressure(b,c)),hot=l.filter(e=>urgent(e,c)),bad=problems(c);
const wrong=bad.length?btn('state:'+bad[0].id+':'+c.id,ic('warn',17)+'<span class="grow ell">'+esc(bad[0].title)+'</span><b>'+(bad.length>1?'Problemy: '+bad.length:'Problem')+'</b>','cc-row hot'):'';
if(!l.length)return wrong||btn('remindfor:'+c.id,ic('bell',17)+'<span class="grow">Brak terminów</span><span class="add">Dodaj</span>','cc-row');
return wrong+(hot.length?hot.slice(0,2):l.slice(0,1)).map(e=>btn('remind:'+e.id+':'+c.id,ic(e.t,17)+'<span class="grow ell">'+esc(e.title)+(e.time?' · '+e.time:'')+'</span><b>'+remLeft(e,km)+'</b>','cc-row'+(urgent(e,c)?' hot':''))).join('')+(hot.length>2?btn('remcar:'+c.id,'<span class="grow">Jeszcze '+plural(hot.length-2,'termin','terminy','terminów')+'</span>'+ic('right',16),'cc-row hot'):'')
}
function garagePage(){
const list=cars.map((c,i)=>({c,i,p:Math.min(...c.rem.filter(e=>urgent(e,c)).map(e=>pressure(e,c)),1e9)})).sort((a,b)=>a.p-b.p||a.i-b.i),hot=list.filter(x=>x.p<1e9).length;
return heading('Garaż',addButton('editcar','Dodaj auto'))+(hot?'<p class="notice">'+ic('bell',18)+(cars.length===1?'Zbliża się termin':hot===1?'Jedno auto ma zbliżający się termin':plural(hot,'auto ma','auta mają','aut ma')+' zbliżające się terminy')+'</p>':'')+'<div class="cards">'+list.map(({c,p})=>{
const late=p<0;return '<article class="carcard'+(p<1e9?late?' late':' hot':'')+'">'+btn('pick:'+c.id,'<div class="cc-pic">'+photo(c)+'</div><div class="cc-info"><div class="cc-top"><b>'+esc(c.name)+'</b><span>'+c.year+'</span></div><small>'+(c.plate?plate(c):'')+'<span class="km">'+loc(kmOf(c))+' km</span>'+'</small></div>','cc-main',c.name+(p<1e9?', zbliża się termin':'')+', otwórz')+btn('carmenu:'+c.id,ic('dots',20),'circle cc-more','Opcje: '+c.name)+carStatus(c)+'</article>'}).join('')+'</div><div class="stack below">'+btn('join',ic('users',19)+'Mam kod wspólnego auta','ghost')+'<div class="foot">'+(allCars.length>1?btn('orderask',ic('list',18)+'Kolejność','mutebtn'):'')+(allCars.length>1?btn('carspick',ic('car',18)+(cars.length<allCars.length?'Ukryte auta ('+(allCars.length-cars.length)+')':'Wybór aut'),'mutebtn'):'')+(trash.length?btn('trash',ic('trash',18)+'Kosz ('+trash.length+')','mutebtn'):'')+btn('account',ic('user',18)+'Konto i ustawienia','mutebtn')+'</div></div>'
}
function carMenu(id){
const c=byId(id);if(!c)return;
show('Opcje auta','<div class="panel">'+row('editcar:'+id,'edit','Edytuj dane','Nazwa, silnik, przebieg, tablica')+row('scan:'+id,'scan','Co to jest?','Rozpoznaj kontrolkę lub część ze zdjęcia')+row('card:'+id,'list','Karta auta','Olej, filtry, opony, polisa')+row('photo:'+id,'photo','Zdjęcie i kadr','Oddal, przybliż, przesuń lub wybierz inne')+row('share:'+id,'users','Wspólne auto',c.people.length>1?'Z: '+esc(others(c).join(', ')):'Zaproś drugą osobę')+row('delcar:'+id,'trash',mine(c)?'Usuń auto':'Usuń u mnie','','#ff8b89')+'</div>',c.name,c)
}
/** Lista aut do wyboru. action: co zrobić po wskazaniu auta. */
function carList(title,action){
show(title,'<div class="stack"><div>'+cars.map(c=>btn(action+':'+c.id,'<span class="thumb">'+photo(c)+'</span><span class="grow"><b>'+esc(c.name)+'</b><small>'+loc(kmOf(c))+' km</small>'+(c.plate?plate(c):'')+'</span>'+(c===car()&&action==='pick'?ic('check',20):''),'carpick w100')).join('')+'</div>'+(action==='pick'?btn('editcar',ic('plus')+'Dodaj auto','ghost'):'')+'</div>')
}
function emptyGarage(){
return '<div class="start"><h1>Twój garaż jest pusty</h1><p>Dodaj pierwsze auto albo wczytaj auto, które ktoś Ci udostępnił.</p><div class="stack">'+btn('editcar',ic('plus',21)+'Dodaj auto')+btn('join',ic('users',20)+'Mam kod wspólnego auta','ghost')+(trash.length?btn('trash',ic('trash',18)+'Kosz ('+trash.length+')','mutebtn'):'')+btn('account',ic('user',18)+'Konto i kopia zapasowa','mutebtn')+'</div></div>'
}
function welcomePage(){
return '<div class="start"><div class="pic">'+photo({pic:0})+'</div><div class="brand"><span class="logo"><i></i><i></i><i></i></span><span>Auto<i>Dziennik</i></span></div><p>Historia, koszty i terminy Twoich aut. Na każdym telefonie te same dane.</p><div class="stack">'+btn('login',ic('lock',20)+'Wczytaj moje dane')+btn('newbase',ic('plus',21)+'Utwórz nową bazę','ghost')+btn('join',ic('users',19)+'Mam kod wspólnego auta','txtbtn')+'</div></div>'
}
let backSync=()=>{}; // pilnuje klawisza cofania, patrz niżej
function render(reset=true){
backSync();
idx=Math.max(0,Math.min(idx,cars.length-1));
if(day()!==today){today=day();year=Number(today.slice(0,4))}
if(leaving||signed===null||signed&&!ready){$('#head').hidden=$('#mobile').hidden=true;lastHtml='';main.innerHTML='<div class="splash" role="status"><span class="logo"><i></i><i></i><i></i></span><p>Wczytuję…</p></div>';return}
$('#head').hidden=$('#mobile').hidden=!signed;
if(!signed||!cars.length){if(signed)header();lastHtml='';main.innerHTML=signed?emptyGarage():welcomePage();if(reset)window.scrollTo(0,0);return}
header();
const other=page==='book'?history():page==='cost'?costs():page==='car'?garagePage():page==='rem'?termsPage():'';
const html=page==='home'?dash():'<div class="content">'+other+'</div>';
main.classList.toggle('calm',!reset);
if(!reset&&html===lastHtml&&main.firstChild)return;
lastHtml=html;main.innerHTML=html;
if(reset)window.scrollTo(0,0);
if($('#query'))$('#query').oninput=e=>{q=e.target.value;$('#results').innerHTML=results()};
if($('.filters .sel'))$('.filters').scrollLeft=Math.max(0,$('.filters .sel').offsetLeft-$('.filters').offsetLeft-65)
}
function navigate(id,annual=false){page=id==='start'?startPage():id;remAll=false;ft='all';q='';period=annual?String(year):'all';histPeriod='all';render()}
function select(id){const i=cars.findIndex(c=>c.id===id);if(i>=0)idx=i;wanted=id;localSet('auto',id)}
const byId=id=>cars.find(c=>c.id===id);
function notify(s){clearTimeout(toastTimer);const t=$('#toast');t.textContent=s;try{if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}catch{}t.className='show';toastTimer=setTimeout(()=>{t.className='';setTimeout(()=>{try{if(!t.className)t.hidePopover()}catch{}},250)},2900)}
function show(title,html,sub='',tab=null){
dlg.innerHTML='<div class="sheethead row"><div class="grow"><h2 id="dialogTitle">'+title+'</h2>'+(sub?'<div class="subcar"><small>'+esc(sub)+'</small>'+(tab?.plate?plate(tab):'')+'</div>':'')+'</div>'+btn('close',ic('x',22),'circle','Zamknij')+'</div><div class="sheetbody">'+html+'</div>';
if(!dlg.open)dlg.showModal();dlg.scrollTop=0;$('.sheethead button').focus({preventScroll:true})
}
function done(message,reset=false){dlg.close();render(reset);notify(message)}
function error(s){if(!$('#error')){notify(s);return false}$('#error').textContent=s;$('#error').scrollIntoView({block:'nearest'});return false}
function form(title,html,onSave,save='Zapisz',remove='',sub=car()?.name){
show(title,'<form class="stack" autocomplete="on">'+html+'<div class="error" id="error" role="alert"></div><div class="savebar">'+(remove?btn(remove,ic('trash',21),'ghost danger','Usuń'):'')+'<button type="submit" class="btn">'+save+'</button></div></form>',sub,sub&&sub===car()?.name?car():null);
const cid=sub?car()?.id:null;
$('dialog form').onsubmit=async e=>{
e.preventDefault();const f=e.target,b=$('dialog form [type=submit]');if(b.disabled)return;
const data=Object.fromEntries(new FormData(f));for(const k in data)if(typeof data[k]==='string'&&!f.elements[k]?.dataset?.raw)data[k]=data[k].trim();
$$('dialog [data-num]').forEach(i=>{if(i.name in data)data[i.name]=data[i.name].replace(/\s/g,'')});
if(cid&&car()?.id!==cid){if(!byId(cid))return error('To auto nie jest już dostępne.');select(cid)}
const label=b.textContent;b.disabled=true;
try{await onSave(data,b)}catch(x){error(problem(x))}finally{if(b.isConnected){b.disabled=false;b.textContent=label}}
}
}
function problem(x){
const c=x?.code||'';
return ({'offline':'Brak połączenia z internetem. Spróbuj ponownie.','auth/network-request-failed':'Brak połączenia z internetem. Spróbuj ponownie.','unavailable':'Brak połączenia z internetem. Spróbuj ponownie.',
'auth/invalid-credential':'Zły e-mail lub hasło.','auth/wrong-password':'Zły e-mail lub hasło.','auth/user-not-found':'Zły e-mail lub hasło.','auth/invalid-email':'Sprawdź adres e-mail.',
'auth/email-already-in-use':'To konto już istnieje. Wybierz „Wczytaj moje dane”.','auth/weak-password':'Hasło jest za krótkie. Użyj co najmniej 8 znaków.','auth/too-many-requests':'Za dużo prób. Odczekaj kilka minut.',
'permission-denied':'Serwer nie przyjął zmiany. Jeśli to wizyta z godziną, wklej w Firebase najnowsze reguły.','no-code':'Nie ma takiego kodu albo auto zostało usunięte. Poproś o nowy.','old-code':'Ten kod stracił ważność. Poproś o nowy.','used-code':'Ten kod został już użyty. Poproś o nowy.','own-code':'To Twój własny kod. Podaj go drugiej osobie.'})[c]||'Coś poszło nie tak. Spróbuj ponownie.'+(c?' ('+c+')':'')
}
/** Zmienia auto: robi kopię, wprowadza zmianę i zapisuje różnicę. Lista na ekranie zawsze pochodzi z bazy, więc pokazuje tylko to, co naprawdę zapisano. */
function change(what,edit,c=car()){
const now={...c,entries:c.entries.map(e=>({...e})),rem:c.rem.map(r=>({...r}))};edit(now);
store.commit(c,now,what) // ekran odświeży się, gdy baza potwierdzi zapis w telefonie
}
const field=(label,key,value='',options='required maxlength="60"')=>'<label class="field">'+label+'<input name="'+key+'" value="'+esc(value)+'" '+options+'></label>';
/** Nazwa w polu, które samo rośnie, więc długi tekst widać w całości. */
/** „: 1.8.3 → 1.8.4”, gdy numer nowej wersji jest znany. */
const fromTo=(lead='')=>updates.next&&updates.next!==VERSION?lead+' <span class="nb">'+VERSION+' → '+esc(updates.next)+'</span>':'';
const nameField=(label,value)=>'<label class="field">'+label+'<textarea class="auto line" name="title" rows="1" required maxlength="60" enterkeyhint="done">'+esc(value)+'</textarea></label>';
/** Starsze przeglądarki nie znają field-sizing, więc wysokość pola liczymy sami. */
const fitText=()=>{if(!CSS.supports('field-sizing','content'))$$('dialog textarea.auto').forEach(t=>{if(!t.offsetParent)return;t.style.height='auto';t.style.height=t.scrollHeight+2+'px'})};
const num='inputmode="numeric" data-num="int" maxlength="9" required';
const two=(a,b)=>'<div class="two">'+a+b+'</div>';
const decimal='inputmode="decimal" data-num="dec" maxlength="12" pattern="[0-9\\s]+([.,][0-9]{0,2})?" title="Wpisz liczbę z maksymalnie dwoma miejscami po przecinku"';
function groupInput(el){
const dec=el.dataset.num==='dec',keep=dec?/[^\d.,]/g:/\D/g,before=el.value.slice(0,el.selectionStart).replace(keep,'').length;
let v=el.value.replace(keep,''),i=dec?v.search(/[.,]/):-1;
el.value=grp((i<0?v:v.slice(0,i)).replace(/^0+(?=\d)/,'').slice(0,7))+(i<0?'':','+v.slice(i+1).replace(/\D/g,'').slice(0,2));
let p=0,n=before;while(n>0&&p<el.value.length){if(el.value[p]!=='\u00a0')n--;p++}
if(document.activeElement===el)el.setSelectionRange(p,p)
}
const readDec=s=>Number(s.replace(',','.'));
function picks(current){
return '<div class="pickgrid">'+Object.keys(types).map(t=>btn('type:'+t,'<span style="--c:'+types[t][1]+'">'+ic(t)+'</span>'+types[t][0],'pick '+(t===current?'sel':''))).join('')+'</div><input type="hidden" name="t" value="'+current+'">'
}
const manual=r=>!!r.src?.startsWith('w:'); // przypomnienie ustawione dzwonkiem we wpisie
const isOil=(t,title)=>t==='wrench'&&/olej/i.test(title)&&!/skrzyn|napęd|hydraul|mości|reduktor/i.test(title);
function addMonths(date,n){const d=new Date(date+'T12:00:00'),k=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(k,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return dateStr(d)}
const oilTerm=(e,base=0)=>({...(e.next.m?{date:addMonths(e.date,e.next.m)}:{}),...(e.next.km?{km:(e.km||base)+e.next.km}:{})});
function linkOil(c,e,old){
const mine=c.rem.find(r=>r.src===e.id);
if(!e.next){c.rem=c.rem.filter(r=>r!==mine);return}
if(mine&&old&&old.date===e.date&&old.km===e.km&&old.next?.m===e.next.m&&old.next?.km===e.next.km)return;
if(c.entries.some(x=>x.id!==e.id&&isOil(x.t,x.title)&&(x.date>e.date||x.date===e.date&&x.km>e.km))){c.rem=c.rem.filter(r=>r!==mine);return}
const same=c.rem.find(r=>!manual(r)&&isOil(r.t,r.title));
c.rem=[...c.rem.filter(r=>r!==mine&&(manual(r)||!isOil(r.t,r.title))),{id:mine?.id||same?.id||store.newId(),t:'wrench',title:'Wymiana oleju',...oilTerm(e,kmOf(c)),src:e.id,...keepNotify(mine||same)}]
}
/** Własne ustawienie przypomnień przechodzi na następny termin. Wyłączone tylko raz (Anuluj) nie wycisza kolejnych lat. */
const keepNotify=(r,date)=>r?.notify&&(r.notify.length||r.date===date)?{notify:r.notify}:{};
function linkTerm(c,e,old){
if(isOil(e.t,e.title)||old?.next)return linkOil(c,e,old);
const mine=c.rem.find(r=>r.src===e.id),same=c.rem.find(r=>r.src!==e.id&&!manual(r)&&r.date&&r.t===e.t&&r.title.toLowerCase()===e.title.toLowerCase());
if(!e.until){c.rem=c.rem.filter(r=>r!==mine);return}
if(same&&same.date>e.until){c.rem=c.rem.filter(r=>r!==mine);return}
c.rem=[...c.rem.filter(r=>r!==mine&&r!==same),{id:mine?.id||same?.id||store.newId(),t:e.t,title:e.title,date:e.until,src:e.id,...keepNotify(mine||same,e.until),...(mine?.dane&&mine.date===e.until?{dane:mine.dane}:{})}]
}
function validUntil(date,t){
if(!date||!['shield','calendar'].includes(t))return '';
const d=new Date(date+'T12:00:00');d.setFullYear(d.getFullYear()+1);if(t==='shield')d.setDate(d.getDate()-1);return dateStr(d)
}
/** Sekcja formularza z nagłówkiem. */
const sec=(icon,title,html,id='')=>'<section class="sec"'+(id?' id="'+id+'"':'')+'><h3>'+ic(icon,18)+title+'</h3>'+html+'</section>';
function entryForm(id,pre=null){
id||=null;const old=car().entries.find(e=>e.id===id), t=old?.t||pre?.t||'wrench';
const firstDate=old?.date||(pre?.date&&(pre.date<=today||pre.plan)?pre.date:'')||today;
form(old?'Edytuj wpis':pre?.plan?'Nowy termin':pre?.term?'Wykonane':'Dodaj wpis',(!old&&!pre?btn('scandoc',ic('scan',20)+'Wypełnij ze zdjęcia dokumentu','ghost'):'')+
sec('edit','Co',(pre?.term||pre?.plan?'<input type="hidden" name="t" value="'+t+'">':picks(t))+nameField('Nazwa wpisu',old?.title||pre?.title||types[t][2])+'<label class="field">Opis<textarea class="auto" name="note" placeholder="Warsztat, części lub dodatkowe informacje" maxlength="800">'+esc(old?.note??pre?.note)+'</textarea></label>')+
sec('calendar','Kiedy i ile',two(field('<span id="dateLabel">'+(dateLabel[t]||'Data')+'</span>','date',firstDate,'type="date" min="1900-01-01" max="2200-01-01" required'),'<div id="kmBox">'+field('Przebieg (km)','km',old?.km?loc(old.km):pre?.km||'','inputmode="numeric" data-num="int" maxlength="9" placeholder="Opcjonalnie"')+'</div><div id="planBox" hidden>'+field('Godzina','planTime',pre?.time||'10:00','type="time"')+'</div>')+'<p class="caption tight" id="kmInfo">Teraz auto ma '+loc(mileage())+' km. Wyższa liczba we wpisie zaktualizuje licznik.</p><p class="caption tight" id="planInfo" hidden>To plan na przyszłość. Znajdziesz go w Terminach.</p>'+
'<div class="two"><label class="field"><span id="costLabel">Koszt (zł)</span><input name="cost" value="'+esc(old?loc(old.cost/100,2):pre?.cost??'')+'" '+decimal+' placeholder="0,00" required></label><div id="litres" '+(t==='fuel'?'':'hidden')+'>'+field('Ilość (l)','l',old?.l?String(old.l).replace('.',','):pre?.l||'',decimal+' placeholder="Opcjonalnie"')+'</div><div id="untilBox" '+(untilTypes.includes(t)?'':'hidden')+'>'+field('Ważne do','until',old?.until||pre?.until||'','type="date" min="1900-01-01" max="2200-01-01"')+'</div></div>')+
sec('check','Stan','<div class="wrap states"><button type="button" class="chip" data-s="ok"></button><button type="button" class="chip" data-s="problem">Jest problem</button></div><label class="field" id="probBox" hidden>Co jest nie tak?<textarea class="auto" name="prob" rows="2" maxlength="200" placeholder="np. kontrolka wróciła po 2 dniach">'+esc(pre?.prob??old?.dane?.prob)+'</textarea></label>','stateBox')+
sec('bell','Przypomnienie','<div id="oilBox" hidden><label class="check"><input type="checkbox" name="oilOn" '+(!old||old.next?'checked':'')+'>Przypomnij o kolejnej wymianie</label><div id="oilFields">'+two(field('Za ile miesięcy','oilM',old?.next?(old.next.m||''):car().oil?.m??12,'inputmode="numeric" data-num="int" maxlength="3"'),field('Za ile km','oilKm',old?.next?(old.next.km?loc(old.next.km):''):loc(car().oil?.km??10000),'inputmode="numeric" data-num="int" maxlength="7"'))+'<p class="caption" id="oilInfo"></p></div></div>'+btn('bell',ic('bell',20)+'<span id="bellText">Ustaw przypomnienie</span>','ghost bellbtn'))+
(old&&car().people.length>1?'<p class="caption">Dodane przez: '+esc(isMe(old.by)?'Ciebie':personName(old.by))+'</p>':''),d=>{
if(!d.title)return error('Uzupełnij nazwę wpisu.');
if(d.date>today){
if(old)return error('Ten wpis już się odbył, więc data nie może być w przyszłości. Zaplanuj nowy termin.');
const was=car().rem.find(k=>k.id===pre?.term),fix=pre?.fix||was?.dane?.fix,e={id:pre?.term||store.newId(),t:d.t,title:d.title,date:d.date,time:d.planTime||'10:00',...(was?.place?{place:was.place}:{})};put(e,{opis:d.note||null,koszt:d.cost?Math.round(readDec(d.cost)*100):null,fix:fix||null});
const n=ahead??defaultNotify(e);if(JSON.stringify(n)!==JSON.stringify(defaultNotify(e)))e.notify=n;
change('nowy termin: '+e.title,c=>{c.rem=[...c.rem.filter(k=>k.id!==e.id),e]});page='rem';remAll=false;done('Zaplanowano w Terminach',true);if(n.length)askNotify();return
}
const km=+d.km||0;
const rest=car().entries.filter(e=>e.id!==id);
const below=Math.max(0,...rest.filter(e=>e.km&&e.date<d.date).map(e=>e.km));
const above=Math.min(Infinity,...rest.filter(e=>e.km&&e.date>d.date).map(e=>e.km));
if(km&&km<below)return error('Wcześniejszy wpis ma już '+loc(below)+' km. Sprawdź datę i przebieg.');
if(km&&km>above)return error('Późniejszy wpis ma tylko '+loc(above)+' km. Sprawdź datę i przebieg.');
const until=untilTypes.includes(d.t)&&d.until||null;
if(until&&until<d.date)return error('Data „Ważne do” nie może być wcześniejsza niż data wpisu.');
if(d.t==='fuel'&&d.l&&readDec(d.l)<=0)return error('Liczba litrów powinna być większa od zera.');
let next=null;
if(isOil(d.t,d.title)&&d.oilOn){next={m:+d.oilM||0,km:+d.oilKm||0};if(!next.m&&!next.km)return error('Podaj, za ile miesięcy lub kilometrów wymienić olej.')}
const row={next,by:old?.by||store.me().uid,at:old?.at||Date.now(),id:old?.id||store.newId(),t:d.t,title:d.title,km,date:d.date,cost:Math.round(readDec(d.cost)*100),l:d.t==='fuel'&&d.l?readDec(d.l):null,until,note:d.note,...(old?.dane?{dane:old.dane}:{})};
const can=fixTypes.includes(d.t);if(can&&stan==='problem'&&!d.prob)return error('Napisz krótko, co jest nie tak.');
const task=car().rem.find(k=>k.id===pre?.term),fix=pre?.fix||task?.dane?.fix||old?.dane?.fix;
put(row,{stan:can?stan||(stateOf(old||{})==='dalej'?'dalej':null):null,prob:can&&(stan==='problem'||old?.dane?.prob)?d.prob:null,...(task?{plan:JSON.parse(JSON.stringify(task))}:{}),fix:fix||null});
change((old?'zmiana wpisu: ':'nowy wpis: ')+row.title,c=>{c.entries=[...c.entries.filter(k=>k.id!==row.id),row];if(next)c.oil=next;if(pre?.term)c.rem=c.rem.filter(k=>k.id!==pre.term);linkTerm(c,row,old);
if(!old&&fix){const e=c.entries.find(k=>k.id===fix);if(e)put(e,{stan:stan==='problem'?'dalej':'ok'});c.rem.forEach(k=>{if(k.dane?.fix===fix)put(k,{fix:null})})}
if(aheadSet){const m=c.rem.find(k=>k.src===row.id);if(m){delete m.notify;if(JSON.stringify(ahead)!==JSON.stringify(defaultNotify(m)))m.notify=ahead;c.rem=c.rem.filter(k=>k.src!=='w:'+row.id)}}
else if(bellSet){const m=c.rem.find(k=>k.src==='w:'+row.id);c.rem=c.rem.filter(k=>k!==m);if(bell){const e={id:m?.id||store.newId(),t:row.t,title:row.title,date:bell.date,src:'w:'+row.id,...(bell.time?{time:bell.time}:{})};if(JSON.stringify(bell.notify)!==JSON.stringify(defaultNotify(e)))e.notify=bell.notify;c.rem.push(e)}}});
if(aheadSet?ahead.length:bellSet&&bell)askNotify();
if(!old){page='book';ft='all';q='';histPeriod='all'}done('Zapisano wpis',!old)
},old?'Zapisz zmiany':'Zapisz wpis',old?'delete:entries:'+id:'');
const f=$('dialog form').elements,linked=old&&car().rem.find(k=>k.src==='w:'+old.id);let auto=!old?.until&&!pre?.until,bell=linked?{date:linked.date,time:linked.time||'',notify:notifyOf(linked)}:null,bellSet=false;
let stan=pre?.stan??(old?stateOf(old):t==='warn'||pre?.term||pre?.fix?'ok':''),stanSet=!!old||pre?.stan!==undefined;if(stan==='dalej')stan='';
const drawState=()=>{
if(!stanSet)stan=f.t.value==='warn'||pre?.term||pre?.fix?'ok':'';
$('#stateBox').hidden=!fixTypes.includes(f.t.value)||!old&&f.date.value>today;$('[data-s=ok]').textContent=okWord(f.t.value);$('#probBox').hidden=stan!=='problem';
$$('#stateBox [data-s]').forEach(b=>{b.classList.toggle('sel',b.dataset.s===stan);b.setAttribute('aria-pressed',b.dataset.s===stan)})
};
$$('#stateBox [data-s]').forEach(b=>b.onclick=()=>{stan=stan===b.dataset.s?'':b.dataset.s;stanSet=true;drawState();if(stan==='problem')f.prob.focus()});
const own=old&&car().rem.find(k=>k.src===old.id);let ahead=own?.date?notifyOf(own):null,aheadSet=false;
/** Termin, który już wynika z wpisu: planowana wizyta, „Ważne do” albo następna wymiana oleju. Od niego liczymy przypomnienie. */
const known=()=>{
const t=f.t.value,title=f.title.value.trim()||types[t][0];
if(!old&&f.date.value>today)return {t,title,date:f.date.value,time:f.planTime.value||'10:00'};
if(untilTypes.includes(t)&&f.until.value>=today)return {t,title,date:f.until.value};
if(isOil(t,title)&&f.oilOn.checked){const n=i=>+f[i].value.replace(/\s/g,''),e=oilTerm({date:f.date.value||today,km:0,next:{m:n('oilM'),km:0}});if(e.date>=today)return {t,title:'Następna wymiana oleju',date:e.date}}
return null
};
const plan=()=>{
const p=!old&&f.date.value>today;$('#planBox').hidden=$('#planInfo').hidden=!p;$('#kmBox').hidden=$('#kmInfo').hidden=p;f.cost.required=!p;$('#costLabel').textContent=p?'Planowany koszt (zł)':'Koszt (zł)';drawState();f.km.disabled=p;$('dialog form [type=submit]').textContent=p?'Zaplanuj':old?'Zapisz zmiany':'Zapisz wpis';
const k=known(),n=k&&(ahead??defaultNotify(k));
$('#bellText').textContent=k?(n.length?'Przypomnimy '+notifyText(n):'Bez przypomnienia'):bell?'Przypomnimy '+dt(bell.date,true)+(bell.time?', '+bell.time:''):'Ustaw przypomnienie';$('.bellbtn').classList.toggle('on',!!(k?n.length:bell))
};
$('.bellbtn').onclick=()=>{
const k=known();
if(k)aheadSheet(k,ahead??defaultNotify(k),n=>{ahead=n;aheadSet=true;plan()});else bellSheet(bell,!!bell,b=>{bell=b;bellSet=true;plan()})
};
$('dialog form').addEventListener('input',plan);plan();
f.until.oninput=()=>{auto=!f.until.value};
f.date.addEventListener('input',()=>{if(auto)f.until.value=validUntil(f.date.value,f.t.value);plan()});
const oil=()=>{
const on=isOil(f.t.value,f.title.value)&&!(f.date.value>today);$('#oilBox').hidden=!on;if(!on)return;
$('#oilFields').hidden=!f.oilOn.checked;
const n=i=>+f[i].value.replace(/\s/g,''),e={date:f.date.value||today,km:n('km')||mileage(),next:{m:n('oilM'),km:n('oilKm')}};
$('#oilInfo').textContent=e.next.m||e.next.km?'Następna wymiana: '+termText({t:'wrench',...oilTerm(e)}).toLowerCase()+(e.next.m&&e.next.km?', co nastąpi pierwsze.':'.'):''
};
$('dialog form').addEventListener('input',oil);oil();f.oilOn.sync=()=>{oil();plan()};
f.until.fill=()=>{if(auto)f.until.value=validUntil(f.date.value,f.t.value)};plan()
}
/** Drugie okno nad formularzem wpisu. */
function overSheet(title,html,remove=''){
const d2=$('#dialog2'),close=()=>d2.close();
d2.innerHTML='<div class="sheethead row"><h2 id="dialog2Title">'+title+'</h2><button type="button" class="circle" aria-label="Zamknij" data-x>'+ic('x',22)+'</button></div><div class="sheetbody"><form class="stack">'+html+'<div class="savebar">'+remove+'<button type="submit" class="btn">Ustaw</button></div></form></div>';
d2.querySelector('[data-x]').onclick=close;
d2.onclick=e=>{if(e.target!==d2)return;const q=d2.getBoundingClientRect();if(e.clientY<q.top||e.clientX<q.left||e.clientX>q.right||e.clientY>q.bottom)close()};
d2.showModal();return {d2,close}
}
const phoneNote=()=>droidVersion>1?'':'<p class="caption">'+(droid?'Powiadomienia zadziałają po zainstalowaniu nowej aplikacji (Konto).':'Powiadomienia na telefonie wysyła aplikacja na Androida.')+'</p>';
/** Termin jest znany: pytamy tylko, ile wcześniej przypomnieć, i pokazujemy konkretne dni. */
function aheadSheet(e,now,onSet){
const list=[...(e.time?NOTIFY.timed:NOTIFY.day)].reverse(),label=(m,n)=>m?n+' wcześniej':n,at=m=>{const d=new Date(termAt(e)-m*60000);return {past:d<new Date(),text:dt(dateStr(d))+(e.time?', '+d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}):'')}};
const {d2,close}=overSheet('Ile wcześniej przypomnieć?','<div class="obs"><b>'+esc(e.title)+'</b>'+(e.time?dt(e.date,true)+', '+e.time:untilTypes.includes(e.t)?'Ważne do '+dt(e.date,true):dt(e.date,true))+'</div><div class="aheads">'+list.map(([m,n])=>{const x=at(m);return '<label class="check"><input type="checkbox" value="'+m+'" '+(now.includes(m)&&!x.past?'checked':'')+(x.past?' disabled':'')+'><span class="grow">'+label(m,n)+'</span><small>'+(x.past?'już minęło':x.text)+'</small></label>'}).join('')+'</div>'+(e.time?'':'<p class="caption">Powiadomienie przyjdzie o 9:00.</p>')+phoneNote());
d2.querySelector('form').onsubmit=ev=>{ev.preventDefault();onSet([...d2.querySelectorAll('.aheads input:checked')].map(i=>+i.value).sort((a,b)=>b-a));close()}
}
/** Wpis bez własnego terminu: użytkownik wybiera dzień i wtedy dostaje przypomnienie. */
function bellSheet(now,canRemove,onSet){
const quick=[['Jutro',day(1)],['Za tydzień',day(7)],['Za miesiąc',addMonths(today,1)],['Za pół roku',addMonths(today,6)],['Za rok',addMonths(today,12)]];
const {d2,close}=overSheet('Którego dnia przypomnieć?','<div class="wrap">'+quick.map(([n,v])=>'<button type="button" class="chip" data-d="'+v+'">'+n+'</button>').join('')+'</div>'+two('<label class="field">Dzień<input type="date" name="date" required min="'+today+'" max="2200-01-01" value="'+(now?.date||day(7))+'"></label>','<label class="field">Godzina<input type="time" name="time" value="'+(now?.time||'09:00')+'" required></label>')+phoneNote(),canRemove?'<button type="button" class="ghost danger" aria-label="Usuń przypomnienie" data-r>'+ic('trash',21)+'</button>':'');
const f=d2.querySelector('form').elements,draw=()=>d2.querySelectorAll('[data-d]').forEach(b=>b.classList.toggle('sel',b.dataset.d===f.date.value));
d2.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{f.date.value=b.dataset.d;draw()});f.date.oninput=draw;draw();
if(canRemove)d2.querySelector('[data-r]').onclick=()=>{onSet(null);close()};
d2.querySelector('form').onsubmit=e=>{e.preventDefault();if(new Date(f.date.value+'T'+f.time.value)<new Date())return notify('Wybierz przyszłą godzinę');onSet({date:f.date.value,time:f.time.value,notify:[0]});close()}
}
function remindForm(id){
const r=car().rem.find(x=>x.id===id);
// nazwa, kategoria, według czego, czy to umówiona wizyta
const kinds=[['Wizyta u mechanika','wrench','date',1],['Ubezpieczenie OC','shield','date'],['Ubezpieczenie AC','shield','date'],['Assistance','shield','date'],['Badanie techniczne','calendar','date'],['Wymiana oleju','wrench','both'],['Wymiana rozrządu','wrench','km'],['Przegląd serwisowy','wrench','km'],['Serwis klimatyzacji','wrench','date'],['Wymiana opon','tire','date',1],['Myjnia lub detailing','wash','date',1],['Winieta','parking','date'],['Gwarancja','shield','date'],['Inna wizyta','other','date',1],['Inne','other','date']];
const start=r?(()=>{const a=kinds.findIndex(k=>k[0]===r.title&&!!r.time===!!k[3]),b=kinds.findIndex(k=>k[1]===r.t&&!!k[3]===!!r.time);return a>=0?a:b>=0?b:kinds.length-(r.time?2:1)})():0;
let picked=new Set(r?notifyOf(r):[]),touched=!!r?.notify,dateSet=false;
form(r?'Edytuj termin':'Dodaj termin',sec('edit','Co','<label class="field">Rodzaj<span class="sel"><select name="kind">'+kinds.map((k,i)=>'<option value="'+i+'" '+(start===i?'selected':'')+'>'+k[0]+'</option>').join('')+'</select>'+ic('down',18)+'</span></label>'+nameField('Nazwa',r?.title||kinds[0][0])+'<label class="field">Opis<textarea class="auto" name="opis" rows="2" maxlength="800" placeholder="Opcjonalnie, np. co trzeba zrobić">'+esc(r?.dane?.opis)+'</textarea></label>')+sec('calendar','Kiedy','<div id="basisBox"><label class="field">Przypomnij według<span class="sel"><select name="basis"><option value="date">Daty</option><option value="km" '+(r?.km&&!r.date?'selected':'')+'>Przebiegu</option><option value="both" '+(r?.km&&r.date?'selected':'')+'>Daty lub przebiegu (co pierwsze)</option></select>'+ic('down',18)+'</span></label></div><div id="limit" class="stack"></div>')+sec('bell','Ile wcześniej przypomnieć?','<div class="wrap" id="notifyChips"></div><p class="caption" id="notifyInfo"></p>','notifyBox')+
(r?.date&&!droid?btn('ics:'+r.id,ic('calendar',19)+'Dodaj do kalendarza telefonu','ghost'):''),d=>{
if(!d.title)return error('Uzupełnij nazwę.');
const visit=!!kinds[+d.kind][3],basis=visit?'date':d.basis,row={id:r?.id||store.newId(),t:kinds[+d.kind][1],title:d.title,...(basis!=='km'?{date:d.date}:{}),...(basis!=='date'?{km:+d.km}:{}),...(visit?{time:d.time}:{}),...(visit&&d.place?{place:d.place}:{})};
if(basis!=='date'&&!row.km)return error('Podaj przebieg większy od zera.');
if(r?.dane)row.dane=r.dane;put(row,{opis:d.opis||null,...(r&&(r.date!==row.date||r.time!==row.time)?{odloz:null}:{})});
if(row.date){const n=[...picked].sort((a,b)=>b-a);if(JSON.stringify(n)!==JSON.stringify(defaultNotify(row)))row.notify=n}
change((r?'zmiana terminu: ':'nowy termin: ')+row.title,c=>{
const from=r?.src&&c.entries.find(e=>e.id===r.src);if(from?.next||r&&manual(r))row.src=r.src;else if(from&&row.date){from.until=row.date;row.src=r.src}else if(from)from.until=null;
c.rem=[...c.rem.filter(x=>x.id!==row.id),row]});done('Zapisano termin');
if(row.date&&picked.size)askNotify()
},'Zapisz termin',r?'delete:rem:'+id:'');
const f=$('dialog form').elements;
function limit(){
const k=kinds[+f.kind.value],visit=!!k[3],b=visit?'date':f.basis.value,old=n=>f[n]?.value;
const date=(dateSet&&old('date'))||r?.date||(b==='both'?addMonths(today,12):day(visit?1:30));
const a=field(visit?'Data':termWord(k[1]).trim(),'date',date,'type="date" min="1900-01-01" max="2200-01-01" required'),km=field('Do przebiegu (km)','km',loc(r?.km||mileage()+10000),num);
$('#basisBox').hidden=visit;
$('#limit').innerHTML=visit?two(a,field('Godzina','time',old('time')||r?.time||'10:00','type="time" required'))+field('Miejsce','place',old('place')||r?.place||'','maxlength="80" placeholder="Opcjonalnie, np. warsztat i adres"'):b==='date'?a:b==='km'?km:two(a,km);
if(f.date)f.date.oninput=()=>{dateSet=true};$('#notifyBox').hidden=b==='km';if(b==='km')return;
const list=visit?NOTIFY.timed:NOTIFY.day;if(!touched)picked=new Set(r&&!!r.time===visit?notifyOf(r):defaultNotify({time:visit}));else picked=new Set([...picked].filter(m=>list.some(x=>x[0]===m)));
$('#notifyChips').innerHTML=list.map(([m,n])=>'<button type="button" class="chip '+(picked.has(m)?'sel':'')+'" aria-pressed="'+picked.has(m)+'" data-m="'+m+'">'+n+'</button>').join('');
$$('#notifyChips button').forEach(x=>x.onclick=()=>{const m=+x.dataset.m;touched=true;picked.has(m)?picked.delete(m):picked.add(m);x.classList.toggle('sel',picked.has(m));x.setAttribute('aria-pressed',picked.has(m));info()});info()
}
function info(){$('#notifyInfo').textContent=!picked.size?'Bez powiadomienia.':droid?(droidVersion>1?'Powiadomienie pojawi się na tym telefonie'+(f.time?'.':' o 9:00.'):'Powiadomienia wymagają nowej instalki: Konto → Sprawdź aktualizacje.'):'Powiadomienia wysyła aplikacja na Androida (APK). Na iPhonie i w przeglądarce zapisz termin, otwórz go i wybierz „Dodaj do kalendarza telefonu”.'}
f.basis.onchange=limit;f.kind.onchange=()=>{const k=kinds[+f.kind.value];f.title.value=k[0];f.basis.value=k[2];limit()};limit()
}
/** Termin: co z nim zrobić. Otwiera się z listy i po dotknięciu powiadomienia. */
function taskSheet(id){
const r=car().rem.find(x=>x.id===id);if(!r)return notify('Tego terminu już nie ma');
const n=notifyOf(r),z=snoozed(r),o=r.dane||{},own=manual(r);
show(esc(r.title),'<div class="stack"><div class="obs"><b>'+(own?'Przypomnienie: ':r.time?'Zaplanowane: ':'')+esc(termText(r))+'</b>'+remLeft(r)+(r.place?'<br>'+esc(r.place):'')+(o.koszt?'<br>Planowany koszt: '+money(o.koszt):'')+(own&&!z?'':'<br>')+(z?'Przypomnienie odłożone: '+stamp(z):own?'':!r.date?'Przypomni stan licznika':n.length?'Przypomnimy '+notifyText(n):'Bez przypomnienia')+'</div>'+(o.opis?'<p class="note pre">'+esc(o.opis)+'</p>':'')+
btn('termdone:'+r.id,ic('check',20)+(own?'Gotowe':r.t==='shield'?'Odnowione':'Wykonane'))+'<div class="two">'+btn('snooze:'+r.id,ic('clock',19)+'Odłóż','ghost')+btn('cancel:'+r.id,ic('x',19)+'Anuluj','ghost')+'</div>'+btn('termedit:'+r.id,ic('edit',18)+'Edytuj','mutebtn')+'</div>',car().name,car())
}
function snoozeSheet(id){
const r=car().rem.find(x=>x.id===id);if(!r)return;const at=(d,h=9)=>{const x=new Date(day(d)+'T00:00:00');x.setHours(h);return x.getTime()},hour=Date.now()+36e5;
show('Odłóż przypomnienie','<div class="stack"><p class="caption">'+(r.date?'Termin się nie zmienia: '+esc(termText(r))+'.':'Termin się nie zmienia.')+'</p><div class="panel">'+[['Za godzinę',hour],['Jutro rano',at(1)],['Za 3 dni',at(3)],['Za tydzień',at(7)]].map(([t,v])=>row('snoozeto:'+id+':'+v,'clock',t,stamp(v))).join('')+row('snoozeday:'+id,'calendar','Inny dzień','Wybierz dzień i godzinę')+'</div>'+phoneNote()+btn('remind:'+id,'Wróć','ghost')+'</div>',r.title)
}
const snoozeTo=(id,t)=>{const r=car().rem.find(x=>x.id===id);if(!r)return;change('odłożone przypomnienie: '+r.title,c=>{const k=c.rem.find(x=>x.id===id);put(k,{odloz:t})});done('Przypomnimy: '+stamp(t));askNotify()};
function cancelSheet(id){
const r=car().rem.find(x=>x.id===id);if(!r)return;if(manual(r))return dropTerm(id,'Anulowano przypomnienie');
show('Co anulować?','<div class="stack"><div class="panel">'+(r.date&&(notifyOf(r).length||snoozed(r))?row('mute:'+id,'bell','Tylko przypomnienie','Termin zostanie na liście'):'')+row('dropterm:'+id,'trash',r.time?'Cały plan':'Cały termin','Zniknie z listy','#ff8b89')+'</div>'+btn('remind:'+id,'Wróć','ghost')+'</div>',r.title)
}
const dropTerm=(id,said)=>{const r=car().rem.find(x=>x.id===id);if(r)change('anulowany termin: '+r.title,c=>{c.rem=c.rem.filter(x=>x.id!==id)});done(said)};
/** Naprawa ze stanem: naprawione, problem, cofnięcie. */
function stateSheet(id){
const e=car().entries.find(x=>x.id===id);if(!e)return;if(!stateOf(e))return entryForm(id);
const x=stateOf(e),o=e.dane,f=fixTerm(e);
show(esc(e.title),'<div class="stack"><div class="obs level" style="--c:'+(x==='ok'?'#69f1cf':x==='problem'?'#ffc177':'#a4b0bf')+'"><b>'+(x==='ok'?okWord(e.t):x==='problem'?'Problem':'Ciąg dalszy w nowym wpisie')+'</b>'+(x==='ok'&&o.prob?'Wcześniej: ':'')+esc(o.prob||'')+(f?'<br>Nowy termin: '+esc(termText(f)):'')+'</div><div class="panel docs">'+[['Data',dt(e.date,true)],['Koszt',money(e.cost)],['Przebieg',e.km?loc(e.km)+' km':'']].filter(v=>v[1]).map(v=>'<div class="docrow"><span>'+v[0]+'</span><b>'+v[1]+'</b></div>').join('')+'</div>'+(e.note?'<p class="note pre">'+esc(e.note)+'</p>':'')+
(x==='problem'?'<div class="two">'+btn(f?'remind:'+f.id:'refix:'+id,f?'Zobacz termin':'Nowy termin','ghost')+btn('fixed:'+id,ic('check',18)+okWord(e.t))+'</div>':'')+
(x==='ok'?btn('wrong:'+id,ic('warn',19)+'Jest problem','ghost'):'')+(o.plan?btn('undo:'+id,ic('undo',19)+'Cofnij wykonanie','ghost'):'')+btn('editentry:'+id,ic('edit',18)+'Edytuj wpis','mutebtn')+'</div>',car().name,car())
}
/** Cofnięcie: wpis znika, a plan wraca z tą samą datą i opisem. Nierozwiązany wcześniej problem znów jest problemem. */
function undoDone(id){
const e=car().entries.find(x=>x.id===id),p=e?.dane?.plan;if(!p)return;
change('cofnięte wykonanie: '+e.title,c=>{
c.entries=c.entries.filter(k=>k.id!==id);c.rem=c.rem.filter(k=>k.id!==p.id&&k.src!==id&&k.src!=='w:'+id);
const t={...p};c.rem.forEach(k=>{if(k.dane?.fix===id)put(k,{fix:null})});if(t.src&&!c.entries.some(k=>t.src===k.id||t.src==='w:'+k.id))delete t.src;put(t,{opis:e.note||null,koszt:e.cost||null,odloz:null});c.rem.push(t);
const from=e.dane.fix&&c.entries.find(k=>k.id===e.dane.fix);if(from){put(from,{stan:'problem'});put(t,{fix:from.id})}
});page='rem';remAll=false;done('Plan wrócił do Terminów',true)
}
/** Plik kalendarza z przypomnieniami: działa na iPhonie i w każdym kalendarzu. */
function calendarFile(e,c){
const p=n=>String(n).padStart(2,'0'),t=d=>d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'T'+p(d.getHours())+p(d.getMinutes())+'00',safe=x=>String(x||'').replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,'\\n');
const from=new Date(termAt(e)),to=new Date(termAt(e)+36e5);
return new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AutoDziennik//PL','BEGIN:VEVENT','UID:'+e.id+'@autodziennik','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+t(from),'DTEND:'+t(to),'SUMMARY:'+safe(e.title+' – '+c.name),...(e.place?['LOCATION:'+safe(e.place)]:[]),...(c.plate?['DESCRIPTION:'+safe('Nr rejestracyjny: '+c.plate)]:[]),...notifyOf(e).flatMap(m=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+safe(e.title),'TRIGGER:-PT'+m+'M','END:VALARM']),'END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n'],{type:'text/calendar'})
}
function mileageForm(){
form('Stan licznika',field('Aktualny przebieg (km)','km',loc(mileage()),num)+'<p class="caption">Licznik rośnie sam, gdy we wpisie podasz wyższy przebieg. Tutaj możesz go zmienić w każdej chwili, bez dodawania wpisu.</p>',d=>{
const min=Math.max(0,...car().entries.map(e=>e.km));if(+d.km<min)return error('W historii jest już wpis z przebiegiem '+loc(min)+' km.');change('przebieg: '+loc(+d.km)+' km',c=>{c.km=+d.km});done('Zaktualizowano przebieg')
})
}
/** Karta auta: dane potrzebne w sklepie, u mechanika i na drodze. Stuknięcie kopiuje. */
const FILTERS=[['olej','Filtr oleju'],['paliwa','Filtr paliwa'],['powietrza','Filtr powietrza'],['kabina','Filtr kabinowy']],SEASONS=['letnie','zimowe','uniwersalne'];
const cardParts=c=>{const k=c.karta,join=(...l)=>l.filter(Boolean).join(' · ');return [
['wrench','Olej i lakier',[['olej','Olej silnikowy',[k.olejn,k.olej].filter(Boolean).join('\n')],['lakier','Kod lakieru',k.lakier]]],
['list','Filtry',FILTERS.flatMap(([n,t])=>[[n+'O',t+' · oryginał',k[n+'O']],[n+'Z',t+' · zamiennik',k[n+'Z']]])],
['tire','Opony',(k.kola||[]).map((w,i)=>['kola'+i,w.rodzaj?'Opony '+w.rodzaj:'Opony',[w.rozmiar,w.model,join(w.przod&&'przód '+w.przod,w.tyl&&'tył '+w.tyl)+(w.przod||w.tyl?' bar':'')].filter(Boolean).join('\n')])],
['shield','Dokumenty i pomoc',[['polisa','Numer polisy',k.polisa],['tel','Assistance',k.tel],['vin','VIN',c.vin]]],
['edit','Inne',[['uwagi','Notatka',k.uwagi]]]].map(([a,b,l])=>[a,b,l.filter(r=>r[2])]).filter(p=>p[2].length)};
function cardSheet(){
const c=car();if(!Object.keys(c.karta).length)return cardForm();
show('Karta auta','<div class="stack">'+cardParts(c).map(([icon,title,l])=>sec(icon,title,'<div class="panel card">'+l.map(([n,t,v])=>'<div class="cardrow">'+btn('cardcopy:'+n,'<span class="grow"><small>'+t+'</small><b>'+esc(v)+'</b></span>'+ic('copy',17),'item',t+': '+v+', kopiuj')+(n==='tel'&&!droid?'<a class="circle" href="tel:'+esc(v.replace(/[^+\d]/g,''))+'" aria-label="Zadzwoń">'+ic('phone',19)+'</a>':'')+'</div>').join('')+'</div>')).join('')+'<p class="caption">Stuknij wiersz, żeby skopiować.</p>'+btn('cardedit',ic('edit',18)+'Edytuj','ghost')+'</div>',c.name,c)
}
function cardForm(){
const c=car(),k=c.karta,f=(t,n,v,max,hint,more='')=>field(t,n,v,'maxlength="'+max+'" autocomplete="off" placeholder="'+hint+'" '+more),
long=(t,n,v,hint)=>'<label class="field">'+t+'<textarea class="auto line" name="'+n+'" rows="1" maxlength="60" autocomplete="off" placeholder="'+hint+'">'+esc(v)+'</textarea></label>';
let count=0;
const tyres=(w={})=>{const i=count++;return '<div class="tyres" data-i="'+i+'"><div class="wrap">'+SEASONS.map(s=>'<button type="button" class="chip'+(w.rodzaj===s?' sel':'')+'" aria-pressed="'+(w.rodzaj===s)+'" data-season="'+s+'">'+s[0].toUpperCase()+s.slice(1)+'</button>').join('')+'</div>'+f('Rozmiar','opony'+i,w.rozmiar,60,'np. 205/55 R16')+long('Firma i model','model'+i,w.model,'Opcjonalnie, np. Michelin Alpin 6')+two(f('Przód (bar)','przod'+i,w.przod,12,'np. 2,3','inputmode="decimal"'),f('Tył (bar)','tyl'+i,w.tyl,12,'np. 2,1','inputmode="decimal"'))+'<button type="button" class="mutebtn" data-drop>'+ic('trash',17)+'Usuń ten komplet</button></div>'};
const sets=k.kola?.length?k.kola:[{}];
form('Karta auta','<p class="caption">Wpisz tylko to, co chcesz mieć pod ręką. Zobaczą to osoby, które mają dostęp do tego auta.</p>'+
sec('wrench','Olej i lakier',long('Firma i nazwa oleju','olejn',k.olejn,'np. Motul 8100 X-clean')+f('Lepkość i ilość','olej',k.olej,60,'np. 5W-30, 4,3 l')+f('Kod lakieru','lakier',k.lakier,40,'np. LY9B'))+
sec('list','Filtry',FILTERS.map(([n,t])=>'<div class="filterset"><b>'+t+'</b>'+two(long('Oryginał',n+'O',k[n+'O'],'Numer'),long('Zamiennik',n+'Z',k[n+'Z'],'Firma i numer'))+'</div>').join(''))+
sec('tire','Opony','<div id="tyreSets">'+sets.map(tyres).join('')+'</div><button type="button" class="ghost" id="moreTyres">'+ic('plus',19)+'Dodaj komplet opon</button>')+
sec('shield','Polisa i pomoc',f('Numer polisy','polisa',k.polisa,60,'Opcjonalnie')+f('Telefon assistance','tel',k.tel,24,'np. 22 123 45 67','type="tel" pattern="[+0-9 \\(\\)\\-]{3,}" title="Wpisz numer telefonu"'))+
sec('edit','Inne','<label class="field">Notatka<textarea class="auto" name="uwagi" rows="2" maxlength="500" placeholder="np. żarówki H7, akumulator 70 Ah, pióra 60 i 45 cm">'+esc(k.uwagi)+'</textarea></label>'),d=>{
const kola=$$('.tyres').map(b=>{const i=b.dataset.i;return {rodzaj:b.querySelector('.sel')?.dataset.season||'',rozmiar:d['opony'+i],model:d['model'+i],przod:d['przod'+i],tyl:d['tyl'+i]}});
store.saveCard(c.id,{...d,kola}).catch(e=>notify(e.code==='permission-denied'?'Karta nie została zapisana. Wklej w Firebase najnowsze reguły.':problem(e)));done('Zapisano kartę auta')
});
const box=$('#tyreSets'),more=()=>{const n=box.children.length;$('#moreTyres').hidden=n>=4;$$('.tyres [data-drop]').forEach(b=>b.hidden=n<2)};
box.onclick=e=>{const s=e.target.closest('[data-season]'),x=e.target.closest('[data-drop]');
if(s){const on=!s.classList.contains('sel');s.parentElement.querySelectorAll('.chip').forEach(b=>{b.classList.toggle('sel',b===s&&on);b.setAttribute('aria-pressed',b===s&&on)})}
if(x){x.closest('.tyres').remove();more()}};
$('#moreTyres').onclick=()=>{const used=[...box.querySelectorAll('.sel')].map(b=>b.dataset.season);box.insertAdjacentHTML('beforeend',tyres({rodzaj:SEASONS.find(s=>!used.includes(s))}));more();box.lastElementChild.scrollIntoView({block:'nearest'});box.lastElementChild.querySelector('input').focus({preventScroll:true})};more()
}
function editCar(id,onlyPhoto=false){
const c=byId(id),first=typeof c?.pic==='string'&&c.pic?crop(c.pic,c.y):null;draftPic=first?first.src:c?.pic??0;draftCrop=first?{x:first.x,y:first.y,z:first.z}:{...CROP};
form(onlyPhoto?'Zdjęcie auta':c?'Edytuj auto':'Dodaj auto',(onlyPhoto?'':field('Marka i model','name',c?.name,'required maxlength="34" placeholder="np. Toyota Corolla"')+
two(field('Rocznik','year',c?.year||year,'type="number" inputmode="numeric" min="1886" max="'+(year+1)+'" required'),field('Silnik','engine',c?.engine,'maxlength="26" placeholder="np. 1.5 Hybrid"'))+
two(field('Przebieg (km)','km',c?loc(Math.max(c.km,...c.entries.map(e=>e.km))):'0',num),field('Nr rejestracyjny','plate',c?.plate,'class="upper" maxlength="10" pattern="[A-Za-z0-9 ]*" title="Tylko litery, cyfry i odstęp" autocapitalize="characters" placeholder="np. QA 12345"'))+field('Numer VIN','vin',c?.vin,'class="upper" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Opcjonalnie, 17 znaków z dowodu (pole E)"'))+
'<div class="sample"></div><div class="thumbs">'+names.map((n,j)=>btn('sample:'+j,photo({pic:j}),'thumb',n)).join('')+'</div><div id="crop" hidden><p class="caption">Przesuń zdjęcie palcem i ustaw wielkość tak, żeby auto sięgało od jednej kreski do drugiej. Wtedy wszystkie auta będą podobnej wielkości.</p><div class="zoomrow">'+btn('zoom:-1',ic('minus',20),'circle','Oddal')+'<input type="range" min="0.4" max="3" step="0.01" value="'+draftCrop.z+'" aria-label="Wielkość auta">'+btn('zoom:1',ic('plus',20),'circle','Przybliż')+'</div><div class="wrap">'+btn('fit:whole','Całe zdjęcie','chip')+btn('fit:fill','Wypełnij','chip')+btn('fit:center','Wyśrodkuj','chip')+'</div></div>'+
btn('upload',ic('photo')+'Wybierz zdjęcie z telefonu','ghost')+'<input id="upload" type="file" accept="image/jpeg,image/png,image/webp" hidden><p class="caption">Zdjęcie zostanie pomniejszone. Zobaczą je tylko osoby, które mają dostęp do tego auta.</p>',d=>{
if(!onlyPhoto&&!d.name)return error('Podaj markę i model auta.');
if(c&&!byId(c.id))return error('To auto nie jest już dostępne.');
if(c&&!onlyPhoto&&+d.km<Math.max(0,...c.entries.map(e=>e.km)))return error('Przebieg nie może być niższy niż w historii auta.');
const vin=onlyPhoto?c.vin:d.vin.toUpperCase().replace(/[^A-Z0-9]/g,'');
if(vin&&vin!==c?.vin&&!(/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)||+d.year<1981&&/^[A-Z0-9]{5,17}$/.test(vin)))return error(/[IOQ]/.test(vin)&&vin.length===17?'VIN nie zawiera liter I, O ani Q. To zwykle cyfry 1 i 0.':'VIN powinien mieć 17 znaków, a wpisano '+vin.length+'.');
const own=typeof draftPic==='string',full=own&&draftPic?withCrop(draftPic,draftCrop):draftPic,entry={pic:own?'own':draftPic,y:50},same=first&&own&&first.src===draftPic&&['x','y','z'].every(k=>first[k]===draftCrop[k]);
if(!onlyPhoto)Object.assign(entry,{name:d.name,year:+d.year,engine:d.engine,km:+d.km,plate:d.plate.toUpperCase().replace(/\s+/g,' ')});
const nid=store.saveCar(c?.id,entry,own&&draftPic&&!same?full:undefined);
if(vin!==(c?.vin||''))store.saveVin(nid,vin).catch(e=>notify(e.code==='permission-denied'?'VIN nie został zapisany. Wklej w Firebase najnowsze reguły.':problem(e)));
if(!c){wanted=nid;wantedNew=true;localSet('auto',nid);page='home'}
done(onlyPhoto?'Zapisano zdjęcie':c?'Zapisano zmiany':'Dodano auto',!c)
},onlyPhoto?'Zapisz zdjęcie':c?'Zapisz zmiany':'Dodaj auto',c&&!onlyPhoto?'delcar:'+c.id:'',onlyPhoto?c.name:'');
const input=$('#upload');
input.onchange=async()=>{
const f=input.files[0];if(!f)return;
if(!['image/jpeg','image/webp','image/png'].includes(f.type)||f.size>40*1024*1024)return error('Wybierz zdjęcie JPG, PNG lub WebP do 40 MB.');
const b=$('dialog form [type=submit]');b.disabled=true;
try{const pic=await shrink(f);if(input!==$('#upload'))return;draftPic=pic;draftCrop={...CROP};$('#crop input').value=1;sample()}catch{if(input===$('#upload'))error('Nie udało się odczytać pliku. Spróbuj innego zdjęcia.')}finally{b.disabled=false}
};
$('#crop input').oninput=e=>{draftCrop.z=+e.target.value;sample()};dragPhoto($('.sample'));sample();
}
/** Kadrowanie palcem lub myszą, dwoma palcami przybliżanie. */
function dragPhoto(box){
const at=new Map();let gap=0;
const spread=()=>{const [a,b]=[...at.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
box.onpointerdown=e=>{if(typeof draftPic!=='string')return;box.setPointerCapture(e.pointerId);at.set(e.pointerId,{x:e.clientX,y:e.clientY});if(at.size===2)gap=spread()};
box.onpointermove=e=>{
const o=at.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;at.set(e.pointerId,{x:e.clientX,y:e.clientY});
if(at.size===2){const g=spread();draftCrop.z=Math.min(3,Math.max(.4,draftCrop.z*g/(gap||g)));gap=g;$('#crop input').value=draftCrop.z}
else{const W=box.clientWidth,H=box.clientHeight,ra=ratioOf(draftPic),w=Math.max(W,H*ra)*draftCrop.z,ox=w-W,oy=w/ra-H,fit=v=>Math.min(100,Math.max(0,v));if(Math.abs(ox)>1)draftCrop.x=fit(draftCrop.x-dx/ox*100);if(Math.abs(oy)>1)draftCrop.y=fit(draftCrop.y-dy/oy*100)}
sample()};
box.onpointerup=box.onpointercancel=e=>at.delete(e.pointerId)
}
/** Pomniejsza zdjęcie do bezpiecznego rozmiaru; przy okazji znikają z niego dane o miejscu wykonania. */
async function shrink(file){
const url=URL.createObjectURL(file);
try{
const im=new Image();im.src=url;await im.decode();
for(const [side,quality] of [[1600,.82],[1400,.76],[1200,.7],[1000,.62],[800,.55]]){
const k=Math.min(1,side/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));
const g=cv.getContext('2d');g.fillStyle='#151d26';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);
const out=cv.toDataURL('image/jpeg',quality);if(out.length<900000)return out
}
throw Error('size')
}finally{URL.revokeObjectURL(url)}
}
function sample(){
const own=typeof draftPic==='string';$('.sample').innerHTML=photo({pic:own&&draftPic?withCrop(draftPic,draftCrop):draftPic,y:50})+(own?'<i class="guide"></i>':'');$('.sample').classList.toggle('drag',own);$$('.thumb').forEach((el,i)=>el.classList.toggle('on',i===draftPic));$('#crop').hidden=typeof draftPic!=='string';$('#error').textContent=''
}
/** Rozpoznawanie ze zdjęcia: osobny plik, wczytywany dopiero przy pierwszym użyciu. */
const scanModule=()=>import('./scan.js');
const clearAi=()=>['kolejnosc','kolejnosc-nowa','ai','ai-ustawienia','ai-dzien','ai-przerwy','ai-bledy','ai-wyniki'].forEach(k=>localSet(k,null)); // po wylogowaniu klucz i odpowiedzi znikają z telefonu
const scanTools=c=>({show,btn,row,ic,esc,notify,dlg,$,droid,droidVersion,toDroid,km:c?kmOf(c):0,types,dt,loc,money,people:()=>[...new Map(allCars.flatMap(c=>c.people).filter(p=>!p.me).map(p=>[p.uid,p])).values()],save:pre=>{if(!byId(c.id))return error('To auto nie jest już dostępne.');select(c.id);entryForm(null,pre)}});
function scan(id,doc){const c=byId(id)||car();scanModule().then(m=>m.openScan(scanTools(c),c,!!doc)).catch(()=>notify('Nie udało się otworzyć. Spróbuj ponownie.'))}
let pdfLibs;
const loadingScripts={},script=src=>loadingScripts[src]??=new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.append(e)});
function loadPdf(){
return pdfLibs??=script('lib/jspdf.umd.min.js').then(()=>Promise.all([script('lib/autotable.min.js'),script('lib/fonts.js'),script('lib/report.js')])).catch(e=>{pdfLibs=null;throw e})
}
const pick=(label,name,opts,current)=>'<label class="field">'+label+'<span class="sel"><select name="'+name+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+(String(v)===String(current)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'+ic('down',18)+'</span></label>';
const plural=(n,a,b,c)=>loc(n)+' '+(n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c);
function reportForm(){
loadPdf().catch(()=>{});
const ys=[...new Set([String(year),...cars.flatMap(c=>c.entries.map(e=>e.date.slice(0,4)))])].sort().reverse();
const parts=[['car','Dane auta i zdjęcie'],['sum','Podsumowanie kosztów'],['hist','Historia wpisów'],['notes','Notatki'],['rem','Terminy']];
form('Raport PDF',pick('Samochód','which',[...cars.map(c=>[c.id,c.name+(c.plate?' ('+c.plate+')':'')]),['all','Wszystkie samochody']],car().id)+
pick('Okres','range',[['all','Cały okres'],...ys.map(y=>[y,'Rok '+y]),['30','Ostatnie 30 dni'],['365','Ostatnie 12 miesięcy'],['own','Własny zakres dat']],page==='cost'?period:histPeriod)+
'<div id="own" hidden>'+two(field('Od','from',year+'-01-01','type="date" min="1900-01-01" max="'+today+'"'),field('Do','to',today,'type="date" min="1900-01-01" max="'+today+'"'))+'</div>'+
'<div><div class="legend">Zawartość</div><div class="checks">'+parts.map(([k,n])=>'<label class="check"><input type="checkbox" name="s_'+k+'" checked>'+n+'</label>').join('')+'</div></div>'+
'<div><div class="legend">Kategorie</div><div class="wrap">'+Object.keys(types).map(t=>btn('rcat:'+t,types[t][0],'chip sel')).join('')+'</div></div><div class="count" id="count" aria-live="polite"></div>',async(d,b)=>{
const o=options();if(d.range==='own'&&(!d.from||!d.to||d.from>d.to))return error('Data „Od” musi być wcześniejsza niż data „Do”.');
if(!o.cats.length)return error('Zaznacz co najmniej jedną kategorię.');
const sections=Object.fromEntries(parts.map(([k])=>[k,'s_'+k in d]));
if(!sections.sum&&!sections.hist&&!sections.rem)return error('Zaznacz podsumowanie, historię lub terminy.');
b.textContent='Tworzę raport…';
try{
await loadPdf();
const blob=await makeReport({cars:o.data.map(x=>({...x,car:{...x.car,rem:[...x.car.rem].sort((a,b)=>a.date&&b.date?a.date.localeCompare(b.date):a.date?-1:b.date?1:a.km-b.km)}})),types,crop,drawCrop,period:o.label,sections,loc,money,dt,today,mileageOf:kmOf,remText:(r,c)=>[termText(r),remLeft(r,kmOf(c))]});
const name=('AutoDziennik '+(d.which==='all'?'wszystkie auta':byId(d.which).name)+' '+o.file).replaceAll('ł','l').replaceAll('Ł','L').normalize('NFD').replace(/[^A-Za-z0-9 _-]/g,'').replace(/\s+/g,'-')+'.pdf';
if(b.isConnected)deliver(blob,name,'Raport PDF jest gotowy')
}catch{if(b.isConnected)error('Raport nie powstał. Spróbuj ponownie.')}
},'Pobierz PDF','','Wybierz, co ma się znaleźć w raporcie');
const f=$('dialog form');
function options(){
const v=f.elements,g=v.range.value,cats=$$('dialog .chip.sel').map(b=>b.dataset.a.split(':')[1]);
const [a,b]=g==='all'?['','9999']:g==='30'?[day(-30),today]:g==='365'?[day(-365),today]:g==='own'?[v.from.value,v.to.value]:[g+'-01-01',g+'-12-31'];
const data=(v.which.value==='all'?cars:[byId(v.which.value)||car()]).map(c=>({car:c,entries:sorted(c.entries.filter(e=>e.date>=a&&e.date<=b&&cats.includes(e.t)))}));
return {cats,data,label:g==='all'?'cały okres':/^\d{4}$/.test(g)?'rok '+g:a&&b?dt(a)+' – '+dt(b):'',file:g==='all'?'caly okres':/^\d{4}$/.test(g)?g:a+'_'+b}
}
f.oninput=()=>{
const v=f.elements;$('#own').hidden=v.range.value!=='own';v.s_notes.disabled=!v.s_hist.checked;$('#error').textContent='';
const all=options().data.flatMap(x=>x.entries);$('#count').textContent=plural(all.length,'wpis','wpisy','wpisów')+' · '+money(sum(all))
};f.oninput()
}
/** Zapis pliku: na komputerze od razu, na telefonie z wyborem „Zapisz” lub „Udostępnij”. */
function deliver(blob,name,title){
if(droid){
show(title,'<div class="stack"><p class="note">'+esc(name)+'</p>'+btn('savefile',ic('down',20)+'Zapisz w telefonie')+btn('sharefile',ic('users',20)+'Otwórz lub wyślij','ghost')+'</div>');
const send=async type=>{const ok=await toDroid({type,name,mime:blob.type,data:await base64(blob)});if(type==='save')notify(ok?'Zapisano w folderze Pobrane':'Nie udało się zapisać pliku');if(ok)dlg.close()};
$('[data-a=savefile]').onclick=()=>send('save');$('[data-a=sharefile]').onclick=()=>send('share');return
}
const file=new File([blob],name,{type:blob.type}),save=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
let share=false;try{share=matchMedia('(pointer:coarse)').matches&&!!navigator.canShare?.({files:[file]})}catch{}
if(!share){save();dlg.close();notify(title);return}
show(title,'<div class="stack"><p class="note">'+esc(name)+'</p>'+btn('savefile',ic('down',20)+'Zapisz w telefonie')+btn('sharefile',ic('users',20)+'Udostępnij lub wyślij','ghost')+'</div>');
$('[data-a=savefile]').onclick=()=>{save();dlg.close()};
$('[data-a=sharefile]').onclick=()=>navigator.share({files:[file],title:name}).then(()=>dlg.close()).catch(()=>{})
}
async function askNotify(){if(droidVersion>1&&await toDroid({type:'perm'})!==true)toDroid({type:'ask'})}
async function notifySheet(){
const on=await toDroid({type:'perm'})===true;
show('Powiadomienia','<div class="stack"><div class="obs"><b>'+(on?'Powiadomienia są włączone':'Powiadomienia są wyłączone')+'</b>'+(on?'Przypomnimy o wizytach i terminach zgodnie z ustawieniami przy każdym z nich.':'Zezwól, żeby dostawać przypomnienia o wizytach i terminach.')+'</div>'+(on?btn('notifytest','Wyślij próbne powiadomienie'):btn('notifyask','Włącz powiadomienia'))+'<p class="caption">Domyślnie: przy wizycie z godziną dzień i godzinę wcześniej, przy pozostałych terminach 7 dni i dzień wcześniej o 9:00. Na Samsungu wyłącz usypianie tej aplikacji (Ustawienia → Bateria), jeśli powiadomienia się spóźniają.</p>'+btn('account','Gotowe','ghost')+'</div>')
}
const thumbs=new Map();
/** Małe zdjęcie auta do widgetu. */
async function thumb(c){
const own=typeof c.pic==='string',k=own?crop(c.pic,c.y):null,key=(own?c.pic:'g'+c.pic)+'|'+c.y;if(thumbs.has(key))return thumbs.get(key);
try{
const im=new Image();im.src=own?k.src:'garaz.png';await im.decode();
const cv=document.createElement('canvas');cv.width=720;cv.height=340;const ratio=cv.width/cv.height,w=im.naturalWidth,h=im.naturalHeight;let sx,sy,sw,sh;
if(own)drawCrop(cv.getContext('2d'),cv.width,cv.height,im,k);else{sh=h/3-4;sw=sh*ratio;sx=Math.min(w-sw,w*.59-sw/2);sy=c.pic*h/3+2;cv.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,cv.width,cv.height)}
const out=cv.toDataURL('image/jpeg',.8).split(',')[1];if(thumbs.size>12)thumbs.clear();thumbs.set(key,out);return out
}catch{return ''}
}
let syncTimer,lastSync='';
/** Przekazuje do aplikacji na Androida to, co pokazują widgety, i listę powiadomień. */
function nativeSync(){
if(droidVersion<2||signed===null||signed&&!ready)return;
clearTimeout(syncTimer);syncTimer=setTimeout(async()=>{
const now=Date.now(),yr=String(year),out=[];
for(const c of signed?cars:[]){
const km=kmOf(c),ys=c.entries.filter(e=>e.date.startsWith(yr)),total=sum(ys),terms=[...c.rem].sort((a,b)=>a.date&&b.date?(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')):a.date?-1:b.date?1:a.km-b.km);
out.push({id:c.id,name:c.name,plate:c.plate,km:loc(km)+' km',year:yr,cost:money(total),img:await thumb(c),
terms:terms.slice(0,40).map(e=>({id:e.id,t:e.t,title:e.title,sub:termText(e)+(e.place?' · '+e.place:''),date:e.date||'',near:nearKm(e,km)?'km':'date',kmLeft:e.km?e.km-km:0,kmText:e.km?remLeft({km:e.km},km):''})),
entries:sorted(c.entries).slice(0,40).map(e=>({id:e.id,t:e.t,title:e.title,sub:dt(e.date)+(e.km?' · '+loc(e.km)+' km':'')+(stateOf(e)==='problem'?' · Problem':'')+(isMe(e.by)?'':' · '+personName(e.by,c)),val:money(e.cost)})),
costs:Object.keys(types).map(t=>[t,sum(ys.filter(e=>e.t===t))]).filter(v=>v[1]).sort((a,b)=>b[1]-a[1]).map(([t,v])=>({t,title:types[t][0],val:money(v),part:Math.round(v*1000/total)})),
alerts:c.rem.flatMap(e=>{const z=snoozed(e),text=c.name+'\n'+(c.plate?c.plate+' · ':'')+termText(e)+(e.place?' · '+e.place:'');return [...(z?[{at:z,term:e.id,title:'Przypomnienie: '+e.title,text}]:[]),...notifyOf(e).map(m=>({at:termAt(e)-m*60000,term:e.id,title:(m===0?'Dzisiaj':m<1440?(m<60?'Za '+m+' minut':m===60?'Za godzinę':'Za '+m/60+' godziny'):m===1440?'Jutro':'Za '+m/1440+' dni')+': '+e.title,text})).filter(a=>a.at>z)]}).filter(a=>a.at>now-6e4)})
}
const data=JSON.stringify({signed,colors:Object.fromEntries(Object.keys(types).map(t=>[t,types[t][1]])),cars:out});
if(data===lastSync)return;lastSync=data;toDroid({type:'sync',data})
},1200)
}
/** Otwiera miejsce wskazane przez widget lub powiadomienie. */
let route=null,wantedNew=false;
let routedAt=0,leftAt=0,started=false;
window.autoOpen=r=>{route=r;routedAt=Date.now();openRoute()};
function goHome(){if(dlg.open&&!$('#dialog form,#dialog .keep'))dlg.close();if(dlg.open)return;navigate('start')}
function openRoute(){
if(!route||!signed||!ready||!cars.length)return;const r=route;route=null;if(dlg.open)dlg.close();if(r.car&&byId(r.car))select(r.car);
if(r.go==='add'){navigate('home');entryForm()}
else if(r.go==='term'){navigate('rem');if(car().rem.some(e=>e.id===r.id))taskSheet(r.id)}
else if(r.go==='entry'){navigate('book');if(car().entries.some(e=>e.id===r.id))stateSheet(r.id)}
else if(r.go==='rem'&&!r.car){navigate('rem');remAll=true;render()}
else navigate(['book','cost','rem'].includes(r.go)?r.go:r.car?'home':'start')
}
function protection(){
show('Ochrona danych','<div class="stack">'+[['lock','Logowanie','E-mail i hasło. Hasła nie widzi nikt, nawet właściciel bazy.'],['users','Dostęp do auta','Auto widzą tylko właściciel i osoby, które zaprosił. Pilnuje tego serwer, nie tylko aplikacja.'],['shield','Połączenie i zapis','Dane są szyfrowane w drodze i na serwerach Google. Kopia w telefonie pozwala działać bez internetu, więc ustaw blokadę ekranu.'],['photo','Zdjęcia','Przed zapisem są pomniejszane i tracą informację o miejscu wykonania.'],['scan','Rozpoznawanie ze zdjęcia','Zdjęcie trafia do Google tylko po naciśnięciu przycisku i nie jest zapisywane. Zapamiętana jest tylko odpowiedź, żeby nie pytać drugi raz o to samo. Klucz Google widzisz Ty i osoby, którym dasz dostęp.'],['backup','Kopia zapasowa','Plik szyfrowany Twoim hasłem. Bez hasła nie da się go otworzyć.']].map(([icon,title,sub])=>'<div class="flex">'+badge(icon,'#69f1cf')+'<div><b>'+title+'</b><small>'+sub+'</small></div></div>').join('')+btn('account','Rozumiem')+'</div>')
}
const row=(a,icon,title,sub='',color='#69f1cf')=>btn(a,badge(icon,color)+'<span class="grow"><b>'+title+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>','item');
function accountSheet(){
const u=store.me();if(!u)return;
show('Konto i ustawienia','<div class="stack">'+btn('rename','<span class="avatar">'+esc(u.name[0].toUpperCase())+'</span><span class="grow"><b>'+esc(u.name)+'</b><small>'+esc(u.email)+'</small></span>'+ic('edit',18),'person w100')+(navigator.onLine?'':'<div class="obs"><b>Brak internetu</b>Możesz normalnie dodawać wpisy. Wyślą się same po powrocie połączenia.</div>')+
(oldShell()?shellNotice():'')+(updates.ready?'<div class="obs"><b>Nowa wersja jest gotowa'+fromTo(':')+'</b>Aktualizacja nie zmienia Twoich danych.</div>'+btn('update','Zaktualizuj teraz'):'')+'<div class="panel">'+
(droidVersion>1?row('notify','bell','Powiadomienia','Wizyty i zbliżające się terminy')+row('widgets','home','Widgety na ekranie','Jak je dodać'):'')+row('install','phone','Ikona na ekranie telefonu',droid?'Aplikacja jest zainstalowana':'Aplikacja na Androida (APK) i iPhone’a')+row('appqr','qr','Kod QR aplikacji','Do otwarcia na innym telefonie')+row('aikey','scan','Sztuczna inteligencja (AI)','Modele, limity i kto ma dostęp')+row('backup','backup','Kopia zapasowa','Zapis do pliku i wczytanie')+row('checkupdate','restore','Sprawdź aktualizacje','Wersja '+VERSION+(droid?' · instalka nr '+(droidVersion||1):''))+row('changelog','list','Historia aktualizacji')+row('changepass','lock','Zmień hasło','Wyślemy link na Twój e-mail')+row('info','shield','Ochrona danych')+
row('logoutask','exit','Wyloguj','','#ffc177')+row('delaccount','trash','Usuń konto','','#ff8b89')+'</div></div>')
}
const oldShell=()=>!!droid&&APK_VERSION>droidVersion;
async function checkUpdate(){
show('Aktualizacje','<div class="empty">Sprawdzam…</div>');const mark=$('.sheetbody'),v=await updates.check();if(!mark.isConnected)return;
const now='<p class="caption">Wersja aplikacji: '+VERSION+(droid?'<br>Instalka na tym telefonie: nr '+(droidVersion||1)+(oldShell()?', najnowsza: nr '+APK_VERSION:'')+'<br>To dwa osobne numery. Aplikacja aktualizuje się często, a instalka tylko wtedy, gdy dochodzi nowa funkcja telefonu.':'')+'</p>';
if(v==='offline')return show('Aktualizacje','<div class="stack"><div class="obs"><b>Brak internetu</b>Połącz się z siecią i sprawdź ponownie.</div>'+now+btn('account','Wróć','ghost')+'</div>');
if(updates.ready)return show('Aktualizacje','<div class="stack"><div class="obs"><b>Jest nowa wersja'+fromTo(':')+'</b>Aktualizacja trwa chwilę i nie zmienia Twoich danych.</div>'+btn('update','Zaktualizuj teraz')+now+'</div>');
if(v==='pending')return show('Aktualizacje','<div class="stack"><div class="obs"><b>Pobieram nową wersję'+fromTo(':')+'</b>Za chwilę będzie gotowa.</div>'+btn('checkupdate','Sprawdź ponownie')+'</div>');
if(oldShell())return show('Aktualizacje','<div class="stack">'+shellNotice()+now+'</div>');
show('Aktualizacje','<div class="stack"><div class="obs good">'+ic('check',26)+'<div><b>Masz najnowszą wersję</b>Nie ma nic do zaktualizowania.</div></div>'+now+btn('account','Gotowe','ghost')+'</div>')
}
function shellNotice(){
return '<div class="obs"><b>Jest nowa aplikacja na telefon</b>'+(droidVersion>2?'Dodaje robienie zdjęć z poziomu aplikacji. Obecna nadal działa, więc możesz to zrobić, kiedy chcesz.':'Dodaje widgety, powiadomienia i robienie zdjęć.')+' Nie odinstalowuj obecnej: konto i dane zostaną.</div><a class="btn aslink" href="'+APK_URL+'">'+ic('down',20)+'Pobierz '+APK_URL.split('/').pop()+'</a><p class="caption">Plik pobierze przeglądarka. Otwórz plik o dokładnie tej nazwie. Jeśli Play Protect go zablokuje, nie instaluj go na siłę: używaj obecnej aplikacji albo strony w przeglądarce.</p>'
}
/** Które auta z konta pokazywać na tym telefonie. */
function carsSheet(after=false){
const h=hidden();show(after?'Które auta wczytać?':'Auta na tym telefonie','<div class="stack"><p class="caption">Zaznacz auta, które chcesz mieć na tym telefonie. Pozostałe zostaną bezpiecznie na serwerze i możesz je dodać później w Garażu.</p><div>'+allCars.map(c=>'<label class="carpick"><input type="checkbox" data-car="'+c.id+'" '+(h.has(c.id)?'':'checked')+'><span class="thumb">'+photo(c)+'</span><span class="grow"><b>'+esc(c.name)+'</b><small>'+c.year+sep+loc(kmOf(c))+' km</small>'+(c.plate?plate(c):'')+'</span></label>').join('')+'</div><div class="error" id="error" role="alert"></div><div class="savebar">'+btn('carsok',after?'Wczytaj zaznaczone':'Zapisz')+'</div></div>')
}
const hidden=()=>{try{return new Set(JSON.parse(localGet('ukryte')||'[]'))}catch{return new Set()}};
/** Kolejność ustawiona przez użytkownika: z bazy, a gdy jej tam nie ma, z tego telefonu. Nowe auta trafiają na koniec. */
function ordered(l){let mine=[];try{mine=JSON.parse(localGet('kolejnosc')||'[]')}catch{}const cloud=!localGet('kolejnosc-nowa')&&l.some(c=>c.pos!=null),at=c=>cloud?c.pos??1e3:(mine.indexOf(c.id)+1||1e3);return l.map((c,i)=>[c,at(c),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0])}
/** Zapis w bazie po chwili od ostatniej zmiany. Dopóki baza go nie potwierdzi, obowiązuje kolejność z telefonu. */
let orderTimer;
function keepOrder(ms=900){clearTimeout(orderTimer);orderTimer=setTimeout(()=>{const l=localGet('kolejnosc');store.setOrder(JSON.parse(l||'[]').filter(id=>allCars.some(c=>c.id===id))).then(()=>{if(localGet('kolejnosc')===l)localSet('kolejnosc-nowa',null)}).catch(()=>{})},ms)}
function orderSheet(ids=allCars.map(c=>c.id)){
const l=ids.map(id=>allCars.find(c=>c.id===id)).filter(Boolean);
show('Kolejność aut','<div class="stack keep"><p class="caption">Ustaw strzałkami, które auta mają być pierwsze. Auto ze zbliżającym się terminem samo przeskakuje na początek, a po załatwieniu sprawy wraca na swoje miejsce.</p><div>'+l.map((c,i)=>'<div class="carpick"><span class="nr">'+(i+1)+'</span><span class="thumb">'+photo(c)+'</span><span class="grow"><b>'+esc(c.name)+'</b>'+(c.plate?plate(c):'')+'</span>'+btn('order:'+i+':-1',ic('down',20),'circle flip','Wyżej: '+c.name)+btn('order:'+i+':1',ic('down',20),'circle','Niżej: '+c.name)+'</div>').join('')+'</div><div class="savebar">'+btn('orderok','Gotowe')+'</div></div>');
$$('#dialog [data-a^="order:0:-1"],#dialog [data-a="order:'+(l.length-1)+':1"]').forEach(b=>b.disabled=true)
}
function applyCars(){allCars=ordered(allCars);const h=hidden(),v=allCars.filter(c=>!h.has(c.id)),cur=car()?.id;cars=v.length?v:allCars;const i=cars.findIndex(c=>c.id===(wanted||cur));idx=i>=0?i:Math.max(0,Math.min(idx,cars.length-1))}
function changelogSheet(){
show('Historia aktualizacji','<div class="stack">'+CHANGELOG.map(v=>'<div><h3>Wersja '+v.version+'</h3><small>'+dt(v.date,true)+'</small><ul class="changes">'+v.changes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>').join('')+btn('account','Gotowe','ghost')+'</div>')
}
async function qrSvg(text){await script('lib/qr.js');const m=qrcode(0,'M');m.addData(text);m.make();return '<div class="qr">'+m.createSvgTag({cellSize:4,margin:0,scalable:true})+'</div>'}
async function appQr(){
let q='';try{q=await qrSvg(APP_URL)}catch{}
show('Kod QR aplikacji','<div class="stack">'+q+'<p class="note center">'+APP_URL.replace('https://','')+'</p><p class="caption">Ten kod się nie zmienia, możesz go wydrukować. Otwiera aplikację, ale nie daje dostępu do Twoich aut.</p>'+btn('copy:app','Kopiuj adres','ghost')+'</div>')
}
function installSheet(){
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),inApp=!!droid||matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const steps=a=>'<ol class="changes">'+a.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
show('Ikona na ekranie telefonu','<div class="stack">'+(inApp?'<div class="obs"><b>Gotowe</b>Aplikacja jest już zainstalowana na tym urządzeniu.</div>':'')+(updates.prompt?btn('installnow',ic('phone',20)+'Zainstaluj teraz'):'')+
(ios?['ios','android']:['android','ios']).map(k=>droid?'':k==='ios'?'<div><h3>iPhone (Safari)</h3>'+steps(['Otwórz stronę w Safari.','Dotknij przycisku Udostępnij (kwadrat ze strzałką).','Wybierz „Do ekranu początkowego”, a potem „Dodaj”.'])+'</div>':'<div><h3>Android: aplikacja (APK)</h3>'+steps(['Dotknij przycisku poniżej i pobierz plik.','Otwórz pobrany plik. Jeśli telefon zapyta, zezwól tej przeglądarce na instalowanie aplikacji.','Dotknij „Zainstaluj”, a potem zaloguj się tym samym e-mailem i hasłem.'])+'<a class="btn aslink" href="'+APK_URL+'">'+ic('down',20)+'Pobierz aplikację na Androida</a></div>').join('')+btn('account','Gotowe','ghost')+'</div>')
}
function backupSheet(){
show('Kopia zapasowa','<div class="stack"><p class="caption">Dane są stale zapisywane na serwerze. Kopia do pliku to dodatkowe zabezpieczenie, na przykład przed przypadkowym usunięciem.</p>'+btn('backupsave',ic('down',20)+'Zapisz kopię do pliku')+btn('backupload',ic('backup',20)+'Wczytaj kopię z pliku','ghost')+'</div>')
}
const secret=(label,name,auto,extra='')=>'<label class="field">'+label+'<input type="password" data-raw="1" name="'+name+'" autocomplete="'+auto+'" required '+extra+'></label>';
function backupSave(){
if(!cars.length)return notify('Nie ma jeszcze aut do zapisania');
form('Zapisz kopię',secret('Hasło do kopii','p1','new-password','minlength="8"')+secret('Powtórz hasło','p2','new-password')+'<p class="caption">Zapamiętaj to hasło. Bez niego nikt nie otworzy kopii, także Ty.</p>',async(d,b)=>{
if(d.p1.length<8)return error('Użyj co najmniej 8 znaków.');if(d.p1!==d.p2)return error('Hasła się różnią.');
b.textContent='Szyfruję…';const blob=await backup.pack(cars,d.p1);deliver(blob,'AutoDziennik-kopia-'+today+'.json','Kopia zapasowa jest gotowa')
},'Zapisz kopię','','')
}
function backupLoad(){
form('Wczytaj kopię','<label class="field">Plik kopii<input type="file" name="file" accept=".json,application/json" required></label>'+secret('Hasło do kopii','p1','off')+'<p class="caption">Auta z kopii zostaną dodane jako nowe. Obecne dane się nie zmienią.</p>',async(d,b)=>{
b.textContent='Odczytuję…';let list;
try{list=await backup.unpack(d.file,d.p1)}catch(x){return error(x.message==='password'?'Złe hasło albo uszkodzony plik.':'To nie jest plik kopii AutoDziennika.')}
const have=new Set(cars.map(c=>c.id));
form('Co wczytać?','<div>'+list.map((c,i)=>'<label class="check"><input type="checkbox" name="c'+i+'" '+(have.has(c.id)?'':'checked')+'>'+esc(c.name)+' ('+plural(c.entries.length,'wpis','wpisy','wpisów')+')'+(have.has(c.id)?', masz już to auto':'')+'</label>').join('')+'</div>',e=>{
const chosen=list.filter((_,i)=>'c'+i in e);if(!chosen.length)return error('Zaznacz co najmniej jedno auto.');
store.importCars(chosen);page='car';done('Wczytano: '+plural(chosen.length,'auto','auta','aut'),true)
},'Wczytaj','','')
},'Dalej','','')
}
const mine=c=>c.people.some(p=>p.me&&p.owner),others=c=>c.people.filter(p=>!p.me).map(p=>p.name);
function deleteCar(id){
const c=byId(id);if(!c)return;const own=mine(c),n=others(c);
show(own?'Usunąć auto?':'Usunąć auto u siebie?','<div class="stack"><p class="note">'+(own?'Auto razem z historią ('+plural(c.entries.length,'wpis','wpisy','wpisów')+') trafi do kosza. Możesz je przywrócić przez 30 dni.'+(n.length?'\n\nTo auto zniknie też u: '+esc(n.join(', '))+'.':''):'Auto zniknie tylko z Twojego garażu. '+esc(n.join(', '))+' nadal będzie mieć wszystkie dane.')+'</p><div class="two">'+btn('editcar:'+id,'Anuluj','ghost')+btn('delcarok:'+id,own?'Do kosza':'Usuń u mnie','btn danger')+'</div></div>',c.name)
}
function trashSheet(){
show('Kosz',trash.length?'<div class="stack">'+trash.map(c=>'<div class="gcar"><div class="thumbnail">'+photo(c)+'</div><div class="grow"><span><b>'+esc(c.name)+'</b><small>'+plural(c.entries.length,'wpis','wpisy','wpisów')+sep+'do '+dt(c.gone)+'</small></span></div>'+btn('restore:'+c.id,ic('restore',20),'circle','Przywróć '+c.name)+btn('purge:'+c.id,ic('trash',19),'circle danger','Usuń na zawsze '+c.name)+'</div>').join('')+'<p class="caption">Po upływie terminu auto usuwa się na zawsze, gdy otworzysz aplikację.</p></div>':'<div class="empty">Kosz jest pusty.</div>')
}
const when=d=>dateStr(d)===today?'dzisiaj, '+d.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}):dt(dateStr(d));
function shareSheet(id){
const c=byId(id);if(!c)return;const own=mine(c);
show('Wspólne auto','<div class="stack"><p class="caption">Każda z tych osób widzi to samo auto. Nowe wpisy i zmiany pojawiają się od razu u wszystkich.</p><div>'+c.people.map(p=>'<div class="person"><span class="avatar">'+esc((p.name[0]||'?').toUpperCase())+'</span><div class="grow"><b>'+esc(p.name)+(p.me?' (Ty)':'')+'</b><small>'+(p.owner?'Właściciel':'Może dodawać i zmieniać wpisy')+'</small></div>'+(own&&!p.owner?btn('kick:'+id+':'+p.uid,ic('x',18),'circle','Odbierz dostęp: '+p.name):'')+'</div>').join('')+'</div>'+
(own?btn('invite:'+id,ic('plus',20)+'Zaproś osobę'):'<p class="caption">Nowe osoby może zaprosić właściciel auta.</p>')+
'<div><div class="legend">Ostatnie zmiany</div><div class="log" id="log"><p class="caption">Wczytuję…</p></div></div></div>',c.name);
const box=$('#log');
store.history(id).then(a=>{box.innerHTML=a.length?a.map(l=>'<div><b>'+esc(l.me?'Ty':l.name)+'</b> · '+esc(l.what)+'<small>'+when(l.at)+'</small></div>').join(''):'<p class="caption">Tu pojawi się, kto i co zmienił.</p>'}).catch(()=>{box.innerHTML='<p class="caption">Lista zmian wymaga internetu.</p>'})
}
const showCode=c=>c.slice(0,5)+'-'+c.slice(5);
async function inviteSheet(id,scope){
const c=byId(id);if(!c)return;const own=cars.filter(mine);
if(!scope&&own.length>1)return show('Co udostępnić?','<div class="stack">'+btn('invite:'+id+':one','Tylko '+esc(c.name))+btn('invite:'+id+':all','Wszystkie moje auta ('+own.length+')','ghost')+'</div>');
show('Zaproś osobę','<div class="empty">Tworzę kod…</div>');const mark=$('.sheetbody');
try{
const code=await store.invite(scope==='all'?own.map(x=>x.id):[id]),link=APP_URL+'#dolacz-'+code;let q='';try{q=await qrSvg(link)}catch{}
if(!mark.isConnected)return;
show('Zaproś osobę','<div class="stack">'+q+'<div class="code">'+showCode(code)+'</div><p class="caption">Druga osoba skanuje kod aparatem albo wpisuje go w aplikacji („Mam kod wspólnego auta”). Kod działa raz i jest ważny 7 dni.</p>'+btn('sendlink',ic('users',20)+'Wyślij zaproszenie')+btn('share:'+id,'Gotowe','ghost')+'</div>',scope==='all'?'Wszystkie moje auta':c.name);
$('[data-a=sendlink]').onclick=async()=>{const text='Zapraszam do wspólnego auta w AutoDzienniku. Kod: '+showCode(code);if(droid)toDroid({type:'text',data:text+' '+link});else if(navigator.share)navigator.share({title:'AutoDziennik',text,url:link}).catch(()=>{});else copy(text+' '+link)}
}catch(x){if(mark.isConnected){dlg.close();notify(problem(x))}}
}
function copy(text,said='Skopiowano'){if(droid)return void toDroid({type:'copy',data:text}).then(()=>notify(said));navigator.clipboard.writeText(text).then(()=>notify(said)).catch(()=>notify('Nie udało się skopiować'))}
function joinForm(code=''){
form('Wspólne auto',field('Kod od właściciela auta','code',code?showCode(code):'','required maxlength="14" class="upper" autocomplete="off" autocapitalize="characters" placeholder="np. K7MQA-4XPRT"')+'<p class="caption">Kod dostaniesz od osoby, która ma już to auto w swojej aplikacji.</p>',async(d,b)=>{
const c=d.code.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==10)return error('Kod ma 10 liter i cyfr. Sprawdź, czy jest wpisany w całości.');
if(!signed){pendingCode=c;localSet('kod',c);return show('Jeszcze konto','<div class="stack"><p class="note">Kod jest zapamiętany. Załóż konto albo się zaloguj, a auto wczyta się od razu.</p>'+btn('newbase',ic('plus',21)+'Załóż konto')+btn('login',ic('lock',20)+'Mam już konto','ghost')+'</div>')}
b.textContent='Wczytuję…';
try{const res=await store.join(c);pendingCode='';localSet('kod',null);wanted=res.ids[0];wantedNew=true;localSet('auto',wanted);page='home';done('Wczytano: '+plural(res.ids.length,'auto','auta','aut')+' od: '+res.from,true)}
catch(x){if(/-code$/.test(x.code||'')){pendingCode='';localSet('kod',null)}throw x}
},'Wczytaj auto','','')
}
const mail=v=>'<label class="field">E-mail<input type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" required maxlength="120" value="'+esc(v||'')+'"></label>';
function loginForm(v=''){
form('Wczytaj moje dane',mail(v)+secret('Hasło','password','current-password')+btn('forgot','Nie pamiętam hasła','txtbtn'),async(d,b)=>{b.textContent='Loguję…';localSet('auto',null);localSet('ukryte',null);wanted=null;askCars=true;try{await store.login(d.email,d.password)}catch(x){askCars=false;throw x}dlg.close();notify('Zalogowano')},'Zaloguj','','')
}
function registerForm(){
form('Utwórz nową bazę',field('Imię','name','','required maxlength="30" autocomplete="given-name" placeholder="Widoczne przy wspólnych autach"')+mail()+secret('Hasło (co najmniej 8 znaków)','password','new-password','minlength="8"')+'<p class="caption">Tym e-mailem i hasłem wczytasz swoje dane na każdym telefonie.</p>',async(d,b)=>{
if(!d.name)return error('Podaj imię.');if(d.password.length<8)return error('Hasło jest za krótkie. Użyj co najmniej 8 znaków.');
b.textContent='Zakładam konto…';await store.register(d.name,d.email,d.password);dlg.close();render();notify('Konto jest gotowe')},'Załóż konto','','')
}
function forgotForm(v){
form('Nowe hasło',mail(v)+'<p class="caption">Wyślemy link do ustawienia nowego hasła. Sprawdź też folder ze spamem.</p>',async d=>{await store.resetPassword(d.email);dlg.close();notify('Jeśli konto istnieje, link jest już w drodze')},'Wyślij link','','')
}
async function logoutAsk(){
show('Wylogować?','<div class="empty">Sprawdzam, czy wszystko jest zapisane…</div>');const mark=$('.sheetbody'),ok=await store.synced();if(!mark.isConnected)return;
show('Wylogować?','<div class="stack"><p class="note">'+(ok?'Dane są bezpieczne na serwerze. Wczytasz je po ponownym zalogowaniu.':'Część zmian nie dotarła jeszcze na serwer. Jeśli wylogujesz się teraz, przepadną. Połącz się z internetem i spróbuj za chwilę.')+'</p><div class="two">'+btn('account','Anuluj','ghost')+btn('logout',ok?'Wyloguj':'Wyloguj mimo to','btn'+(ok?'':' danger'))+'</div></div>')
}
function deleteAccountForm(){
const own=[...cars,...trash].filter(mine);
form('Usunąć konto?','<p class="note">Konto i Twoje auta z całą historią ('+plural(own.length,'auto','auta','aut')+') znikną na zawsze, także u osób, którym je udostępniasz. Tego nie da się cofnąć. Auta udostępnione Ci przez innych zostaną u nich.</p>'+secret('Wpisz hasło, żeby potwierdzić','password','current-password'),async(d,b)=>{b.textContent='Usuwam…';leaving=true;try{await store.deleteAccount(d.password)}catch(x){leaving=false;render(false);throw x}localSet('auto',null);clearAi();location.reload()},'Usuń konto na zawsze','','');
$('dialog form [type=submit]').classList.add('danger')
}
function remove(kind,id){
const obj=car()[kind].find(x=>x.id===id);if(!obj)return;
show(kind==='rem'?'Usunąć termin?':'Usunąć wpis?','<div class="stack"><p class="note">'+esc(obj.title)+'</p>'+(kind==='entries'&&car().rem.some(r=>r.src===id||r.src==='w:'+id)?'<p class="caption">Zniknie też termin utworzony z tego wpisu.</p>':'')+'<div class="two">'+btn((kind==='rem'?'remind:':'entry:')+id,'Wróć','ghost')+btn('confirm:'+kind+':'+id,'Usuń','btn danger')+'</div></div>',car().name)
}
document.addEventListener('input',ev=>{const t=ev.target;if(t.dataset?.num)groupInput(t);if(t.matches('textarea.line')&&/\n/.test(t.value))t.value=t.value.replace(/\s*\n\s*/g,' ');if(t.matches('textarea.auto'))fitText()});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.matches('textarea.line')){ev.preventDefault();ev.target.blur()}});
// Opis po stuknięciu dostaje więcej miejsca i już taki zostaje, żeby przyciski pod nim nie uciekały spod palca.
document.addEventListener('focusin',ev=>{if(ev.target.matches('textarea.auto:not(.line)')){ev.target.classList.add('open');fitText()}});
document.addEventListener('click',()=>requestAnimationFrame(fitText));document.addEventListener('change',()=>requestAnimationFrame(fitText));
document.addEventListener('click',ev=>{
const el=ev.target.closest('button[data-a]');if(!el)return;
const [key,x,y]=el.dataset.a.split(':');
if(!cars.length&&['entry','entryask','remind','remindask','mileage','photo','report','choose','scan','card'].includes(key))return editCar();
switch(key){
case 'close':dlg.close();break;
case 'page':navigate(x);break;
case 'info':protection();break;
case 'account':accountSheet();break;
case 'rename':form('Twoje imię',field('Imię','name',store.me().name,'required maxlength="30"'),async d=>{if(!d.name)return error('Podaj imię.');await store.rename(d.name);done('Zapisano imię')},'Zapisz','','');break;
case 'changelog':changelogSheet();break;
case 'changepass':show('Zmienić hasło?','<div class="stack"><p class="note">Na adres '+esc(store.me().email)+' wyślemy link do ustawienia nowego hasła. Sprawdź też folder ze spamem.</p><div class="two">'+btn('account','Anuluj','ghost')+btn('changepassok','Wyślij link')+'</div></div>');break;
case 'changepassok':el.disabled=true;store.resetPassword(store.me().email).then(()=>{dlg.close();notify('Link jest już w drodze')}).catch(e=>{dlg.close();notify(problem(e))});break;
case 'appqr':appQr();break;
case 'copy':copy(APP_URL);break;
case 'card':if(x&&x!==car().id&&byId(x)){select(x);render(false)}cardSheet();break;
case 'cardedit':cardForm();break;
case 'cardcopy':{const v=cardParts(car()).flatMap(p=>p[2]).find(r=>r[0]===x)?.[2]||'';copy(x==='uwagi'?v:v.replaceAll('\n',', '));break}
case 'vin':copy(car().vin,'Skopiowano numer VIN');break;
case 'install':installSheet();break;
case 'installnow':updates.prompt?.prompt();updates.prompt=null;dlg.close();break;
case 'backup':backupSheet();break;
case 'backupsave':backupSave();break;
case 'backupload':backupLoad();break;
case 'update':updates.apply();break;
case 'checkupdate':checkUpdate();break;
case 'pin':toDroid({type:'pin',data:x}).then(ok=>notify(ok?'Potwierdź dodanie widgetu':'Ten ekran główny nie pozwala dodać widgetu z aplikacji. Przytrzymaj palec na ekranie i wybierz „Widgety”.'));break;
case 'carsok':{const h=$$('#dialog [data-car]').filter(i=>!i.checked).map(i=>i.dataset.car);if(h.length===allCars.length){error('Zaznacz co najmniej jedno auto.');break}localSet('ukryte',h.length?JSON.stringify(h):null);applyCars();page=startPage();done(h.length?'Ukryte auta znajdziesz w Garażu':'Wczytano wszystkie auta',true);nativeSync();break}
case 'carspick':carsSheet();break;
case 'logoutask':logoutAsk();break;
case 'delaccount':deleteAccountForm();break;
case 'forgot':forgotForm($('dialog [name=email]')?.value);break;
case 'choose':carList('Wybierz auto','pick');break;
case 'carmenu':carMenu(x);break;
case 'orderask':orderSheet();break;
case 'orderok':dlg.close();render(false);nativeSync();break;
case 'order':{const l=allCars.map(c=>c.id),i=+x,j=i+ +y,top=dlg.scrollTop;if(j<0||j>=l.length)break;[l[i],l[j]]=[l[j],l[i]];localSet('kolejnosc',JSON.stringify(l));localSet('kolejnosc-nowa','1');applyCars();keepOrder();orderSheet(l);dlg.scrollTop=top;break}
case 'pick':select(x);dlg.close();navigate(page==='car'?'home':page==='rem'?'rem':page);break;
case 'photo':editCar(x||car().id,true);break;
case 'editcar':editCar(x);if(y==='vin'){const i=$('#dialog [name=vin]');i.scrollIntoView({block:'center'});i.focus({preventScroll:true})}break;
case 'sample':draftPic=+x;sample();break;
case 'zoom':draftCrop.z=Math.min(3,Math.max(.4,Math.round((draftCrop.z+x*.05)*100)/100));$('#crop input').value=draftCrop.z;sample();break;
case 'fit':if(x==='center'){draftCrop.x=draftCrop.y=50}else{draftCrop.z=x==='whole'?Math.round(wholeZoom(ratioOf(draftPic))*100)/100:1;draftCrop.x=draftCrop.y=50;$('#crop input').value=draftCrop.z}sample();break;
case 'upload':$('#upload').click();break;
case 'mileage':mileageForm();break;
case 'entry':x?stateSheet(x):entryForm();break;
case 'editentry':entryForm(x);break;
case 'state':if(y&&y!==car().id&&byId(y)){select(y);render(false)}stateSheet(x);break;
case 'fixed':{const e=car().entries.find(k=>k.id===x);if(e)change('naprawione: '+e.title,c=>put(c.entries.find(k=>k.id===x),{stan:'ok'}));done(e?okWord(e.t):'');break}
case 'wrong':entryForm(x,{stan:'problem'});$('dialog form').elements.prob.focus();break;
case 'refix':{const e=car().entries.find(k=>k.id===x);if(e)entryForm(null,{t:e.t,title:e.title,note:e.dane?.prob?'Problem: '+e.dane.prob:'',date:day(1),plan:true,fix:x});break}
case 'undo':{const e=car().entries.find(k=>k.id===x);if(e)show('Cofnąć wykonanie?','<div class="stack"><p class="note">„'+esc(e.title)+'” wróci do Terminów z datą '+esc(termText(e.dane.plan))+'. Wpis zniknie z historii, a jego koszt zostanie w planie.</p><div class="two">'+btn('state:'+x,'Wróć','ghost')+btn('undook:'+x,'Cofnij')+'</div></div>',car().name);break}
case 'undook':undoDone(x);break;
// Gdy na ekranie są wszystkie auta, najpierw pytamy, którego dotyczy wpis lub termin.
case 'entryask':if(cars.length>1&&(page==='car'||page==='rem'&&remAll))carList('Którego auta dotyczy wpis?','entryfor');else entryForm();break;
case 'entryfor':select(x);render(false);entryForm();break;
case 'remindask':if(allTermsView())carList('Którego auta dotyczy termin?','remindfor');else remindForm();break;
case 'remindfor':select(x);render(false);remindForm();break;
case 'remcar':select(x);navigate('rem');break;
case 'remind':if(y&&y!==car().id&&byId(y)){select(y);render(false)}x?taskSheet(x):remindForm();break;
case 'termedit':remindForm(x);break;
case 'snooze':snoozeSheet(x);break;
case 'snoozeto':snoozeTo(x,+y);break;
case 'snoozeday':bellSheet(null,false,b=>snoozeTo(x,new Date(b.date+'T'+b.time).getTime()));break;
case 'cancel':cancelSheet(x);break;
case 'mute':{const e=car().rem.find(k=>k.id===x);if(e)change('wyłączone przypomnienie: '+e.title,c=>{const k=c.rem.find(r=>r.id===x);k.notify=[];put(k,{odloz:null})});done('Wyłączono przypomnienie');break}
case 'dropterm':dropTerm(x,'Anulowano');break;
case 'remall':page='rem';remAll=true;render();break;
case 'scan':scan(x);break;
case 'scandoc':scan(car().id,true);break;
case 'aikey':import('./ai-panel.js').then(m=>m.openAi(scanTools())).catch(()=>notify('Brak połączenia z internetem. Spróbuj ponownie.'));break;
case 'remset':remAll=x==='all';render(false);break;
case 'termdone':{const e=car().rem.find(k=>k.id===x);if(!e)break;if(manual(e)){dropTerm(x,'Gotowe');break}entryForm(null,{t:e.t,title:e.title,note:[e.dane?.opis,e.place].filter(Boolean).join('\n'),cost:e.dane?.koszt?loc(e.dane.koszt/100,e.dane.koszt%100?2:0):'',term:e.id});break}
case 'ics':{const e=car().rem.find(k=>k.id===x);if(e)deliver(calendarFile(e,car()),'Termin-'+e.date+'.ics','Termin do kalendarza');break}
case 'notify':notifySheet();break;
case 'notifyask':toDroid({type:'ask'}).then(()=>dlg.close());break;
case 'notifytest':toDroid({type:'test'}).then(ok=>notify(ok?'Wysłano próbne powiadomienie':'Powiadomienia są wyłączone'));break;
case 'widgets':show('Widgety na ekranie','<div class="stack">'+(droidVersion>2?btn('pin:auto',ic('car',20)+'Dodaj widget „Auto”')+btn('pin:terminy',ic('bell',20)+'Dodaj widget „Terminy”','ghost')+btn('pin:dziennik',ic('book',20)+'Dodaj widget „Dziennik”','ghost'):'')+'<p class="caption">Widget „Auto” pokazuje zdjęcie, przebieg, koszty i najbliższy termin. „Terminy” to przewijana lista wszystkich aut. „Dziennik” pozwala przeglądać wpisy, koszty i terminy.</p><ol class="changes"><li>Przytrzymaj palec w pustym miejscu ekranu głównego.</li><li>Wybierz „Widgety” i znajdź AutoDziennik.</li><li>Przytrzymaj wybrany widget i przeciągnij go na ekran.</li></ol>'+btn('account','Gotowe','ghost')+'</div>');break;
case 'type':{
const f=$('dialog form').elements,old=f.t.value;
if(f.title.value===types[old][2]||!f.title.value||Object.values(types).some(a=>a[2]===f.title.value))f.title.value=types[x][2];
f.t.value=x;$$('.pick').forEach(p=>p.classList.toggle('sel',p===el));$('#litres').hidden=x!=='fuel';f.l.disabled=x!=='fuel';$('#untilBox').hidden=!untilTypes.includes(x);$('#dateLabel').textContent=dateLabel[x]||'Data';f.until.fill();f.oilOn.sync();break}
case 'annual':navigate('cost',true);break;
case 'period':period=x;render(false);break;
case 'filter':ft=x;render(false);break;
case 'everyyear':histPeriod='all';render(false);break;
case 'report':reportForm();break;
case 'delcar':deleteCar(x);break;
case 'delcarok':{const c=byId(x);if(!c)return dlg.close();const own=mine(c);if(own)store.setGone(x,day(30));else store.leave(x);cars=cars.filter(k=>k!==c);allCars=allCars.filter(k=>k!==c);if(own)trash=[...trash,{...c,gone:day(30)}];page='car';done(own?'Auto jest w koszu':'Usunięto auto z Twojego garażu',true);break}
case 'trash':trashSheet();break;
case 'restore':store.setGone(x,null);wanted=x;localSet('auto',x);page='car';done('Przywrócono auto',true);break;
case 'purge':{const c=trash.find(k=>k.id===x);if(c)show('Usunąć na zawsze?','<div class="stack"><p class="note">Auta '+esc(c.name)+' i jego historii nie będzie można odzyskać.</p><div class="two">'+btn('trash','Anuluj','ghost')+btn('purgeok:'+x,'Usuń','btn danger')+'</div></div>');break}
case 'purgeok':el.disabled=true;store.purge(x).then(()=>{dlg.close();notify('Usunięto na zawsze')}).catch(e=>{dlg.close();notify(problem(e))});break;
case 'share':shareSheet(x);break;
case 'invite':inviteSheet(x,y);break;
case 'kick':{const c=byId(x),p=c?.people.find(k=>k.uid===y);if(!p)break;show('Odebrać dostęp?','<div class="stack"><p class="note">'+esc(p.name)+' nie zobaczy już tego auta. Wpisy tej osoby zostaną. Niewykorzystane kody zaproszeń do tego auta stracą ważność.</p><div class="two">'+btn('share:'+x,'Anuluj','ghost')+btn('kickok:'+x+':'+y,'Odbierz','btn danger')+'</div></div>',c.name);break}
case 'kickok':store.leave(x,y);dlg.close();notify('Odebrano dostęp');break;
case 'join':joinForm(pendingCode);break;
case 'logout':leaving=true;dlg.close();render();store.logout().finally(()=>{localSet('auto',null);clearAi();location.reload()});break;
case 'login':loginForm();break;
case 'newbase':registerForm();break;
case 'rcat':{const on=el.classList.toggle('sel');el.setAttribute('aria-pressed',on);$('dialog form').oninput();break}
case 'fromcost':case 'part':histPeriod=period;ft=x||'all';page='book';q='';render();break;
case 'delete':remove(x,y);break;
case 'confirm':{const what=car()[x].find(k=>k.id===y)?.title;if(what!==undefined)change((x==='rem'?'usunięty termin: ':'usunięty wpis: ')+what,c=>{if(x==='entries'){const from=c.entries.find(k=>k.id===c.entries.find(e=>e.id===y)?.dane?.fix);if(from&&stateOf(from)==='dalej')put(from,{stan:'problem'})}c[x]=c[x].filter(k=>k.id!==y);if(x==='entries')c.rem=c.rem.filter(k=>k.src!==y&&k.src!=='w:'+y);c.rem.forEach(k=>{if(k.dane?.fix===y)put(k,{fix:null})})});done(x==='rem'?'Usunięto termin':'Usunięto wpis');break}
}
});
let start;
main.addEventListener('touchstart',ev=>{start=ev.target.closest('.view')&&ev.touches.length===1?ev.touches[0]:null},{passive:true});
main.addEventListener('touchend',ev=>{if(!start)return;const dx=ev.changedTouches[0].clientX-start.clientX,dy=ev.changedTouches[0].clientY-start.clientY;start=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){select(cars[(idx+(dx<0?1:-1)+cars.length)%cars.length].id);render(false)}},{passive:true});
dlg.addEventListener('click',ev=>{if(ev.target!==dlg)return;let r=dlg.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dlg.close()});
dlg.addEventListener('close',()=>{if(!dlg.open)dlg.replaceChildren()});
/** Klawisz cofania na telefonie w wersji z przeglądarki (instalka ma własną obsługę): zamyka okno, potem wraca do strony głównej, a dopiero stamtąd zamyka aplikację. */
if(!droid&&matchMedia('(pointer:coarse)').matches){
const away=()=>!!signed&&cars.length>0&&page!==startPage();let sync=()=>{};backSync=()=>sync();
if('CloseWatcher' in window){ // nowsze przeglądarki: okna zamykają się same, pilnujemy tylko stron
let watch=null;
sync=()=>{if(away()&&!watch){watch=new CloseWatcher();watch.onclose=()=>{watch=null;window.autoBack();sync()}}else if(!away()&&watch){const w=watch;watch=null;w.onclose=null;w.destroy()}};
}else{ // starsze: dodatkowy krok w historii przeglądarki. Nigdy nie cofamy go sami, bo po odświeżeniu mogłoby to zamknąć aplikację
const step=()=>!!window.history.state?.cofanie;
sync=()=>{if((away()||dlg.open||$('#dialog2').open)&&!step())window.history.pushState({cofanie:1},'')};
addEventListener('popstate',()=>{if(step())return;if(!window.autoBack())notify('Cofnij jeszcze raz, żeby wyjść');sync()});
}
document.addEventListener('click',()=>setTimeout(sync));for(const d of [dlg,$('#dialog2')])d.addEventListener('close',()=>setTimeout(sync));
}
// ---------- dane na żywo ----------
function refresh(){
if(document.activeElement?.id==='query'&&page==='book'&&cars.length){header();$('#results').innerHTML=results();return}
render(false)
}
const purging=new Set();
let changeTimer,changes=[];
store.start({
auth(on){
signed=on;ready=started=false;cars=[];allCars=[];trash=[];page='home';render();if(!on)nativeSync();
if(on){pendingCode=pendingCode||localGet('kod')||'';if(pendingCode)joinForm(pendingCode)}
else if(pendingCode)joinForm(pendingCode)
},
data(d){
ready=d.loaded&&d.cars.every(c=>c.ready)||ready&&d.loaded;if(!ready&&d.loaded)setTimeout(()=>{if(!ready&&signed){ready=true;refresh();nativeSync();openRoute()}},4000);
allCars=d.cars;trash=d.trash;applyCars();
if(ready&&!started&&cars.length){started=true;if(localGet('kolejnosc-nowa'))keepOrder(3000);if(!route&&!wantedNew)page=startPage();if(askCars&&allCars.length>1&&!pendingCode)carsSheet(true);askCars=false}else if(ready)askCars=false;
refresh();nativeSync();openRoute();
for(const c of trash)if(c.gone<today&&navigator.onLine&&!purging.has(c.id)){purging.add(c.id);store.purge(c.id).catch(()=>{})}
},
change(e){
changes.push(e);clearTimeout(changeTimer);
changeTimer=setTimeout(()=>{const l=changes;changes=[];const e=l[0],c=byId(e.carId);if(!c)return;notify(l.length>1?'Nowe zmiany od innych osób: '+l.length:personName(e.uid,c)+' · '+(e.added?'nowy wpis: ':'zmiana: ')+e.title+(cars.length>1?' ('+c.name+')':''))},400)
},
error(e){console.error(e);if(signed)notify(problem(e))}
});
const invited=location.hash.match(/^#dolacz-([A-Za-z0-9]{10})$/);
if(invited){pendingCode=invited[1].toUpperCase();localSet('kod',pendingCode);window.history.replaceState(null,'',location.pathname+location.search)}
addEventListener('hashchange',()=>{const m=location.hash.match(/^#dolacz-([A-Za-z0-9]{10})$/);if(m){pendingCode=m[1].toUpperCase();localSet('kod',pendingCode);window.history.replaceState(null,'',location.pathname+location.search);joinForm(pendingCode)}});
for(const n of ['online','offline'])addEventListener(n,()=>{if(signed&&ready)header()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){leftAt=Date.now();return}if(!signed||!ready)return;if(cars.length&&leftAt&&Date.now()-leftAt>15000&&Date.now()-routedAt>3000)goHome();else if(day()!==today)refresh()});
if(droidVersion>1)toDroid({type:'start'}).then(d=>{if(d&&typeof d==='object')window.autoOpen(d)});
updates.start(()=>{if(signed&&ready)header();notify('Jest nowa wersja'+(updates.next?': '+VERSION+' → '+updates.next:'')+'. Zaktualizujesz ją w „Konto”.')});
const lastVersion=localGet('wersja');if(lastVersion!==VERSION){localSet('wersja',VERSION);if(lastVersion)setTimeout(()=>notify('Zaktualizowano: '+lastVersion+' → '+VERSION),1500)}
render();
