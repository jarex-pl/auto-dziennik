// Raport PDF: ładowany dopiero po otwarciu okna raportu
window.makeReport=async function({cars,types,period,sections,loc,money,dt,today,remText,mileageOf,crop,drawCrop}){
const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4',compress:true});
for(const [style,data] of Object.entries(window.pdfFonts)){doc.addFileToVFS('Inter-'+style+'.ttf',data);doc.addFont('Inter-'+style+'.ttf','Inter',style)}
const L=16,R=194,W=R-L,ink=[17,26,33],soft=[96,109,122],teal=[13,133,109],line=[221,227,232];
const clean=s=>String(s??'').replace(/[^\u0020-\u017f\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac\n]/gu,'');
const put=(s,x,y,size=10,color=ink,style='normal',o={})=>{doc.setFont('Inter',style);doc.setFontSize(size);doc.setTextColor(...color);doc.text(clean(s),x,y,o)};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const table=o=>{doc.autoTable({margin:{left:L,right:210-R,top:18,bottom:20},theme:'plain',rowPageBreak:'avoid',...o,
 styles:{font:'Inter',fontSize:9,textColor:ink,cellPadding:{top:2.3,bottom:2.3,left:2,right:2},lineColor:line,lineWidth:{bottom:.2},valign:'top',overflow:'linebreak',...o.styles},
 headStyles:{fontStyle:'bold',fontSize:8,textColor:soft,...o.headStyles},footStyles:{fontStyle:'bold',textColor:ink,...o.footStyles}});return doc.lastAutoTable.finalY};
const title=(s,y)=>{if(y>252){doc.addPage();y=22}put(s,L,y,13,ink,'bold');return y+3};
async function picture(c){
 try{
  const im=new Image(),own=typeof c.pic==='string',k=own?crop(c.pic,c.y):null;im.src=own?k.src:'garaz.png';await im.decode();
  const ratio=84/36,cv=document.createElement('canvas');cv.width=1008;cv.height=432;
  let w=im.naturalWidth,h=im.naturalHeight,sx,sy,sw,sh;
  if(own){drawCrop(cv.getContext('2d'),cv.width,cv.height,im,k);return cv.toDataURL('image/jpeg',.86)}
  else{sh=h/3-4;sw=sh*ratio;sx=Math.min(w-sw,w*.59-sw/2);sy=c.pic*h/3+2}
  cv.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.86)
 }catch{return null}
}
function plate(text,x,y){
 const h=8;doc.setFont('Inter','bold');doc.setFontSize(14);const w=doc.getTextWidth(clean(text))+13;
 doc.setFillColor(255,255,255);doc.setDrawColor(...ink);doc.setLineWidth(.4);doc.roundedRect(x,y,w,h,1.1,1.1,'FD');
 doc.setFillColor(0,63,153);doc.roundedRect(x+.5,y+.5,4.8,h-1,.7,.7,'F');
 doc.setFillColor(255,210,31);for(let i=0;i<12;i++)doc.circle(x+2.9+1.4*Math.sin(i*Math.PI/6),y+2.6-1.4*Math.cos(i*Math.PI/6),.2,'F');
 put('PL',x+2.9,y+6.7,6,[255,255,255],'bold',{align:'center'});put(text,x+8.2,y+5.8,14,ink,'bold')
}
for(const [n,{car:c,entries}] of cars.entries()){
 if(n)doc.addPage();
 const total=entries.reduce((a,e)=>a+e.cost,0);
 [[0,2.4,[164,222,207]],[1.7,3.6,[82,181,158]],[3.4,4.8,teal]].forEach(([x,h,col])=>{doc.setFillColor(...col);doc.triangle(L+x,18,L+x+1.3,18,L+x+h*.35,18-h,'F');doc.triangle(L+x+1.3,18,L+x+h*.35,18-h,L+x+1.3+h*.35,18-h,'F')});
 put('AutoDziennik',L+8.5,18,11,ink,'bold');put('Raport za okres: '+period,R,18,9,soft,'normal',{align:'right'});
 doc.setDrawColor(...line);doc.setLineWidth(.3);doc.line(L,22,R,22);
 let y=33;
 if(sections.car){
  const img=await picture(c);if(img)doc.addImage(img,'JPEG',R-84,27,84,36);
  const name=doc.setFont('Inter','bold').setFontSize(20).splitTextToSize(clean(c.name),img?88:W).slice(0,2);
  name.forEach((s,i)=>put(s,L,y+1+i*8,20,ink,'bold'));y+=name.length*8+.5;
  put([c.engine,'rocznik '+c.year].filter(Boolean).join('  ·  '),L,y,10,soft);y+=6;
  put('Przebieg: '+loc(mileageOf(c))+' km',L,y,10,ink);
  if(c.plate)plate(c.plate,L,y+3.5);
  if(c.vin)put('VIN: '+c.vin,R,68,9,soft,'normal',{align:'right'});
  y=74;
 }else{put(c.name,L,y+1,20,ink,'bold');y+=13}
 if(sections.sum){
  const kms=entries.map(e=>e.km).filter(Boolean),dist=kms.length>1?Math.max(...kms)-Math.min(...kms):0,litres=entries.reduce((a,e)=>a+(e.l||0),0);
  [['Łączne koszty',money(total)],['Liczba wpisów',loc(entries.length)],['Dystans między wpisami',dist?loc(dist)+' km':'–'],['Zatankowano',litres?loc(litres,1)+' l':'–']].forEach(([a,b],i)=>{const x=L+i*W/4;put(a,x,y,8.5,soft);put(b,x,y+7,14,ink,'bold')});
  y+=19;
  const parts=Object.keys(types).map(t=>[t,entries.filter(e=>e.t===t)]).filter(p=>p[1].length).map(([t,a])=>[t,a.length,a.reduce((s,e)=>s+e.cost,0)]).sort((a,b)=>b[2]-a[2]);
  if(parts.length){
   y=table({startY:title('Koszty według kategorii',y),head:[['Kategoria','Wpisy','Udział','','Koszt']],
    body:parts.map(([t,k,v])=>[types[t][0],loc(k),total?loc(v*100/total,1)+'%':'–','',money(v)]),
    columnStyles:{0:{cellWidth:36,cellPadding:{top:2.3,bottom:2.3,left:6,right:2}},1:{cellWidth:18,halign:'right'},2:{cellWidth:20,halign:'right'},4:{cellWidth:32,halign:'right',fontStyle:'bold'}},
    didParseCell:d=>{if(d.section==='head'&&[1,2,4].includes(d.column.index))d.cell.styles.halign='right'},
    didDrawCell:d=>{if(d.section!=='body')return;const [t,,v]=parts[d.row.index];doc.setFillColor(...hex(types[t][1]));
     if(d.column.index===0)doc.circle(d.cell.x+3,d.cell.y+d.cell.height/2,1.1,'F');
     if(d.column.index===3&&total&&v)doc.rect(d.cell.x+4,d.cell.y+d.cell.height/2-1.1,Math.max(.6,(d.cell.width-8)*v/parts[0][2]),2.2,'F')}})+12;
  }
 }
 if(sections.rem){
  y=title('Terminy',y);
  if(!c.rem.length){put('Brak zapisanych terminów.',L,y+5,10,soft);y+=16}
  else y=table({startY:y,head:[['Nazwa','Termin','Pozostało']],body:c.rem.map(r=>[clean(r.title),...remText(r,c)]),columnStyles:{0:{cellWidth:70},2:{halign:'right'}},didParseCell:d=>{if(d.section==='head'&&d.column.index===2)d.cell.styles.halign='right'}})+12;
 }
 if(sections.hist){
  y=title('Historia wpisów',y);
  if(!entries.length){put('Brak wpisów w wybranym okresie.',L,y+5,10,soft);y+=16}
  else y=table({startY:y,showFoot:'lastPage',head:[['Data','Rodzaj','Opis','Przebieg','Koszt']],
   body:entries.map(e=>[dt(e.date),types[e.t][0],clean([e.title+(e.l?' ('+loc(e.l,e.l%1?String(e.l).split('.')[1].length:0)+' l)':''),e.until?'Ważne do '+dt(e.until,true):'',e.dane?.stan==='problem'?'Problem: '+(e.dane.prob||''):e.dane?.stan==='ok'?(e.t==='warn'?'Naprawione':'Wykonane'):'',sections.notes?e.note:''].filter(Boolean).join('\n')),e.km?loc(e.km)+' km':'–',money(e.cost)]),
   foot:[['Razem','','','',money(total)]],
   columnStyles:{0:{cellWidth:25},1:{cellWidth:22},3:{cellWidth:27,halign:'right'},4:{cellWidth:28,halign:'right',fontStyle:'bold'}},
   didParseCell:d=>{if(d.section!=='body'&&d.column.index>2)d.cell.styles.halign='right'}})+12;
 }
}
const pages=doc.getNumberOfPages();
for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor(...line);doc.setLineWidth(.3);doc.line(L,283,R,283);put('Wygenerowano '+dt(today,true),L,288,8,soft);put('Strona '+i+' z '+pages,R,288,8,soft,'normal',{align:'right'})}
return doc.output('blob')
};
