(function(){
"use strict";
const EQUIP=[["barra-alta","Barra alta / dominadas"],["paralelas","Paralelas"],["barras-bajas","Barras bajas (remo)"],["fondos","Barras de fondos"],["espalderas","Espalderas"],["pasamanos","Pasamanos"],["anillas","Anillas"],["banco","Banco de abdominales"],["muscle-up","Barra muscle-up"],["caucho","Suelo de caucho"]];
const EXTRAS=[["luz","Iluminación nocturna"],["agua","Fuente de agua"],["sombra","Sombra o techado"],["gratis","Gratis 24 h"]];
const LABEL=Object.fromEntries(EQUIP.concat(EXTRAS));
const TIPOS={comentario:"Comentario",danado:"Está dañado",cerrado:"Está cerrado"};
const MAX_PHOTOS=3;
const MAP_STYLE="https://tiles.openfreemap.org/styles/liberty";
const CACHE_KEY="mapa-calistenia-cache";

const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const panel=$("#panel");
const uuid=()=>crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)});
const fmtDate=t=>new Date(t).toLocaleDateString("es",{day:"numeric",month:"long",year:"numeric"});

/* =====================================================================
   Datos: Supabase (público) o modo demostración (solo este navegador)
   ===================================================================== */
const CFG=window.CONFIG||{};

function SupabaseBackend(){
  const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey);
  const B={demo:false,me:null,email:null,admin:false};
  B.init=async()=>{
    try{const {data}=await sb.auth.getSession();const u=data.session?.user;B.me=u?.id||null;B.email=u&&!u.is_anonymous?u.email:null}catch(e){}
    B.admin=false;
    if(B.email){try{const {data}=await sb.rpc("is_admin");B.admin=!!data}catch(e){}}
  };
  // Cada visitante recibe una cuenta anónima la primera vez que guarda algo (no hace falta registrarse).
  async function ensureUser(){
    if(B.me)return B.me;
    const {data,error}=await sb.auth.signInAnonymously();
    if(error)throw Object.assign(new Error(error.message),{code:"auth"});
    B.me=data.user.id;return B.me;
  }
  const fromRow=r=>({nombre:r.nombre,ciudad:r.ciudad||"",pais:r.pais||"",lat:r.lat,lng:r.lng,equipamiento:r.equipamiento||[],extras:r.extras||[],
    descripcion:r.descripcion||"",fotos:r.fotos||[],creado:Date.parse(r.creado)||0,creadoPor:r.creado_por,estado:r.estado||"aprobado"});
  const fromCom=r=>({id:r.id,parque:r.parque,usuario:r.usuario,tipo:r.tipo,texto:r.texto||"",creado:Date.parse(r.creado)||0,resuelto:!!r.resuelto});
  const chk=({data,error})=>{if(error)throw error;return data};
  B.loadParks=async()=>new Map(chk(await sb.from("parques").select("*").order("creado",{ascending:false}).limit(10000)).map(r=>[r.id,fromRow(r)]));
  B.loadRatings=async()=>chk(await sb.from("valoraciones").select("parque,usuario,estrellas").limit(50000));
  B.loadReports=async()=>chk(await sb.from("comentarios").select("*").neq("tipo","comentario").eq("resuelto",false).limit(5000)).map(fromCom);
  B.loadComments=async id=>chk(await sb.from("comentarios").select("*").eq("parque",id).order("creado",{ascending:false}).limit(200)).map(fromCom);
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
    if(p&&p.fotos&&p.fotos.length)sb.storage.from("fotos").remove(p.fotos);
  };
  B.rate=async(id,n)=>{const me=await ensureUser();chk(await sb.from("valoraciones").upsert({parque:id,usuario:me,estrellas:n},{onConflict:"parque,usuario"}))};
  B.addComment=async(id,tipo,texto)=>{await ensureUser();return fromCom(chk(await sb.from("comentarios").insert({parque:id,tipo,texto}).select().single()))};
  B.deleteComment=async cid=>{chk(await sb.from("comentarios").delete().eq("id",cid))};
  B.resolveComment=async cid=>{chk(await sb.from("comentarios").update({resuelto:true}).eq("id",cid))};
  B.approve=async id=>{chk(await sb.from("parques").update({estado:"aprobado"}).eq("id",id))};
  B.adminLogin=async email=>{
    const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}});
    if(error)throw error;
  };
  B.adminVerify=async(email,token)=>{const {error}=await sb.auth.verifyOtp({email,token,type:"email"});if(error)throw error};
  B.logout=async()=>{await sb.auth.signOut();B.me=null;B.email=null;B.admin=false};
  B.onAuth=cb=>sb.auth.onAuthStateChange((ev,session)=>{if(ev==="SIGNED_IN"&&session&&!session.user.is_anonymous)setTimeout(cb,0)});
  B.photoUrl=p=>sb.storage.from("fotos").getPublicUrl(p).data.publicUrl;
  return B;
}

function DemoBackend(){
  const K="mapa-calistenia-demo";
  const read=()=>{try{const d=JSON.parse(localStorage.getItem(K))||{};return{parks:d.parks||{},ratings:d.ratings||[],comments:d.comments||[]}}catch(e){return{parks:{},ratings:[],comments:[]}}};
  const write=d=>{try{localStorage.setItem(K,JSON.stringify(d))}catch(e){throw Object.assign(new Error("full"),{code:"quota"})}};
  const B={demo:true,me:null,email:null,admin:false};
  B.init=async()=>{B.me=localStorage.getItem(K+"-me");if(!B.me){B.me=uuid();try{localStorage.setItem(K+"-me",B.me)}catch(e){}}};
  B.loadParks=async()=>new Map(Object.entries(read().parks));
  B.loadRatings=async()=>read().ratings;
  B.loadReports=async()=>read().comments.filter(c=>c.tipo!=="comentario"&&!c.resuelto);
  B.loadComments=async id=>read().comments.filter(c=>c.parque===id).sort((a,b)=>b.creado-a.creado);
  B.addPark=async(d,blobs,progress)=>{
    const fotos=[];
    for(let i=0;i<blobs.length;i++){progress&&progress(i);fotos.push(await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(blobs[i])}))}
    const id=uuid(),p={...d,fotos,creado:Date.now(),creadoPor:B.me,estado:"aprobado"};
    const db=read();db.parks[id]=p;write(db);return [id,p];
  };
  B.deletePark=async id=>{const db=read();delete db.parks[id];db.ratings=db.ratings.filter(r=>r.parque!==id);db.comments=db.comments.filter(c=>c.parque!==id);write(db)};
  B.rate=async(id,n)=>{const db=read();db.ratings=db.ratings.filter(r=>!(r.parque===id&&r.usuario===B.me));db.ratings.push({parque:id,usuario:B.me,estrellas:n});write(db)};
  B.addComment=async(id,tipo,texto)=>{const c={id:uuid(),parque:id,usuario:B.me,tipo,texto,creado:Date.now(),resuelto:false};const db=read();db.comments.push(c);write(db);return c};
  B.deleteComment=async cid=>{const db=read();db.comments=db.comments.filter(c=>c.id!==cid);write(db)};
  B.resolveComment=async cid=>{const db=read();db.comments.forEach(c=>{if(c.id===cid)c.resuelto=true});write(db)};
  B.photoUrl=p=>p;
  return B;
}

const API=(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase)?SupabaseBackend():DemoBackend();

/* =====================================================================
   Rutinas sugeridas según el equipamiento
   ===================================================================== */
// eq: el ejercicio necesita alguno de estos elementos (null = suelo). n: niveles (1 principiante, 2 intermedio, 3 avanzado). d: dosis por nivel.
const EJ={
  empuje:[
    {t:"Fondos en paralelas",eq:["paralelas","fondos"],n:[2,3],d:[,"4 × 6-10","5 × 10-15 (o lastrados)"]},
    {t:"Fondos en anillas",eq:["anillas"],n:[3],d:[,,"4 × 6-10"]},
    {t:"Flexiones con pies en el banco",eq:["banco"],n:[2],d:[,"4 × 10-15"]},
    {t:"Flexiones de rodillas",eq:null,n:[1],d:["3 × 8-12"]},
    {t:"Flexiones",eq:null,n:[1,2,3],d:["3 × 5-10","4 × 15-20","4 × 25+"]},
  ],
  traccion:[
    {t:"Muscle-up",eq:["muscle-up","barra-alta"],n:[3],d:[,,"5 × 2-5"]},
    {t:"Dominadas",eq:["barra-alta","muscle-up"],n:[2,3],d:[,"4 × 5-8","5 × 10-15"]},
    {t:"Negativas de dominada",eq:["barra-alta","muscle-up"],n:[1],d:["3 × 4-6 (bajando en 5 s)"]},
    {t:"Remo australiano en barra baja",eq:["barras-bajas"],n:[1,2],d:["3 × 8-12","4 × 12-15 (pies elevados)"]},
    {t:"Remo en anillas",eq:["anillas"],n:[1,2],d:["3 × 8-12","4 × 12-15"]},
    {t:"Recorrer el pasamanos ida y vuelta",eq:["pasamanos"],n:[1,2,3],d:["3 vueltas","4 vueltas sin parar","5 vueltas saltando un travesaño"]},
    {t:"Colgarse de la barra (agarre activo)",eq:["barra-alta","muscle-up","espalderas"],n:[1],d:["3 × 20-30 s"]},
  ],
  piernas:[
    {t:"Sentadilla búlgara (pie atrás en el banco)",eq:["banco"],n:[2,3],d:[,"3 × 8-10 por pierna","4 × 12-15 por pierna"]},
    {t:"Pistol squat (sentadilla a una pierna)",eq:null,n:[3],d:[,,"4 × 4-8 por pierna"]},
    {t:"Sentadillas",eq:null,n:[1,2],d:["3 × 12-15","4 × 20-25"]},
    {t:"Zancadas alternas",eq:null,n:[1,2,3],d:["3 × 8 por pierna","4 × 12 por pierna","4 × 15 por pierna con salto"]},
  ],
  core:[
    {t:"Toes to bar",eq:["barra-alta","muscle-up"],n:[3],d:[,,"4 × 8-12"]},
    {t:"L-sit en paralelas",eq:["paralelas"],n:[3],d:[,,"4 × 10-20 s"]},
    {t:"Elevaciones de piernas colgado",eq:["barra-alta","espalderas","muscle-up"],n:[2],d:[,"3 × 8-12"]},
    {t:"Elevaciones de rodillas en paralelas",eq:["paralelas","fondos"],n:[1,2],d:["3 × 8-10","4 × 12-15"]},
    {t:"Crunch en banco de abdominales",eq:["banco"],n:[1,2],d:["3 × 12-15","4 × 20"]},
    {t:"Plancha",eq:null,n:[1,2,3],d:["3 × 30 s","3 × 60 s","3 × 90 s"]},
  ],
};
function rutinas(equip){
  const has=e=>!e||e.some(k=>equip.includes(k));
  const sinTraccion=!EJ.traccion.some(x=>has(x.eq));
  const niveles=[[1,"Principiante","3 vueltas al circuito, 60-90 s de descanso entre ejercicios"],[2,"Intermedio","4 vueltas, 60 s de descanso"],[3,"Avanzado","5 vueltas, 45-60 s de descanso"]];
  return niveles.map(([n,nombre,nota])=>{
    const ej=[];
    for(const cat of ["empuje","traccion","piernas","core"]){
      // el orden de EJ ya prioriza lo que aprovecha el equipamiento del parque
      EJ[cat].filter(x=>x.n.includes(n)&&has(x.eq)).slice(0,cat==="traccion"?2:1).forEach(x=>ej.push({t:x.t,d:x.d[n-1]}));
    }
    if(sinTraccion)ej.push({t:"Superman en el suelo (espalda)",d:["3 × 10","4 × 15","4 × 20 con pausa"][n-1]});
    return{nombre,nota,ej,sinTraccion};
  });
}

/* =====================================================================
   Estado
   ===================================================================== */
const S={parks:new Map(),ratings:[],reports:[],comments:{},loaded:false,offline:false,error:null,view:"lista",sel:null,q:"",filters:new Set(),minStars:0,sort:"cerca",
  draft:null,myPos:null,geoMsg:"",tab:"info"};

/* =====================================================================
   Mapa (MapLibre + teselas OpenStreetMap de OpenFreeMap)
   ===================================================================== */
const map=new maplibregl.Map({container:"map",style:MAP_STYLE,center:[-70.65,-33.45],zoom:3,attributionControl:{compact:true},maxPitch:0,dragRotate:false});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({showCompass:false}),"top-right");
const geoCtl=new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true,timeout:15000},trackUserLocation:false,showUserLocation:true,fitBoundsOptions:{maxZoom:13}});
map.addControl(geoCtl,"top-right");
geoCtl.on("geolocate",e=>{S.myPos={lat:e.coords.latitude,lng:e.coords.longitude};if(S.view==="lista")renderList()});
map.addControl(new maplibregl.ScaleControl({unit:"metric"}),"bottom-left");
let mapReady=false;

function parksGeoJSON(){
  return{type:"FeatureCollection",features:[...S.parks.entries()].map(([id,p])=>({type:"Feature",geometry:{type:"Point",coordinates:[p.lng,p.lat]},properties:{id,nombre:p.nombre,pend:p.estado==="pendiente"?1:0}}))};
}
map.on("load",()=>{
  map.addSource("parques",{type:"geojson",data:parksGeoJSON(),cluster:true,clusterMaxZoom:13,clusterRadius:45});
  map.addLayer({id:"clusters",type:"circle",source:"parques",filter:["has","point_count"],
    paint:{"circle-color":"#f2b705","circle-stroke-color":"#1d2329","circle-stroke-width":2,"circle-radius":["step",["get","point_count"],16,10,21,50,27]}});
  map.addLayer({id:"cluster-count",type:"symbol",source:"parques",filter:["has","point_count"],
    layout:{"text-field":["get","point_count_abbreviated"],"text-font":["Noto Sans Bold"],"text-size":13},paint:{"text-color":"#1d2329"}});
  map.addLayer({id:"parques-pt",type:"circle",source:"parques",filter:["!",["has","point_count"]],
    paint:{"circle-color":["case",["==",["get","pend"],1],"#9aa6ae","#f2b705"],"circle-radius":9,"circle-stroke-color":"#1d2329","circle-stroke-width":2.5}});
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
function alertsFor(id){return S.reports.filter(r=>r.parque===id&&!r.resuelto)}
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
async function copy(text,btn){try{await navigator.clipboard.writeText(text);flash(btn,"Enlace copiado")}catch(e){flash(btn,"Selecciona y copia")}}
function flash(btn,msg){if(!btn)return;const o=btn.textContent;btn.textContent=msg;setTimeout(()=>btn.textContent=o,1600)}
function setHash(h){try{if(location.hash!==h)history.replaceState(null,"",h||location.pathname+location.search)}catch(e){}}
const parkUrl=id=>location.origin+location.pathname+"#p-"+id;

/* =====================================================================
   Vistas
   ===================================================================== */
function render(){
  $("#count").textContent=S.loaded?S.parks.size+(S.parks.size===1?" parque":" parques"):(S.error?"Sin conexión":"Cargando…");
  const pend=[...S.parks.values()].filter(p=>p.estado==="pendiente").length+S.reports.length;
  const ab=$("#adminBtn");ab.hidden=!API.admin;ab.textContent="Moderar"+(pend?" ("+pend+")":"");
  syncMap();
  if(S.view==="detalle")renderDetail();else if(S.view==="nuevo")renderNew();else if(S.view==="admin")renderAdmin();else renderList();
}
const demoBanner=()=>API.demo?`<div class="banner"><b>Modo demostración.</b> Esta web aún no está conectada a la base de datos pública: los parques que añadas se guardan solo en este navegador.</div>`:"";
const offlineBanner=()=>S.offline?`<div class="banner">Sin conexión: estás viendo los últimos parques guardados en este dispositivo.</div>`:"";

function renderList(){
  if(S.view!=="lista")return;
  setHash("");
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  let arr=[...S.parks.entries()].map(([id,p])=>({id,p,d:km(ref,p),r:rating(id),a:alertsFor(id)}));
  const q=S.q.toLowerCase().trim();
  if(q)arr=arr.filter(x=>[x.p.nombre,x.p.ciudad,x.p.pais,x.p.descripcion].join(" ").toLowerCase().includes(q));
  if(S.filters.size)arr=arr.filter(x=>[...S.filters].every(f=>(x.p.equipamiento||[]).includes(f)||(x.p.extras||[]).includes(f)));
  if(S.minStars)arr=arr.filter(x=>x.r.n&&x.r.avg>=S.minStars);
  if(S.sort==="cerca")arr.sort((a,b)=>a.d-b.d);else if(S.sort==="valorados")arr.sort((a,b)=>b.r.avg-a.r.avg||b.r.n-a.r.n);else arr.sort((a,b)=>(b.p.creado||0)-(a.p.creado||0));
  const chip=([k,l])=>`<button type="button" class="chip" data-f="${k}" aria-pressed="${S.filters.has(k)}">${esc(l)}</button>`;
  const nf=S.filters.size+(S.minStars?1:0);
  let body;
  if(S.error&&!S.loaded)body=`<div class="empty-state"><h3>No se pueden cargar los parques</h3><p class="note">${esc(S.error)}</p><button class="btn" type="button" data-act="retry">Reintentar</button></div>`;
  else if(!S.loaded)body=`<p class="muted">Cargando parques…</p>`;
  else if(!S.parks.size)body=`<div class="empty-state"><h3>Todavía no hay parques</h3><p class="note">Sé la primera persona en marcar uno. Pulsa <b>Añadir parque</b>, usa tu ubicación, toca el sitio en el mapa o pega un enlace de Google Maps, y sube hasta 3 fotos.</p><button class="btn primary" type="button" data-act="add">+ Añadir el primero</button></div>`;
  else if(!arr.length)body=`<p class="muted">Ningún parque coincide.${q?` Pulsa Intro para buscar “${esc(S.q)}” como lugar en el mapa.`:""}</p>`;
  else body=`<div class="list">${arr.slice(0,200).map(x=>{const ph=(x.p.fotos||[])[0];return `<button type="button" class="item" data-id="${esc(x.id)}">
      ${ph?`<img class="thumb" alt="" loading="lazy" src="${esc(API.photoUrl(ph))}">`:`<span class="thumb empty">—</span>`}
      <span class="item-body"><span class="item-name">${esc(x.p.nombre)}</span>
      ${x.p.estado==="pendiente"?`<span class="tag">Pendiente de revisión</span>`:""}
      ${x.a.length?`<span class="tag warn">⚠ ${esc(TIPOS[x.a[0].tipo])}</span>`:""}
      <span class="item-meta"><span>${esc([x.p.ciudad,x.p.pais].filter(Boolean).join(", ")||"Sin ciudad")}</span>${S.sort==="cerca"?`<span class="mono">${fmtKm(x.d)}</span>`:""}</span>
      <span class="item-meta">${x.r.n?`<span class="stars">${starStr(x.r.avg)}</span><span>${x.r.avg.toFixed(1)} (${x.r.n})</span>`:`<span>Sin valoraciones</span>`}<span>${(x.p.equipamiento||[]).length} elementos</span></span></span></button>`}).join("")}</div>`;
  panel.innerHTML=`<div class="view">
    ${demoBanner()}${offlineBanner()}
    <div class="search"><input type="search" id="q" placeholder="Buscar parque, ciudad o país" value="${esc(S.q)}" aria-label="Buscar parques" enterkeyhint="search"><button class="btn" type="button" id="near" title="Ordenar por cercanía a ti">📍 Cerca de mí</button></div>
    <div class="note" id="geoNote"${S.geoMsg?"":" hidden"}>${esc(S.geoMsg)}</div>
    <details class="filters" id="filters"${nf||S.filtersOpen?" open":""}><summary>Filtros${nf?` (${nf})`:""}</summary>
      <div class="fgroup"><span class="flabel">Valoración mínima</span>
        <div class="chips">${[[0,"Cualquiera"],[3,"★ 3+"],[4,"★ 4+"],[4.5,"★ 4,5+"]].map(([v,l])=>`<button type="button" class="chip" data-stars="${v}" aria-pressed="${S.minStars===v}">${l}</button>`).join("")}</div></div>
      <div class="fgroup"><span class="flabel">Equipamiento</span><div class="chips">${EQUIP.map(chip).join("")}</div></div>
      <div class="fgroup"><span class="flabel">Servicios</span><div class="chips">${EXTRAS.map(chip).join("")}</div></div>
      ${nf?`<button type="button" class="back" id="clearF">Quitar filtros</button>`:""}
    </details>
    <div class="sortrow"><span class="muted">${S.loaded?arr.length+" de "+S.parks.size:""}</span>
      <label>Ordenar: <select id="sort"><option value="cerca"${S.sort==="cerca"?" selected":""}>${S.myPos?"Más cerca de ti":"Cerca del centro del mapa"}</option><option value="valorados"${S.sort==="valorados"?" selected":""}>Mejor valorados</option><option value="recientes"${S.sort==="recientes"?" selected":""}>Más recientes</option></select></label></div>
    ${body}
    ${API.demo||API.admin?"":`<p class="note foot"><a href="#admin" id="adminLink">Acceso de moderación</a></p>`}
    </div>`;
  const qi=$("#q");
  qi.addEventListener("input",()=>{S.q=qi.value;const pos=qi.selectionStart;renderList();const n=$("#q");n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}});
  qi.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();goToPlace(qi.value)}});
  $("#near").addEventListener("click",nearMe);
  $("#filters").addEventListener("toggle",e=>{S.filtersOpen=e.target.open});
  $("#sort").addEventListener("change",e=>{S.sort=e.target.value;renderList()});
  panel.querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.f;S.filters.has(k)?S.filters.delete(k):S.filters.add(k);renderList()}));
  panel.querySelectorAll("[data-stars]").forEach(b=>b.addEventListener("click",()=>{S.minStars=+b.dataset.stars;renderList()}));
  const cf=$("#clearF");cf&&cf.addEventListener("click",()=>{S.filters.clear();S.minStars=0;renderList()});
  panel.querySelectorAll(".item").forEach(b=>b.addEventListener("click",()=>openPark(b.dataset.id)));
  panel.querySelectorAll("img.thumb").forEach(i=>i.addEventListener("error",()=>{i.replaceWith(Object.assign(document.createElement("span"),{className:"thumb empty",textContent:"—"}))}));
  const a=panel.querySelector('[data-act="add"]');a&&a.addEventListener("click",startNew);
  const rt=panel.querySelector('[data-act="retry"]');rt&&rt.addEventListener("click",load);
  const al=$("#adminLink");al&&al.addEventListener("click",e=>{e.preventDefault();openAdmin()});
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
  S.view="detalle";S.sel=id;S.tab="info";clearDraft();const p=S.parks.get(id);
  map.flyTo({center:[p.lng,p.lat],zoom:Math.max(map.getZoom(),15)});
  render();panel.scrollTop=0;loadComments(id);
}
function backToList(){S.view="lista";S.sel=null;clearDraft();render()}
async function loadComments(id){
  try{S.comments[id]=await API.loadComments(id)}catch(e){S.comments[id]=S.comments[id]||[]}
  if(S.view==="detalle"&&S.sel===id)renderDetail();
}

function renderDetail(){
  const id=S.sel,p=S.parks.get(id);
  if(!p){backToList();return}
  if(/^[A-Za-z0-9-]+$/.test(id))setHash("#p-"+id);
  const r=rating(id),fotos=p.fotos||[],alerts=alertsFor(id);
  const ll=`${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
  const gm=`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  const dir=`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const osm=`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`;
  const mine=p.creadoPor&&p.creadoPor===API.me;
  const dist=S.myPos?fmtKm(km(S.myPos,p)):"";
  const coms=S.comments[id];
  const tabs=[["info","Ficha"],["rutinas","Rutinas"],["comentarios","Comentarios"+(coms&&coms.length?" ("+coms.length+")":"")]];
  let tabBody="";
  if(S.tab==="rutinas"){
    const rs=rutinas(p.equipamiento||[]);
    tabBody=`<p class="note" style="margin:0">Circuitos pensados para el equipamiento de este parque. Calienta 5-10 minutos antes y ajusta las repeticiones a tu nivel.</p>
      ${rs[0].sinTraccion?`<div class="banner">Este parque no tiene marcada ninguna barra para dominadas o remo, así que las rutinas usan sobre todo ejercicios de suelo.</div>`:""}
      ${rs.map(x=>`<div class="routine"><h3>${esc(x.nombre)}</h3><p class="note">${esc(x.nota)}</p><ol>${x.ej.map(e=>`<li><span>${esc(e.t)}</span><span class="mono">${esc(e.d)}</span></li>`).join("")}</ol></div>`).join("")}`;
  }else if(S.tab==="comentarios"){
    tabBody=`<form id="comForm" class="comform">
        <label class="f" for="comTipo">¿Qué quieres contar?<select id="comTipo"><option value="comentario">Un comentario</option><option value="danado">Avisar: algo está dañado</option><option value="cerrado">Avisar: el parque está cerrado</option></select></label>
        <textarea id="comTexto" maxlength="500" placeholder="Ej.: la barra alta está suelta, mejor ir por la mañana, hay mucha sombra…" aria-label="Texto del comentario"></textarea>
        <div class="row" style="align-items:center"><button class="btn primary" type="submit" id="comSend">Publicar</button><span class="note" id="comMsg"></span></div>
      </form>
      ${!coms?`<p class="muted">Cargando comentarios…</p>`:!coms.length?`<p class="muted">Todavía no hay comentarios.</p>`:
      `<div class="comments">${coms.map(c=>`<div class="comment${c.tipo!=="comentario"&&!c.resuelto?" alert":""}">
        <div class="cmeta">${c.tipo!=="comentario"?`<b>${c.resuelto?"✓ Resuelto · ":"⚠ "}${esc(TIPOS[c.tipo])}</b> · `:""}${fmtDate(c.creado)}</div>
        ${c.texto?`<p>${esc(c.texto)}</p>`:""}
        <div class="row">${c.usuario===API.me||API.admin?`<button class="back small" type="button" data-delc="${esc(c.id)}">Borrar</button>`:""}
        ${API.admin&&c.tipo!=="comentario"&&!c.resuelto?`<button class="back small" type="button" data-resc="${esc(c.id)}">Marcar resuelto</button>`:""}</div>
      </div>`).join("")}</div>`}`;
  }else{
    tabBody=`
    <div><h3>Tu valoración</h3><div class="rate" id="rate" role="group" aria-label="Valora de 1 a 5">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" class="${n<=r.mine?"on":""}" aria-label="${n} de 5">★</button>`).join("")}</div><div class="note" id="rmsg"></div></div>
    ${p.descripcion?`<p style="margin:0;white-space:pre-line">${esc(p.descripcion)}</p>`:""}
    <div><h3>Equipamiento</h3><div class="chips" style="margin-top:6px">${(p.equipamiento||[]).map(k=>`<span class="chip static">${esc(LABEL[k]||k)}</span>`).join("")||`<span class="muted">Sin indicar</span>`}</div></div>
    ${(p.extras||[]).length?`<div><h3>Servicios</h3><div class="chips" style="margin-top:6px">${p.extras.map(k=>`<span class="chip static">${esc(LABEL[k]||k)}</span>`).join("")}</div></div>`:""}
    <dl class="kv"><dt>Coordenadas</dt><dd class="mono">${ll}</dd>
      ${dist?`<dt>Distancia</dt><dd>${dist} de ti</dd>`:""}
      ${p.creado?`<dt>Añadido</dt><dd>${fmtDate(p.creado)}</dd>`:""}</dl>
    <div class="row">
      <a class="btn primary" href="${dir}" target="_blank" rel="noopener">Cómo llegar</a>
      <a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a>
      <a class="btn" href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>
      <button class="btn" type="button" id="copyll">Copiar coordenadas</button>
    </div>
    ${(mine||API.admin)?`<div class="row" id="delrow"><button class="btn danger ghost" type="button" id="del">Borrar este parque</button></div>`:""}`;
  }
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← Todos los parques</button>
    <div><div class="eyebrow">${esc([p.ciudad,p.pais].filter(Boolean).join(" · ")||"Ubicación sin ciudad")}</div><h2>${esc(p.nombre)}</h2></div>
    ${p.estado==="pendiente"?`<div class="banner">${API.admin?"Este parque está pendiente de tu aprobación.":"Pendiente de revisión: solo tú lo ves hasta que se apruebe."}${API.admin?` <button class="btn primary" type="button" id="approve">Aprobar</button>`:""}</div>`:""}
    ${alerts.length?`<div class="banner warn">⚠ ${alerts.length===1?"Alguien ha avisado":alerts.length+" personas han avisado"} de que ${alerts.some(a=>a.tipo==="cerrado")?"el parque está cerrado":"algo está dañado"}. <a href="#" id="seeAlerts">Ver avisos</a></div>`:""}
    ${fotos.length?`<div class="gallery" id="gal" tabindex="0" aria-label="Fotos del parque">${fotos.map((f,i)=>`<img src="${esc(API.photoUrl(f))}" alt="Foto ${i+1} de ${esc(p.nombre)}" loading="lazy">`).join("")}</div>
      ${fotos.length>1?`<div class="galnav"><button class="btn ghost" type="button" id="gprev" aria-label="Foto anterior">‹</button><span id="gidx">1 / ${fotos.length}</span><button class="btn ghost" type="button" id="gnext" aria-label="Foto siguiente">›</button></div>`:""}`
      :`<div class="gallery"><div class="ph">Este parque aún no tiene fotos</div></div>`}
    <div class="row" style="align-items:center;justify-content:space-between">
      <span>${r.n?`<span class="stars">${starStr(r.avg)}</span> <b>${r.avg.toFixed(1)}</b> <span class="muted">(${r.n} ${r.n===1?"valoración":"valoraciones"})</span>`:`<span class="muted">Sin valoraciones todavía</span>`}</span>
      <button class="btn" type="button" id="share">🔗 Compartir</button>
    </div>
    <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${S.tab===k}">${esc(l)}</button>`).join("")}</div>
    ${tabBody}
  </div>`;
  $("#back").addEventListener("click",backToList);
  panel.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{S.tab=b.dataset.tab;renderDetail()}));
  const sa=$("#seeAlerts");sa&&sa.addEventListener("click",e=>{e.preventDefault();S.tab="comentarios";renderDetail()});
  const ap=$("#approve");ap&&ap.addEventListener("click",()=>approve(id,ap));
  $("#share").addEventListener("click",async e=>{const btn=e.currentTarget,url=parkUrl(id);
    if(navigator.share){try{await navigator.share({title:p.nombre+" · Mapa Calistenia",text:"Parque de calistenia: "+p.nombre,url});return}catch(err){if(err&&err.name==="AbortError")return}}
    copy(url,btn)});
  panel.querySelectorAll(".gallery img").forEach(i=>i.addEventListener("error",()=>{const d=document.createElement("div");d.className="ph";d.textContent="Esta foto no se puede mostrar";i.replaceWith(d)}));
  const gal=$("#gal");
  if(gal&&fotos.length>1){
    const go=d=>{const w=gal.clientWidth+8;const i=Math.round(gal.scrollLeft/w);const n=Math.max(0,Math.min(fotos.length-1,i+d));gal.scrollTo({left:n*w,behavior:"smooth"})};
    $("#gprev").addEventListener("click",()=>go(-1));$("#gnext").addEventListener("click",()=>go(1));
    gal.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){go(-1);e.preventDefault()}if(e.key==="ArrowRight"){go(1);e.preventDefault()}});
    gal.addEventListener("scroll",()=>{const i=Math.round(gal.scrollLeft/(gal.clientWidth+8));$("#gidx").textContent=(i+1)+" / "+fotos.length},{passive:true});
  }
  if(S.tab==="info"){
    $("#copyll").addEventListener("click",e=>copy(ll,e.currentTarget));
    panel.querySelectorAll("#rate button").forEach(b=>b.addEventListener("click",()=>rate(id,+b.dataset.n)));
    const del=$("#del");
    if(del)del.addEventListener("click",()=>{
      const row=$("#delrow");row.innerHTML=`<span class="err" style="align-self:center">¿Borrar “${esc(p.nombre)}” para todo el mundo?</span><button class="btn danger" type="button" id="delok">Sí, borrar</button><button class="btn ghost" type="button" id="delno">Cancelar</button>`;
      $("#delno").addEventListener("click",renderDetail);
      $("#delok").addEventListener("click",async()=>{
        try{await API.deletePark(id,p);S.parks.delete(id);S.ratings=S.ratings.filter(x=>x.parque!==id);S.reports=S.reports.filter(x=>x.parque!==id);saveCache();backToList()}
        catch(e){row.innerHTML=`<span class="err">No se pudo borrar el parque.</span>`}});
    });
  }
  if(S.tab==="comentarios"){
    $("#comForm").addEventListener("submit",async e=>{
      e.preventDefault();
      const tipo=$("#comTipo").value,texto=$("#comTexto").value.trim(),msg=$("#comMsg"),btn=$("#comSend");
      if(tipo==="comentario"&&!texto){msg.textContent="Escribe algo antes de publicar.";return}
      btn.disabled=true;msg.textContent="Publicando…";
      try{const c=await API.addComment(id,tipo,texto);(S.comments[id]=S.comments[id]||[]).unshift(c);if(tipo!=="comentario")S.reports.push(c);saveCache();render()}
      catch(err){btn.disabled=false;msg.textContent=/limit/i.test(err&&err.message||"")?"Has publicado muchos comentarios hoy. Inténtalo mañana.":"No se pudo publicar. Revisa la conexión."}
    });
    panel.querySelectorAll("[data-delc]").forEach(b=>b.addEventListener("click",async()=>{
      const cid=b.dataset.delc;try{await API.deleteComment(cid);S.comments[id]=(S.comments[id]||[]).filter(c=>c.id!==cid);S.reports=S.reports.filter(c=>c.id!==cid);render()}catch(e){flash(b,"No se pudo borrar")}}));
    panel.querySelectorAll("[data-resc]").forEach(b=>b.addEventListener("click",()=>resolveReport(b.dataset.resc,b)));
  }
}

async function rate(id,n){
  const msg=$("#rmsg");msg.textContent="Guardando…";
  try{
    await API.rate(id,n);
    S.ratings=S.ratings.filter(x=>!(x.parque===id&&x.usuario===API.me));S.ratings.push({parque:id,usuario:API.me,estrellas:n});
    saveCache();if(S.view==="detalle"&&S.sel===id)renderDetail();
  }catch(e){msg.textContent="No se pudo guardar tu valoración. Inténtalo de nuevo."}
}
async function approve(id,btn){
  try{await API.approve(id);const p=S.parks.get(id);if(p)p.estado="aprobado";saveCache();render()}catch(e){flash(btn,"No se pudo aprobar")}
}
async function resolveReport(cid,btn){
  try{await API.resolveComment(cid);S.reports=S.reports.filter(c=>c.id!==cid);Object.values(S.comments).forEach(l=>l.forEach(c=>{if(c.id===cid)c.resuelto=true}));saveCache();render()}
  catch(e){flash(btn,"No se pudo marcar")}
}

/* =====================================================================
   Moderación (solo cuentas de administración)
   ===================================================================== */
function openAdmin(){S.view="admin";S.sel=null;clearDraft();render();panel.scrollTop=0}
function renderAdmin(){
  setHash("#admin");
  if(API.demo){panel.innerHTML=`<div class="view"><button class="back" type="button" id="back">← Volver</button><h2>Moderación</h2><div class="banner">La moderación se activa cuando la web está conectada a Supabase.</div></div>`;$("#back").addEventListener("click",backToList);return}
  if(!API.admin){
    panel.innerHTML=`<form class="view" id="loginForm">
      <button class="back" type="button" id="back">← Volver</button>
      <div><div class="eyebrow">Solo administración</div><h2>Entrar a moderar</h2></div>
      ${API.email?`<div class="banner">Has entrado como ${esc(API.email)}, pero esa cuenta no es de administración.</div>`:""}
      <label class="f" for="email">Tu email<input type="text" inputmode="email" autocomplete="email" id="email" required></label>
      <button class="btn primary" type="submit">Enviarme el enlace de acceso</button>
      <div id="codeBox" hidden class="view" style="gap:8px">
        <p class="note" style="margin:0">Te hemos enviado un email. Ábrelo en este mismo dispositivo y pulsa el enlace. Si el email trae un código, también puedes escribirlo aquí.</p>
        <div class="search"><input type="text" id="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Código" aria-label="Código del email"><button class="btn" type="button" id="verify">Entrar</button></div>
      </div>
      <div class="note" id="loginMsg"></div>
    </form>`;
    $("#back").addEventListener("click",backToList);
    $("#loginForm").addEventListener("submit",async e=>{
      e.preventDefault();const email=$("#email").value.trim(),msg=$("#loginMsg");
      if(!email)return;msg.textContent="Enviando…";
      try{await API.adminLogin(email);msg.textContent="";$("#codeBox").hidden=false}
      catch(err){msg.textContent="No se pudo enviar el email. Comprueba que es el email de la cuenta de administración."}
    });
    $("#verify").addEventListener("click",async()=>{
      const msg=$("#loginMsg");msg.textContent="Comprobando…";
      try{await API.adminVerify($("#email").value.trim(),$("#code").value.trim());await afterLogin()}
      catch(err){msg.textContent="El código no es válido o ha caducado."}
    });
    return;
  }
  const pend=[...S.parks.entries()].filter(([,p])=>p.estado==="pendiente").sort((a,b)=>a[1].creado-b[1].creado);
  const reps=S.reports.slice().sort((a,b)=>b.creado-a.creado);
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← Volver al mapa</button>
    <div><div class="eyebrow">Moderación · ${esc(API.email||"")}</div><h2>Por revisar</h2></div>
    <h3>Parques nuevos (${pend.length})</h3>
    ${pend.length?`<div class="list">${pend.map(([id,p])=>`<div class="modrow"><button type="button" class="linkish" data-open="${esc(id)}"><b>${esc(p.nombre)}</b><br><span class="note">${esc([p.ciudad,p.pais].filter(Boolean).join(", "))} · ${fmtDate(p.creado)} · ${(p.fotos||[]).length} fotos</span></button>
      <div class="row"><button class="btn primary" type="button" data-ok="${esc(id)}">Aprobar</button><button class="btn danger ghost" type="button" data-no="${esc(id)}">Rechazar</button></div></div>`).join("")}</div>`:`<p class="muted">No hay parques pendientes.</p>`}
    <h3>Avisos abiertos (${reps.length})</h3>
    ${reps.length?`<div class="list">${reps.map(c=>{const p=S.parks.get(c.parque);return `<div class="modrow"><button type="button" class="linkish" data-open="${esc(c.parque)}"><b>⚠ ${esc(TIPOS[c.tipo])}</b> · ${esc(p?p.nombre:"Parque borrado")}<br><span class="note">${fmtDate(c.creado)}${c.texto?" · “"+esc(c.texto)+"”":""}</span></button>
      <div class="row"><button class="btn" type="button" data-res="${esc(c.id)}">Marcar resuelto</button></div></div>`}).join("")}</div>`:`<p class="muted">No hay avisos abiertos.</p>`}
    <button class="btn ghost" type="button" id="logout">Cerrar sesión de administración</button>
  </div>`;
  $("#back").addEventListener("click",backToList);
  panel.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>openPark(b.dataset.open)));
  panel.querySelectorAll("[data-ok]").forEach(b=>b.addEventListener("click",()=>approve(b.dataset.ok,b)));
  panel.querySelectorAll("[data-res]").forEach(b=>b.addEventListener("click",()=>resolveReport(b.dataset.res,b)));
  panel.querySelectorAll("[data-no]").forEach(b=>b.addEventListener("click",async()=>{
    const id=b.dataset.no,p=S.parks.get(id);
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent="¿Seguro? Pulsa otra vez";return}
    try{await API.deletePark(id,p);S.parks.delete(id);render()}catch(e){flash(b,"No se pudo borrar")}
  }));
  $("#logout").addEventListener("click",async()=>{await API.logout();S.view="lista";await load()});
}
async function afterLogin(){await load();if(API.admin)openAdmin();else render()}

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
    ${S.offline?`<div class="banner">Estás sin conexión. Podrás enviar el parque cuando vuelvas a tener internet.</div>`:""}
    <div class="loc-box">
      <h3>1. Ubicación exacta</h3>
      <button class="btn primary" type="button" id="geoBtn">📍 Usar mi ubicación actual</button>
      <div class="note" id="geoMsg" hidden></div>
      <p class="note" style="margin:0">O toca el sitio en el mapa (con zoom verás las calles) y arrastra el pin verde para afinar. También puedes pegar un enlace de Google Maps o unas coordenadas.</p>
      <div class="search"><input type="text" id="paste" placeholder="Enlace de Google Maps o -33.4372, -70.6506" aria-label="Enlace o coordenadas"><button class="btn" type="button" id="pasteBtn">Usar</button></div>
      <div class="note err" id="pasteErr" hidden></div>
      <div class="loc-status" id="locStatus"></div>
    </div>
    <h3>2. Datos del parque</h3>
    <label class="f" for="nombre">Nombre<input type="text" id="nombre" maxlength="80" placeholder="Ej.: Street Workout Parque Bustamante" required></label>
    <div class="row" style="flex-wrap:nowrap">
      <label class="f" for="ciudad" style="flex:1;min-width:0">Ciudad o comuna<input type="text" id="ciudad" maxlength="80"></label>
      <label class="f" for="pais" style="flex:1;min-width:0">País<input type="text" id="pais" maxlength="60"></label>
    </div>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">Equipamiento</legend>
      <div class="checkgrid">${EQUIP.map(([k,l])=>`<label><input type="checkbox" name="eq" value="${k}">${esc(l)}</label>`).join("")}</div></fieldset>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">Servicios</legend>
      <div class="checkgrid">${EXTRAS.map(([k,l])=>`<label><input type="checkbox" name="ex" value="${k}">${esc(l)}</label>`).join("")}</div></fieldset>
    <label class="f" for="desc">Notas <span class="hint">Estado de las barras, horarios, cómo llegar…</span><textarea id="desc" maxlength="600"></textarea></label>
    <h3>3. Fotos (hasta ${MAX_PHOTOS})</h3>
    <div class="photos" id="photos"></div><input type="file" id="file" accept="image/*" multiple hidden>
    <p class="note" style="margin:0">${API.demo?"":"Los parques nuevos se revisan antes de aparecer para todo el mundo. "}No subas fotos en las que se reconozca a otras personas.</p>
    <div class="err" id="formErr" hidden></div>
    <button class="btn primary" type="submit" id="save">${API.demo?"Guardar parque":"Enviar parque"}</button>
  </form>`;
  $("#back").addEventListener("click",backToList);
  const doPaste=()=>{const c=parseCoords($("#paste").value);const e=$("#pasteErr");
    if(c){e.hidden=true;setDraft(c.lat,c.lng,true)}
    else{e.hidden=false;e.textContent=/goo\.gl|maps\.app/.test($("#paste").value)?"Los enlaces cortos no incluyen las coordenadas. Ábrelo y copia la dirección completa del navegador, o mantén pulsado el punto en Google Maps y copia las coordenadas.":"No encuentro coordenadas. Prueba con algo como -33.4372, -70.6506."}};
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
  const err=$("#formErr"),btn=$("#save"),label=btn.textContent;err.hidden=true;
  const nombre=$("#nombre").value.trim();
  const fail=m=>{err.hidden=false;err.textContent=m;btn.disabled=false;btn.textContent=label};
  if(!S.draft)return fail("Marca la ubicación: usa tu ubicación, toca el mapa o pega unas coordenadas.");
  if(!nombre)return fail("Escribe un nombre para el parque.");
  if(!API.demo&&navigator.onLine===false)return fail("Estás sin conexión. Inténtalo cuando vuelvas a tener internet.");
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
    S.parks.set(id,p);S.draft=null;clearDraft();saveCache();openPark(id);
  }catch(e){
    const c=e&&e.code;
    fail(c==="quota"?"El almacenamiento de este navegador está lleno (modo demostración). Prueba con menos fotos."
      :c==="photo"?"No se pudo subir una foto. Revisa la conexión e inténtalo de nuevo."
      :c==="auth"?"No se pudo iniciar la sesión anónima. Inténtalo de nuevo en un momento."
      :/limit/i.test(e&&e.message||"")?"Has añadido muchos parques hoy. Inténtalo mañana."
      :"No se pudo guardar el parque. Inténtalo de nuevo.");
  }
}

$("#addBtn").addEventListener("click",startNew);
$("#adminBtn").addEventListener("click",openAdmin);

/* =====================================================================
   App instalable (PWA) y uso sin conexión
   ===================================================================== */
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(()=>{});
let installEvt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;$("#installBtn").hidden=false});
$("#installBtn").addEventListener("click",async()=>{if(!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;$("#installBtn").hidden=true});
window.addEventListener("appinstalled",()=>{$("#installBtn").hidden=true});
window.addEventListener("online",()=>{if(S.offline)load()});
function saveCache(){
  if(API.demo)return;
  try{localStorage.setItem(CACHE_KEY,JSON.stringify({t:Date.now(),parks:[...S.parks.entries()].filter(([,p])=>p.estado!=="pendiente"),ratings:S.ratings,reports:S.reports}))}catch(e){}
}
function readCache(){try{const c=JSON.parse(localStorage.getItem(CACHE_KEY));if(c&&c.parks)return c}catch(e){}return null}

/* =====================================================================
   Carga inicial y enlaces directos (#p-<id>, #admin)
   ===================================================================== */
let firstLoad=true;
async function load(){
  S.error=null;render();
  try{
    await API.init();
    const [parks,ratings,reports]=await Promise.all([API.loadParks(),API.loadRatings(),API.loadReports().catch(()=>[])]);
    S.parks=parks;S.ratings=ratings;S.reports=reports;S.loaded=true;S.offline=false;saveCache();
  }catch(e){
    const c=readCache();
    if(c){S.parks=new Map(c.parks);S.ratings=c.ratings||[];S.reports=c.reports||[];S.loaded=true;S.offline=true}
    else S.error="Revisa tu conexión e inténtalo de nuevo.";
  }
  if(firstLoad&&S.loaded){
    firstLoad=false;
    if(routeFromHash())return;
    if(S.parks.size){
      const b=new maplibregl.LngLatBounds();S.parks.forEach(p=>b.extend([p.lng,p.lat]));
      if(S.parks.size===1)map.jumpTo({center:b.getCenter(),zoom:14});else map.fitBounds(b,{padding:40,maxZoom:14,duration:0});
    }
  }
  if(S.view!=="nuevo")render();else{$("#count").textContent=S.parks.size+" parques";syncMap()}
}
function routeFromHash(){
  const h=location.hash||"";
  const m=h.match(/^#p-([A-Za-z0-9-]+)$/);
  if(m&&S.parks.has(m[1])){openPark(m[1]);return true}
  if(h==="#admin"){openAdmin();return true}
  return false;
}
window.addEventListener("hashchange",()=>{if(S.loaded)routeFromHash()});
// Vuelta desde el enlace del email de acceso: Supabase abre la sesión y aquí se pasa a moderación.
if(API.onAuth)API.onAuth(()=>{if(!API.email)afterLogin()});
load();
})();
