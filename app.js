(function(){
"use strict";
const EQUIP=[["barra-alta","Barra alta / dominadas"],["paralelas","Paralelas"],["barras-bajas","Barras bajas (remo)"],["fondos","Barras de fondos"],["espalderas","Espalderas"],["pasamanos","Pasamanos"],["anillas","Anillas"],["banco","Banco de abdominales"],["muscle-up","Barra muscle-up"],["caucho","Suelo de caucho"]];
const EXTRAS=[["luz","Iluminación nocturna"],["agua","Fuente de agua"],["sombra","Sombra o techado"],["gratis","Gratis 24 h"]];
const LABEL=Object.fromEntries(EQUIP.concat(EXTRAS));
const MAX_PHOTOS=3;
const MAP_STYLE="https://tiles.openfreemap.org/styles/liberty";

const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const panel=$("#panel");

/* =====================================================================
   Datos: Supabase (público) o modo demostración (solo este navegador)
   ===================================================================== */
const CFG=window.CONFIG||{};
const uuid=()=>crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)});

function SupabaseBackend(){
  const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey);
  const B={demo:false,me:null};
  B.init=async()=>{try{const {data}=await sb.auth.getSession();B.me=data.session?.user?.id||null}catch(e){}};
  // Cada visitante recibe una cuenta anónima la primera vez que guarda algo (no hace falta registrarse).
  async function ensureUser(){
    if(B.me)return B.me;
    const {data,error}=await sb.auth.signInAnonymously();
    if(error)throw Object.assign(new Error(error.message),{code:"auth"});
    B.me=data.user.id;return B.me;
  }
  const fromRow=r=>({nombre:r.nombre,ciudad:r.ciudad||"",pais:r.pais||"",lat:r.lat,lng:r.lng,equipamiento:r.equipamiento||[],extras:r.extras||[],
    descripcion:r.descripcion||"",fotos:r.fotos||[],creado:Date.parse(r.creado)||0,creadoPor:r.creado_por});
  B.loadParks=async()=>{
    const {data,error}=await sb.from("parques").select("*").order("creado",{ascending:false}).limit(10000);
    if(error)throw error;
    return new Map(data.map(r=>[r.id,fromRow(r)]));
  };
  B.loadRatings=async()=>{
    const {data,error}=await sb.from("valoraciones").select("parque,usuario,estrellas").limit(50000);
    if(error)throw error;return data;
  };
  B.addPark=async(d,blobs,progress)=>{
    const me=await ensureUser();const fotos=[];
    for(let i=0;i<blobs.length;i++){
      progress&&progress(i);
      const path=me+"/"+uuid()+".jpg";
      const {error}=await sb.storage.from("fotos").upload(path,blobs[i],{contentType:"image/jpeg",upsert:false});
      if(error)throw Object.assign(new Error(error.message),{code:"photo"});
      fotos.push(path);
    }
    const row={nombre:d.nombre,ciudad:d.ciudad,pais:d.pais,lat:d.lat,lng:d.lng,equipamiento:d.equipamiento,extras:d.extras,descripcion:d.descripcion,fotos};
    const {data,error}=await sb.from("parques").insert(row).select().single();
    if(error){if(fotos.length)sb.storage.from("fotos").remove(fotos);throw error}
    return [data.id,fromRow(data)];
  };
  B.deletePark=async(id,p)=>{
    const {error,count}=await sb.from("parques").delete({count:"exact"}).eq("id",id);
    if(error)throw error;if(!count)throw Object.assign(new Error("forbidden"),{code:"forbidden"});
    if(p.fotos&&p.fotos.length)sb.storage.from("fotos").remove(p.fotos);
  };
  B.rate=async(id,n)=>{
    const me=await ensureUser();
    const {error}=await sb.from("valoraciones").upsert({parque:id,usuario:me,estrellas:n},{onConflict:"parque,usuario"});
    if(error)throw error;
  };
  B.photoUrl=p=>sb.storage.from("fotos").getPublicUrl(p).data.publicUrl;
  return B;
}

function DemoBackend(){
  const K="mapa-calistenia-demo";
  const read=()=>{try{return JSON.parse(localStorage.getItem(K))||{parks:{},ratings:[]}}catch(e){return{parks:{},ratings:[]}}};
  const write=d=>{try{localStorage.setItem(K,JSON.stringify(d))}catch(e){throw Object.assign(new Error("full"),{code:"quota"})}};
  const B={demo:true,me:null};
  B.init=async()=>{B.me=localStorage.getItem(K+"-me");if(!B.me){B.me=uuid();try{localStorage.setItem(K+"-me",B.me)}catch(e){}}};
  B.loadParks=async()=>new Map(Object.entries(read().parks));
  B.loadRatings=async()=>read().ratings;
  B.addPark=async(d,blobs,progress)=>{
    const fotos=[];
    for(let i=0;i<blobs.length;i++){progress&&progress(i);fotos.push(await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(blobs[i])}))}
    const id=uuid(),p={...d,fotos,creado:Date.now(),creadoPor:B.me};
    const db=read();db.parks[id]=p;write(db);return [id,p];
  };
  B.deletePark=async id=>{const db=read();delete db.parks[id];db.ratings=db.ratings.filter(r=>r.parque!==id);write(db)};
  B.rate=async(id,n)=>{const db=read();db.ratings=db.ratings.filter(r=>!(r.parque===id&&r.usuario===B.me));db.ratings.push({parque:id,usuario:B.me,estrellas:n});write(db)};
  B.photoUrl=p=>p;
  return B;
}

const API=(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase)?SupabaseBackend():DemoBackend();

/* =====================================================================
   Estado
   ===================================================================== */
const S={parks:new Map(),ratings:[],loaded:false,error:null,view:"lista",sel:null,q:"",filters:new Set(),sort:"cerca",
  draft:null,myPos:null,geoMsg:""};

/* =====================================================================
   Mapa (MapLibre + teselas OpenStreetMap de OpenFreeMap)
   ===================================================================== */
const map=new maplibregl.Map({container:"map",style:MAP_STYLE,center:[-3.7,40.4],zoom:2,attributionControl:{compact:true},maxPitch:0,dragRotate:false});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({showCompass:false}),"top-right");
const geoCtl=new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true,timeout:15000},trackUserLocation:false,showUserLocation:true,fitBoundsOptions:{maxZoom:13}});
map.addControl(geoCtl,"top-right");
geoCtl.on("geolocate",e=>{S.myPos={lat:e.coords.latitude,lng:e.coords.longitude};if(S.view==="lista")renderList()});
map.addControl(new maplibregl.ScaleControl({unit:"metric"}),"bottom-left");
let mapReady=false;

function parksGeoJSON(){
  return{type:"FeatureCollection",features:[...S.parks.entries()].map(([id,p])=>({type:"Feature",geometry:{type:"Point",coordinates:[p.lng,p.lat]},properties:{id,nombre:p.nombre}}))};
}
map.on("load",()=>{
  map.addSource("parques",{type:"geojson",data:parksGeoJSON(),cluster:true,clusterMaxZoom:13,clusterRadius:45});
  map.addLayer({id:"clusters",type:"circle",source:"parques",filter:["has","point_count"],
    paint:{"circle-color":"#f2b705","circle-stroke-color":"#1d2329","circle-stroke-width":2,"circle-radius":["step",["get","point_count"],16,10,21,50,27]}});
  map.addLayer({id:"cluster-count",type:"symbol",source:"parques",filter:["has","point_count"],
    layout:{"text-field":["get","point_count_abbreviated"],"text-font":["Noto Sans Bold"],"text-size":13},paint:{"text-color":"#1d2329"}});
  map.addLayer({id:"parques-pt",type:"circle",source:"parques",filter:["!",["has","point_count"]],
    paint:{"circle-color":"#f2b705","circle-radius":9,"circle-stroke-color":"#1d2329","circle-stroke-width":2.5}});
  map.addLayer({id:"parques-sel",type:"circle",source:"parques",filter:["==",["get","id"],""],
    paint:{"circle-color":"#2f5d7c","circle-radius":12,"circle-stroke-color":"#ffffff","circle-stroke-width":3}});
  mapReady=true;syncMap();
});
const hoverPop=new maplibregl.Popup({closeButton:false,closeOnClick:false,offset:12});
map.on("mouseenter","parques-pt",e=>{map.getCanvas().style.cursor="pointer";const f=e.features[0];hoverPop.setLngLat(f.geometry.coordinates).setText(f.properties.nombre).addTo(map)});
map.on("mouseleave","parques-pt",()=>{map.getCanvas().style.cursor="";hoverPop.remove()});
map.on("mouseenter","clusters",()=>{map.getCanvas().style.cursor="pointer"});
map.on("mouseleave","clusters",()=>{map.getCanvas().style.cursor=""});
map.on("click","clusters",async e=>{
  if(S.view==="nuevo")return;
  const f=e.features[0];
  try{const z=await map.getSource("parques").getClusterExpansionZoom(f.properties.cluster_id);map.easeTo({center:f.geometry.coordinates,zoom:z})}catch(err){}
});
map.on("click","parques-pt",e=>{if(S.view==="nuevo")return;hoverPop.remove();openPark(e.features[0].properties.id)});
map.on("click",e=>{if(S.view==="nuevo")setDraft(e.lngLat.lat,e.lngLat.lng,false)});
map.on("moveend",()=>{if(S.view==="lista"&&S.sort==="cerca"&&!S.myPos&&document.activeElement?.id!=="q")renderList()});

function syncMap(){
  if(!mapReady)return;
  map.getSource("parques").setData(parksGeoJSON());
  map.setFilter("parques-sel",["==",["get","id"],S.view==="detalle"&&S.sel?S.sel:""]);
}

let draftMarker=null;
function setDraft(lat,lng,fly){
  lat=Math.max(-85,Math.min(85,lat));lng=((lng+540)%360)-180;
  S.draft={lat:+lat.toFixed(6),lng:+lng.toFixed(6)};
  if(!draftMarker){
    const el=document.createElement("div");el.className="draft-pin";el.innerHTML="<span></span>";el.setAttribute("aria-label","Ubicación del parque nuevo");
    draftMarker=new maplibregl.Marker({element:el,draggable:true,anchor:"bottom"}).setLngLat([lng,lat]).addTo(map);
    draftMarker.on("dragend",()=>{const ll=draftMarker.getLngLat();setDraft(ll.lat,ll.lng,false)});
  }else draftMarker.setLngLat([lng,lat]);
  if(fly)map.flyTo({center:[lng,lat],zoom:Math.max(map.getZoom(),17)});
  updateLocBox();reverseGeocode();
}
function clearDraft(){if(draftMarker){draftMarker.remove();draftMarker=null}}

/* Ciudad y país automáticos a partir del punto (Nominatim de OpenStreetMap, una petición por cambio). */
let revTimer=null;
function reverseGeocode(){
  clearTimeout(revTimer);
  revTimer=setTimeout(async()=>{
    const d=S.draft;if(!d)return;
    try{
      const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${d.lat}&lon=${d.lng}&zoom=14&accept-language=es`);
      const j=await r.json();const a=j.address||{};
      if(S.draft!==d)return;
      d.ciudad=a.city||a.town||a.village||a.municipality||a.suburb||"";d.pais=a.country||"";
      updateLocBox();
    }catch(e){}
  },700);
}

/* =====================================================================
   Utilidades
   ===================================================================== */
function km(a,b){const R=6371,r=Math.PI/180,dLa=(b.lat-a.lat)*r,dLo=(b.lng-a.lng)*r;const h=Math.sin(dLa/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function fmtKm(d){return d<1?Math.round(d*1000)+" m":d<100?d.toFixed(1)+" km":Math.round(d).toLocaleString("es")+" km"}
function rating(id){const r=S.ratings.filter(x=>x.parque===id);if(!r.length)return{avg:0,n:0,mine:0};const avg=r.reduce((s,x)=>s+(+x.estrellas||0),0)/r.length;const m=r.find(x=>x.usuario===API.me);return{avg,n:r.length,mine:m?+m.estrellas:0}}
function starStr(avg){const n=Math.round(avg);return "★".repeat(n)+"☆".repeat(5-n)}
function parseCoords(t){
  t=String(t||"").trim();if(!t)return null;
  const num="(-?\\d{1,3}(?:\\.\\d+)?)";
  const pats=[new RegExp("!3d"+num+"!4d"+num),new RegExp("@"+num+","+num),new RegExp("[?&](?:q|query|ll|destination|center)=(?:loc:)?"+num+"(?:,|%2C)\\s*"+num,"i"),new RegExp("mlat="+num+"&mlon="+num),new RegExp("#map=\\d+/"+num+"/"+num),new RegExp("^"+num+"\\s*[,; ]\\s*"+num+"$")];
  for(const re of pats){const m=t.match(re);if(m){const lat=+m[1],lng=+m[2];if(Math.abs(lat)<=90&&Math.abs(lng)<=180)return{lat,lng}}}
  const dms=t.match(/(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([EOW])/i);
  if(dms){const lat=(+dms[1]+dms[2]/60+dms[3]/3600)*(/S/i.test(dms[4])?-1:1);const lng=(+dms[5]+dms[6]/60+dms[7]/3600)*(/[OW]/i.test(dms[8])?-1:1);return{lat,lng}}
  return null;
}
async function compress(file,max){
  try{const bmp=await createImageBitmap(file,{imageOrientation:"from-image"});const s=Math.min(1,max/Math.max(bmp.width,bmp.height));
    const c=document.createElement("canvas");c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.82));if(b)return b}catch(e){}
  throw Object.assign(new Error("bad image"),{code:"format"});
}
async function copy(text,btn){try{await navigator.clipboard.writeText(text);flash(btn,"Copiado")}catch(e){flash(btn,"Selecciona y copia")}}
function flash(btn,msg){if(!btn)return;const o=btn.textContent;btn.textContent=msg;setTimeout(()=>btn.textContent=o,1600)}
function setHash(h){try{if(location.hash!==h)history.replaceState(null,"",h||location.pathname+location.search)}catch(e){}}

/* =====================================================================
   Vistas
   ===================================================================== */
function render(){
  $("#count").textContent=S.loaded?S.parks.size+(S.parks.size===1?" parque":" parques"):(S.error?"Sin conexión":"Cargando…");
  syncMap();
  if(S.view==="detalle")renderDetail();else if(S.view==="nuevo")renderNew();else renderList();
}
const demoBanner=()=>API.demo?`<div class="banner"><b>Modo demostración.</b> Esta web aún no está conectada a la base de datos pública: los parques que añadas se guardan solo en este navegador.</div>`:"";

function renderList(){
  if(S.view!=="lista")return;
  setHash("");
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  let arr=[...S.parks.entries()].map(([id,p])=>({id,p,d:km(ref,p),r:rating(id)}));
  const q=S.q.toLowerCase().trim();
  if(q)arr=arr.filter(x=>[x.p.nombre,x.p.ciudad,x.p.pais,x.p.descripcion].join(" ").toLowerCase().includes(q));
  if(S.filters.size)arr=arr.filter(x=>[...S.filters].every(f=>(x.p.equipamiento||[]).includes(f)||(x.p.extras||[]).includes(f)));
  if(S.sort==="cerca")arr.sort((a,b)=>a.d-b.d);else if(S.sort==="valorados")arr.sort((a,b)=>b.r.avg-a.r.avg||b.r.n-a.r.n);else arr.sort((a,b)=>(b.p.creado||0)-(a.p.creado||0));
  const chips=EQUIP.slice(0,8).concat(EXTRAS).map(([k,l])=>`<button type="button" class="chip" data-f="${k}" aria-pressed="${S.filters.has(k)}">${esc(l)}</button>`).join("");
  let body;
  if(S.error&&!S.loaded)body=`<div class="empty-state"><h3>No se pueden cargar los parques</h3><p class="note">${esc(S.error)}</p><button class="btn" type="button" data-act="retry">Reintentar</button></div>`;
  else if(!S.loaded)body=`<p class="muted">Cargando parques…</p>`;
  else if(!S.parks.size)body=`<div class="empty-state"><h3>Todavía no hay parques</h3><p class="note">Sé la primera persona en marcar uno. Pulsa <b>Añadir parque</b>, usa tu ubicación, toca el sitio en el mapa o pega un enlace de Google Maps, y sube hasta 3 fotos.</p><button class="btn primary" type="button" data-act="add">+ Añadir el primero</button></div>`;
  else if(!arr.length)body=`<p class="muted">Ningún parque coincide. Pulsa Intro para buscar “${esc(S.q)}” como lugar en el mapa.</p>`;
  else body=`<div class="list">${arr.slice(0,200).map(x=>{const ph=(x.p.fotos||[])[0];return `<button type="button" class="item" data-id="${esc(x.id)}">
      ${ph?`<img class="thumb" alt="" loading="lazy" src="${esc(API.photoUrl(ph))}">`:`<span class="thumb empty">—</span>`}
      <span class="item-body"><span class="item-name">${esc(x.p.nombre)}</span>
      <span class="item-meta"><span>${esc([x.p.ciudad,x.p.pais].filter(Boolean).join(", ")||"Sin ciudad")}</span>${S.sort==="cerca"?`<span class="mono">${fmtKm(x.d)}</span>`:""}</span>
      <span class="item-meta">${x.r.n?`<span class="stars">${starStr(x.r.avg)}</span><span>${x.r.avg.toFixed(1)} (${x.r.n})</span>`:`<span>Sin valoraciones</span>`}<span>${(x.p.equipamiento||[]).length} elementos</span></span></span></button>`}).join("")}</div>`;
  panel.innerHTML=`<div class="view">
    ${demoBanner()}
    <div class="search"><input type="search" id="q" placeholder="Buscar parque, ciudad o país" value="${esc(S.q)}" aria-label="Buscar parques" enterkeyhint="search"><button class="btn" type="button" id="near" title="Ordenar por cercanía a ti">📍 Cerca de mí</button></div>
    <div class="note" id="geoNote"${S.geoMsg?"":" hidden"}>${esc(S.geoMsg)}</div>
    <div class="chips" aria-label="Filtrar por equipamiento">${chips}</div>
    <div class="sortrow"><span class="muted">${S.loaded?arr.length+" de "+S.parks.size:""}</span>
      <label>Ordenar: <select id="sort"><option value="cerca"${S.sort==="cerca"?" selected":""}>${S.myPos?"Más cerca de ti":"Cerca del centro del mapa"}</option><option value="valorados"${S.sort==="valorados"?" selected":""}>Mejor valorados</option><option value="recientes"${S.sort==="recientes"?" selected":""}>Más recientes</option></select></label></div>
    ${body}</div>`;
  const qi=$("#q");
  qi.addEventListener("input",()=>{S.q=qi.value;const pos=qi.selectionStart;renderList();const n=$("#q");n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}});
  qi.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();goToPlace(qi.value)}});
  $("#near").addEventListener("click",nearMe);
  $("#sort").addEventListener("change",e=>{S.sort=e.target.value;renderList()});
  panel.querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.f;S.filters.has(k)?S.filters.delete(k):S.filters.add(k);renderList()}));
  panel.querySelectorAll(".item").forEach(b=>b.addEventListener("click",()=>openPark(b.dataset.id)));
  panel.querySelectorAll("img.thumb").forEach(i=>i.addEventListener("error",()=>{i.replaceWith(Object.assign(document.createElement("span"),{className:"thumb empty",textContent:"—"}))}));
  const a=panel.querySelector('[data-act="add"]');a&&a.addEventListener("click",startNew);
  const rt=panel.querySelector('[data-act="retry"]');rt&&rt.addEventListener("click",load);
}
function nearMe(){
  if(!navigator.geolocation){S.geoMsg="Este navegador no permite compartir la ubicación.";renderList();return}
  S.geoMsg="Buscando tu ubicación…";renderList();
  navigator.geolocation.getCurrentPosition(pos=>{
    S.myPos={lat:pos.coords.latitude,lng:pos.coords.longitude};S.sort="cerca";S.geoMsg="";
    map.flyTo({center:[S.myPos.lng,S.myPos.lat],zoom:13});renderList();
  },err=>{S.geoMsg=err&&err.code===1?"No has dado permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador para esta web.":"No se pudo obtener tu ubicación.";renderList()},
  {enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
async function goToPlace(text){
  text=String(text||"").trim();if(!text)return;
  const c=parseCoords(text);if(c){map.flyTo({center:[c.lng,c.lat],zoom:16});return}
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&q=${encodeURIComponent(text)}`);
    const j=await r.json();
    if(j&&j[0]){const b=j[0].boundingbox;map.fitBounds([[+b[2],+b[0]],[+b[3],+b[1]]],{maxZoom:15,padding:30})}
    else{S.geoMsg=`No encuentro “${text}” en el mapa.`;renderList();S.geoMsg=""}
  }catch(e){}
}

function openPark(id){
  if(!S.parks.has(id))return;
  S.view="detalle";S.sel=id;clearDraft();const p=S.parks.get(id);
  map.flyTo({center:[p.lng,p.lat],zoom:Math.max(map.getZoom(),15)});
  render();panel.scrollTop=0;
}
function backToList(){S.view="lista";S.sel=null;clearDraft();render()}

function renderDetail(){
  const id=S.sel,p=S.parks.get(id);
  if(!p){backToList();return}
  if(/^[A-Za-z0-9-]+$/.test(id))setHash("#p-"+id);
  const r=rating(id),fotos=p.fotos||[];
  const ll=`${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
  const gm=`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  const dir=`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const osm=`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`;
  const mine=p.creadoPor&&p.creadoPor===API.me;
  const dist=S.myPos?fmtKm(km(S.myPos,p)):"";
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← Todos los parques</button>
    <div><div class="eyebrow">${esc([p.ciudad,p.pais].filter(Boolean).join(" · ")||"Ubicación sin ciudad")}</div><h2>${esc(p.nombre)}</h2></div>
    ${fotos.length?`<div class="gallery" id="gal" tabindex="0" aria-label="Fotos del parque">${fotos.map((f,i)=>`<img src="${esc(API.photoUrl(f))}" alt="Foto ${i+1} de ${esc(p.nombre)}" loading="lazy">`).join("")}</div>
      ${fotos.length>1?`<div class="galnav"><button class="btn ghost" type="button" id="gprev" aria-label="Foto anterior">‹</button><span id="gidx">1 / ${fotos.length}</span><button class="btn ghost" type="button" id="gnext" aria-label="Foto siguiente">›</button></div>`:""}`
      :`<div class="gallery"><div class="ph">Este parque aún no tiene fotos</div></div>`}
    <div>${r.n?`<span class="stars">${starStr(r.avg)}</span> <b>${r.avg.toFixed(1)}</b> <span class="muted">(${r.n} ${r.n===1?"valoración":"valoraciones"})</span>`:`<span class="muted">Sin valoraciones todavía</span>`}</div>
    <div><h3>Tu valoración</h3><div class="rate" id="rate" role="group" aria-label="Valora de 1 a 5">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" class="${n<=r.mine?"on":""}" aria-label="${n} de 5">★</button>`).join("")}</div><div class="note" id="rmsg"></div></div>
    ${p.descripcion?`<p style="margin:0;white-space:pre-line">${esc(p.descripcion)}</p>`:""}
    <div><h3>Equipamiento</h3><div class="chips" style="margin-top:6px">${(p.equipamiento||[]).map(k=>`<span class="chip static">${esc(LABEL[k]||k)}</span>`).join("")||`<span class="muted">Sin indicar</span>`}</div></div>
    ${(p.extras||[]).length?`<div><h3>Servicios</h3><div class="chips" style="margin-top:6px">${p.extras.map(k=>`<span class="chip static">${esc(LABEL[k]||k)}</span>`).join("")}</div></div>`:""}
    <dl class="kv"><dt>Coordenadas</dt><dd class="mono">${ll}</dd>
      ${dist?`<dt>Distancia</dt><dd>${dist} de ti</dd>`:""}
      ${p.creado?`<dt>Añadido</dt><dd>${new Date(p.creado).toLocaleDateString("es",{day:"numeric",month:"long",year:"numeric"})}</dd>`:""}</dl>
    <div class="row">
      <a class="btn primary" href="${dir}" target="_blank" rel="noopener">Cómo llegar</a>
      <a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a>
      <a class="btn" href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>
      <button class="btn" type="button" id="copyll">Copiar coordenadas</button>
      <button class="btn" type="button" id="share">Compartir</button>
    </div>
    ${mine?`<div class="row" id="delrow"><button class="btn danger ghost" type="button" id="del">Borrar este parque</button></div>`:""}
  </div>`;
  $("#back").addEventListener("click",backToList);
  $("#copyll").addEventListener("click",e=>copy(ll,e.currentTarget));
  $("#share").addEventListener("click",async e=>{const url=location.href;try{if(navigator.share){await navigator.share({title:p.nombre,url});return}}catch(err){return}copy(url,e.currentTarget)});
  panel.querySelectorAll(".gallery img").forEach(i=>i.addEventListener("error",()=>{const d=document.createElement("div");d.className="ph";d.textContent="Esta foto no se puede mostrar";i.replaceWith(d)}));
  const gal=$("#gal");
  if(gal&&fotos.length>1){
    const go=d=>{const w=gal.clientWidth+8;const i=Math.round(gal.scrollLeft/w);const n=Math.max(0,Math.min(fotos.length-1,i+d));gal.scrollTo({left:n*w,behavior:"smooth"})};
    $("#gprev").addEventListener("click",()=>go(-1));$("#gnext").addEventListener("click",()=>go(1));
    gal.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){go(-1);e.preventDefault()}if(e.key==="ArrowRight"){go(1);e.preventDefault()}});
    gal.addEventListener("scroll",()=>{const i=Math.round(gal.scrollLeft/(gal.clientWidth+8));$("#gidx").textContent=(i+1)+" / "+fotos.length},{passive:true});
  }
  panel.querySelectorAll("#rate button").forEach(b=>b.addEventListener("click",()=>rate(id,+b.dataset.n)));
  const del=$("#del");
  if(del)del.addEventListener("click",()=>{
    const row=$("#delrow");row.innerHTML=`<span class="err" style="align-self:center">¿Borrar “${esc(p.nombre)}” para todo el mundo?</span><button class="btn danger" type="button" id="delok">Sí, borrar</button><button class="btn ghost" type="button" id="delno">Cancelar</button>`;
    $("#delno").addEventListener("click",renderDetail);
    $("#delok").addEventListener("click",async()=>{
      try{await API.deletePark(id,p);S.parks.delete(id);S.ratings=S.ratings.filter(x=>x.parque!==id);backToList()}
      catch(e){row.innerHTML=`<span class="err">No se pudo borrar el parque.</span>`}});
  });
}

async function rate(id,n){
  const msg=$("#rmsg");msg.textContent="Guardando…";
  try{
    await API.rate(id,n);
    S.ratings=S.ratings.filter(x=>!(x.parque===id&&x.usuario===API.me));S.ratings.push({parque:id,usuario:API.me,estrellas:n});
    if(S.view==="detalle"&&S.sel===id)renderDetail();
  }catch(e){msg.textContent="No se pudo guardar tu valoración. Inténtalo de nuevo."}
}

/* =====================================================================
   Alta de parque
   ===================================================================== */
let photoFiles=[];
function startNew(){S.view="nuevo";S.sel=null;S.draft=null;photoFiles=[];clearDraft();render();panel.scrollTop=0}
function renderNew(){
  setHash("");
  panel.innerHTML=`<form class="view" id="form" novalidate>
    <button class="back" type="button" id="back">← Cancelar</button>
    <div><div class="eyebrow">Nuevo parque</div><h2>Marca un parque</h2></div>
    ${demoBanner()}
    <div class="loc-box">
      <h3>1. Ubicación exacta</h3>
      <button class="btn primary" type="button" id="geoBtn">📍 Usar mi ubicación actual</button>
      <div class="note" id="geoMsg" hidden></div>
      <p class="note" style="margin:0">O toca el sitio en el mapa (con zoom verás las calles) y arrastra el pin verde para afinar. También puedes pegar un enlace de Google Maps o unas coordenadas.</p>
      <div class="search"><input type="text" id="paste" placeholder="Enlace de Google Maps o 40.4168, -3.7038" aria-label="Enlace o coordenadas"><button class="btn" type="button" id="pasteBtn">Usar</button></div>
      <div class="note err" id="pasteErr" hidden></div>
      <div class="loc-status" id="locStatus"></div>
    </div>
    <h3>2. Datos del parque</h3>
    <label class="f" for="nombre">Nombre<input type="text" id="nombre" maxlength="80" placeholder="Ej.: Street Workout Parque del Oeste" required></label>
    <div class="row" style="flex-wrap:nowrap">
      <label class="f" for="ciudad" style="flex:1;min-width:0">Ciudad o barrio<input type="text" id="ciudad" maxlength="80"></label>
      <label class="f" for="pais" style="flex:1;min-width:0">País<input type="text" id="pais" maxlength="60"></label>
    </div>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">Equipamiento</legend>
      <div class="checkgrid">${EQUIP.map(([k,l])=>`<label><input type="checkbox" name="eq" value="${k}">${esc(l)}</label>`).join("")}</div></fieldset>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">Servicios</legend>
      <div class="checkgrid">${EXTRAS.map(([k,l])=>`<label><input type="checkbox" name="ex" value="${k}">${esc(l)}</label>`).join("")}</div></fieldset>
    <label class="f" for="desc">Notas <span class="hint">Estado de las barras, horarios, cómo llegar…</span><textarea id="desc" maxlength="600"></textarea></label>
    <h3>3. Fotos (hasta ${MAX_PHOTOS})</h3>
    <div class="photos" id="photos"></div><input type="file" id="file" accept="image/*" multiple hidden>
    <p class="note" style="margin:0">Al publicar, el parque y sus fotos serán visibles para todo el mundo. No subas fotos en las que se reconozca a otras personas.</p>
    <div class="err" id="formErr" hidden></div>
    <button class="btn primary" type="submit" id="save">Guardar parque</button>
  </form>`;
  $("#back").addEventListener("click",backToList);
  const doPaste=()=>{const c=parseCoords($("#paste").value);const e=$("#pasteErr");
    if(c){e.hidden=true;setDraft(c.lat,c.lng,true)}
    else{e.hidden=false;e.textContent=/goo\.gl|maps\.app/.test($("#paste").value)?"Los enlaces cortos no incluyen las coordenadas. Ábrelo y copia la dirección completa del navegador, o mantén pulsado el punto en Google Maps y copia las coordenadas.":"No encuentro coordenadas. Prueba con algo como 40.4168, -3.7038."}};
  $("#geoBtn").addEventListener("click",useMyLocation);
  $("#pasteBtn").addEventListener("click",doPaste);
  $("#paste").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();doPaste()}});
  $("#paste").addEventListener("paste",()=>setTimeout(doPaste,0));
  ["ciudad","pais"].forEach(k=>$("#"+k).addEventListener("input",e=>{e.target.dataset.auto="0"}));
  $("#form").addEventListener("submit",e=>{e.preventDefault();save()});
  $("#file").addEventListener("change",e=>{addFiles(e.target.files);e.target.value=""});
  drawPhotos();updateLocBox();
}
function useMyLocation(){
  const btn=$("#geoBtn"),msg=$("#geoMsg");
  const show=(t,isErr)=>{msg.hidden=false;msg.className="note"+(isErr?" err":"");msg.textContent=t};
  const fallback="Alternativa: toca el sitio en el mapa o pega unas coordenadas abajo.";
  if(!navigator.geolocation){show("Este navegador no permite compartir la ubicación. "+fallback,true);return}
  btn.disabled=true;btn.textContent="Buscando tu ubicación…";
  const done=()=>{btn.disabled=false;btn.textContent="📍 Usar mi ubicación actual"};
  navigator.geolocation.getCurrentPosition(pos=>{
    done();const c=pos.coords;S.myPos={lat:c.latitude,lng:c.longitude};setDraft(c.latitude,c.longitude,true);
    show("Ubicación encontrada (precisión aprox. "+Math.round(c.accuracy)+" m). Arrastra el pin verde si hace falta afinar.",false);
  },err=>{
    done();
    show((err&&err.code===1?"No has dado permiso para usar tu ubicación. ":err&&err.code===3?"Tu ubicación ha tardado demasiado. ":"No se pudo obtener tu ubicación. ")+fallback,true);
  },{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
}
function updateLocBox(){
  const st=$("#locStatus");if(!st)return;
  const d=S.draft;
  if(!d){st.innerHTML=`<span class="dot"></span><span>Aún no has marcado el sitio</span>`;return}
  st.innerHTML=`<span class="dot ok"></span><span class="mono">${d.lat.toFixed(6)}, ${d.lng.toFixed(6)}</span>${d.pais?`<span class="muted">· ${esc([d.ciudad,d.pais].filter(Boolean).join(", "))}</span>`:""}`;
  for(const k of ["ciudad","pais"]){const el=$("#"+k);if(el&&d[k]&&(!el.value||el.dataset.auto==="1")){el.value=d[k];el.dataset.auto="1"}}
}
function addFiles(list){
  for(const f of list){if(photoFiles.length>=MAX_PHOTOS)break;if(!/^image\//.test(f.type))continue;photoFiles.push({file:f,url:URL.createObjectURL(f)})}
  drawPhotos();
}
function drawPhotos(){
  const box=$("#photos");if(!box)return;
  box.innerHTML="";
  for(let i=0;i<MAX_PHOTOS;i++){
    const pf=photoFiles[i];const d=document.createElement(pf?"div":"button");d.className="slot";
    if(pf){const im=document.createElement("img");im.src=pf.url;im.alt="Foto "+(i+1);d.appendChild(im);
      const x=document.createElement("button");x.type="button";x.className="x";x.textContent="×";x.setAttribute("aria-label","Quitar foto "+(i+1));
      x.addEventListener("click",()=>{URL.revokeObjectURL(pf.url);photoFiles.splice(i,1);drawPhotos()});d.appendChild(x)}
    else{d.type="button";d.textContent=i===photoFiles.length?"+ Añadir foto":"";d.addEventListener("click",()=>$("#file").click())}
    box.appendChild(d);
  }
}
async function save(){
  const err=$("#formErr"),btn=$("#save");err.hidden=true;
  const nombre=$("#nombre").value.trim();
  const fail=m=>{err.hidden=false;err.textContent=m;btn.disabled=false;btn.textContent="Guardar parque"};
  if(!S.draft)return fail("Marca la ubicación: usa tu ubicación, toca el mapa o pega unas coordenadas.");
  if(!nombre)return fail("Escribe un nombre para el parque.");
  btn.disabled=true;btn.textContent="Preparando fotos…";
  let blobs;
  try{blobs=[];for(const pf of photoFiles)blobs.push(await compress(pf.file,API.demo?900:1600))}
  catch(e){return fail("Una de las fotos no se puede leer. Usa JPG o PNG.")}
  const data={nombre,ciudad:$("#ciudad").value.trim(),pais:$("#pais").value.trim(),lat:S.draft.lat,lng:S.draft.lng,
    equipamiento:[...document.querySelectorAll('input[name=eq]:checked')].map(i=>i.value),
    extras:[...document.querySelectorAll('input[name=ex]:checked')].map(i=>i.value),
    descripcion:$("#desc").value.trim()};
  try{
    const [id,p]=await API.addPark(data,blobs,i=>{btn.textContent=`Subiendo foto ${i+1} de ${blobs.length}…`});
    photoFiles.forEach(p=>URL.revokeObjectURL(p.url));photoFiles=[];
    S.parks.set(id,p);S.draft=null;clearDraft();openPark(id);
  }catch(e){
    const c=e&&e.code;
    fail(c==="quota"?"El almacenamiento de este navegador está lleno (modo demostración). Prueba con menos fotos."
      :c==="photo"?"No se pudo subir una foto. Revisa la conexión e inténtalo de nuevo."
      :c==="auth"?"No se pudo iniciar la sesión anónima. Inténtalo de nuevo en un momento."
      :/limite|limit/i.test(e&&e.message||"")?"Has añadido muchos parques hoy. Inténtalo mañana."
      :"No se pudo guardar el parque. Inténtalo de nuevo.");
  }
}

$("#addBtn").addEventListener("click",startNew);

/* =====================================================================
   Carga inicial
   ===================================================================== */
let firstLoad=true;
async function load(){
  S.error=null;render();
  try{
    await API.init();
    const [parks,ratings]=await Promise.all([API.loadParks(),API.loadRatings()]);
    S.parks=parks;S.ratings=ratings;S.loaded=true;
  }catch(e){S.error="Revisa tu conexión e inténtalo de nuevo.";}
  if(firstLoad&&S.loaded){
    firstLoad=false;
    const h=(location.hash||"").match(/^#p-([A-Za-z0-9-]+)$/);
    if(h&&S.parks.has(h[1])){openPark(h[1]);return}
    if(S.parks.size){
      const b=new maplibregl.LngLatBounds();S.parks.forEach(p=>b.extend([p.lng,p.lat]));
      if(S.parks.size===1)map.jumpTo({center:b.getCenter(),zoom:14});else map.fitBounds(b,{padding:40,maxZoom:14,duration:0});
    }
  }
  if(S.view!=="nuevo")render();else{$("#count").textContent=S.parks.size+" parques";syncMap()}
}
load();
})();
