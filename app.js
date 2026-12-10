(function(){
"use strict";
const {t,lang}=window.I18N;
const EQUIP=[["barra-alta","Barra alta / dominadas"],["paralelas","Paralelas"],["barras-bajas","Barras bajas (remo)"],["fondos","Barras de fondos"],["espalderas","Espalderas"],["pasamanos","Pasamanos"],["anillas","Anillas"],["banco","Banco de abdominales"],["muscle-up","Barra muscle-up"],["caucho","Suelo de caucho"]];
const EXTRAS=[["luz","Iluminación nocturna"],["agua","Fuente de agua"],["sombra","Sombra o techado"],["gratis","Gratis 24 h"]];
const LABEL=Object.fromEntries(EQUIP.concat(EXTRAS));
const lbl=k=>LABEL[k]?t(LABEL[k]):k;
const TIPOS={comentario:"Comentario",danado:"Está dañado",cerrado:"Está cerrado"};
const MAX_PHOTOS=5;
// Mapa limpio (positron) de día y oscuro de noche, según el celular. Si un estilo no responde, se usa liberty.
const MAP_STYLES={light:"https://tiles.openfreemap.org/styles/positron",dark:"https://tiles.openfreemap.org/styles/dark",fallback:"https://tiles.openfreemap.org/styles/liberty"};
const darkMQ=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):{matches:false,addEventListener(){}};
const PISTA={lime:"#c6f135",black:"#0e0f0c",white:"#ffffff",gray:"#5c6256",pend:"#a4a99a"};
const CACHE_KEY="mapa-calistenia-cache";

const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const panel=$("#panel");
const uuid=()=>crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)});
const fmtDate=d=>new Date(d).toLocaleDateString(lang,{day:"numeric",month:"long",year:"numeric"});
const nParks=n=>t(n===1?"{n} parque":"{n} parques",{n});

/* Íconos de equipamiento (los mismos trazos se usan en la ficha y en los marcadores del mapa) */
const ICONS={
  barras:["M4 5h16M6 5v15M18 5v15"],
  paralelas:["M3 9h8M13 9h8M5 9v11M9 9v11M15 9v11M19 9v11"],
  anillas:["M8 3v7M16 3v7","M11.5 14a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z","M19.5 14a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z"],
  banco:["M3 10h18v3H3zM6 13v6M18 13v6"],
  escalera:["M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"],
  suelo:["M3 17h18M5 13h14"],
  pin:["M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z","M14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"],
  nav:["M3 11l18-8-8 18-2-8z"],
  share:["M4 12v7h16v-7M12 3v12M7 8l5-5 5 5"],
  locate:["M12 2v3M12 19v3M2 12h3M19 12h3","M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0z"]
};
const EQ_ICON={"barra-alta":"barras","muscle-up":"barras","barras-bajas":"barras","pasamanos":"escalera","espalderas":"escalera","paralelas":"paralelas","fondos":"paralelas","anillas":"anillas","banco":"banco","caucho":"suelo"};
const svgI=(k,sz=18)=>`<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k].map(d=>`<path d="${d}"/>`).join("")}</svg>`;
// Ícono principal de un parque para su marcador.
function parkKind(eq){eq=eq||[];for(const k of ["barra-alta","muscle-up","paralelas","fondos","anillas","barras-bajas","pasamanos","espalderas","banco"])if(eq.includes(k))return EQ_ICON[k];return "barras"}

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
  B.adminLogin=async(email,password)=>{const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error};
  B.logout=async()=>{await sb.auth.signOut();B.me=null;B.email=null;B.admin=false};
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
    if(sinTraccion)ej.push({t:"Superman en el suelo (espalda)",d:["3 × 10","4 × 15","4 × 20"][n-1]});
    return{nombre,nota,ej,sinTraccion};
  });
}

/* =====================================================================
   Estado
   ===================================================================== */
const S={parks:new Map(),ratings:[],reports:[],comments:{},loaded:false,offline:false,error:null,view:"lista",sel:null,q:"",filters:new Set(),minStars:0,sort:"cerca",
  draft:null,myPos:null,geoMsg:"",tab:"info",filtersOpen:false};

/* =====================================================================
   Mapa (MapLibre + teselas OpenStreetMap de OpenFreeMap)
   ===================================================================== */
const map=new maplibregl.Map({container:"map",style:{version:8,sources:{},layers:[{id:"bg",type:"background",paint:{"background-color":darkMQ.matches?"#0e0f0c":"#f2f3ee"}}]},center:[0,20],zoom:1.5,attributionControl:{compact:true},maxPitch:0,dragRotate:false,
  locale:{"NavigationControl.ZoomIn":t("Acercar"),"NavigationControl.ZoomOut":t("Alejar"),"GeolocateControl.FindMyLocation":t("Mi ubicación"),"GeolocateControl.LocationNotAvailable":t("Ubicación no disponible")}});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({showCompass:false}),"top-right");
const geoCtl=new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true,timeout:15000},trackUserLocation:false,showUserLocation:true,fitBoundsOptions:{maxZoom:13}});
map.addControl(geoCtl,"top-right");
geoCtl.on("geolocate",e=>{S.myPos={lat:e.coords.latitude,lng:e.coords.longitude};if(S.view==="lista")renderList()});
map.addControl(new maplibregl.ScaleControl({unit:lang==="en"&&/US|LR|MM/.test(navigator.language)?"imperial":"metric"}),"bottom-left");
let mapReady=false;

// Etiquetas del mapa en el idioma de la persona (con el nombre local de respaldo).
function localizeLabels(){
  const st=map.getStyle();if(!st)return;
  for(const l of st.layers){
    if(l.type!=="symbol")continue;
    const tf=map.getLayoutProperty(l.id,"text-field");
    if(!tf||!JSON.stringify(tf).includes("name"))continue;
    try{map.setLayoutProperty(l.id,"text-field",["coalesce",["get","name:"+lang],["get","name"]])}catch(e){}
  }
}
function parksGeoJSON(){
  const rated=new Set(S.ratings.map(r=>r.parque));
  return{type:"FeatureCollection",features:[...S.parks.entries()].map(([id,p])=>({type:"Feature",geometry:{type:"Point",coordinates:[p.lng,p.lat]},properties:{id,nombre:p.nombre,pend:p.estado==="pendiente"?1:0,icon:"mk-"+parkKind(p.equipamiento)+"-"+(p.estado==="pendiente"?"pend":rated.has(id)?"top":"new")}}))};
}
/* Marcadores "Pista": cuadrado lima con el ícono del equipamiento (blanco si aún no tiene valoraciones, gris si está pendiente) */
function markerImage(kind,variant){
  const r=2,W=40,H=46,c=document.createElement("canvas");c.width=W*r;c.height=H*r;const g=c.getContext("2d");g.scale(r,r);
  const bg=variant==="top"?PISTA.lime:variant==="pend"?PISTA.pend:PISTA.white,fg=variant==="new"?PISTA.gray:PISTA.black;
  g.fillStyle=PISTA.black;g.beginPath();g.moveTo(14,36);g.lineTo(20,44);g.lineTo(26,36);g.fill();
  g.shadowColor="rgba(0,0,0,.3)";g.shadowBlur=5;g.shadowOffsetY=2;
  g.fillStyle=bg;g.strokeStyle=PISTA.black;g.lineWidth=2;g.beginPath();g.roundRect?g.roundRect(3,2,34,34,10):g.rect(3,2,34,34);g.fill();g.shadowColor="transparent";g.stroke();
  g.save();g.translate(9,8);g.scale(.92,.92);g.strokeStyle=fg;g.lineWidth=2.3;g.lineCap="round";g.lineJoin="round";
  for(const d of ICONS[kind])g.stroke(new Path2D(d));g.restore();
  return {width:W*r,height:H*r,data:new Uint8Array(g.getImageData(0,0,W*r,H*r).data.buffer)};
}
function addMarkerImages(){
  for(const k of ["barras","paralelas","anillas","banco","escalera"])for(const v of ["top","new","pend"]){
    const id="mk-"+k+"-"+v;if(!map.hasImage(id))map.addImage(id,markerImage(k,v),{pixelRatio:2});
  }
}
function addParkLayers(){
  const st=map.getStyle();if(!st||!st.glyphs)return; // el fondo provisional aún no es el mapa real
  addMarkerImages();
  if(map.getSource("parques"))return;
  map.addSource("parques",{type:"geojson",data:parksGeoJSON(),cluster:true,clusterMaxZoom:13,clusterRadius:45});
  map.addLayer({id:"clusters",type:"circle",source:"parques",filter:["has","point_count"],
    paint:{"circle-color":PISTA.black,"circle-stroke-color":PISTA.lime,"circle-stroke-width":3,"circle-radius":["step",["get","point_count"],17,10,22,50,28]}});
  map.addLayer({id:"cluster-count",type:"symbol",source:"parques",filter:["has","point_count"],
    layout:{"text-field":["get","point_count_abbreviated"],"text-font":["Noto Sans Bold"],"text-size":14,"text-allow-overlap":true},paint:{"text-color":PISTA.lime}});
  map.addLayer({id:"parques-pt",type:"symbol",source:"parques",filter:["!",["has","point_count"]],
    layout:{"icon-image":["get","icon"],"icon-anchor":"bottom","icon-allow-overlap":true,"icon-ignore-placement":true}});
  map.addLayer({id:"parques-sel",type:"symbol",source:"parques",filter:["==",["get","id"],""],
    layout:{"icon-image":["get","icon"],"icon-anchor":"bottom","icon-size":1.35,"icon-allow-overlap":true,"icon-ignore-placement":true}});
  mapReady=true;syncMap();
}
map.on("style.load",()=>{localizeLabels();addParkLayers()});
map.on("styleimagemissing",e=>{const m=/^mk-(\w+)-(\w+)$/.exec(e.id);if(m&&ICONS[m[1]]&&!map.hasImage(e.id))map.addImage(e.id,markerImage(m[1],m[2]),{pixelRatio:2})});
// Elige el estilo del mapa (claro u oscuro); comprueba que responde antes de usarlo.
const styleOk={};
async function pickStyle(){
  const want=darkMQ.matches?MAP_STYLES.dark:MAP_STYLES.light;
  if(styleOk[want]===undefined){try{const r=await fetch(want,{cache:"force-cache"});styleOk[want]=r.ok}catch(e){styleOk[want]=false}}
  return styleOk[want]?want:MAP_STYLES.fallback;
}
let curStyle="";
async function applyStyle(){const u=await pickStyle();if(u===curStyle)return;curStyle=u;mapReady=false;map.setStyle(u)}
applyStyle();
darkMQ.addEventListener&&darkMQ.addEventListener("change",applyStyle);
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
    const el=document.createElement("div");el.className="draft-pin";el.innerHTML="<span></span>";el.setAttribute("aria-label",t("Ubicación del parque nuevo"));
    draftMarker=new maplibregl.Marker({element:el,draggable:true,anchor:"bottom"}).setLngLat([lng,lat]).addTo(map);
    draftMarker.on("dragend",()=>{const ll=draftMarker.getLngLat();setDraft(ll.lat,ll.lng,false)});
  }else draftMarker.setLngLat([lng,lat]);
  if(fly)map.flyTo({center:[lng,lat],zoom:Math.max(map.getZoom(),17)});
  updateLocBox();reverseGeocode();
}
function clearDraft(){if(draftMarker){draftMarker.remove();draftMarker=null}}

/* Ciudad y país automáticos a partir del punto (Nominatim de OpenStreetMap, una petición por cambio), en cualquier país. */
let revTimer=null;
function reverseGeocode(){
  clearTimeout(revTimer);
  revTimer=setTimeout(async()=>{
    const d=S.draft;if(!d)return;
    try{
      const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${d.lat}&lon=${d.lng}&zoom=14&accept-language=${lang}`);
      const j=await r.json();const a=j.address||{};
      if(S.draft!==d)return;
      d.ciudad=a.city||a.town||a.village||a.municipality||a.city_district||a.suburb||a.county||"";d.pais=a.country||"";
      updateLocBox();
    }catch(e){}
  },700);
}

/* =====================================================================
   Utilidades
   ===================================================================== */
function km(a,b){const R=6371,r=Math.PI/180,dLa=(b.lat-a.lat)*r,dLo=(b.lng-a.lng)*r;const h=Math.sin(dLa/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function fmtKm(d){return d<1?Math.round(d*1000)+" m":d<100?d.toLocaleString(lang,{maximumFractionDigits:1})+" km":Math.round(d).toLocaleString(lang)+" km"}
const fmtAvg=v=>v.toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1});
function rating(id){const r=S.ratings.filter(x=>x.parque===id);if(!r.length)return{avg:0,n:0,mine:0};const avg=r.reduce((s,x)=>s+(+x.estrellas||0),0)/r.length;const m=r.find(x=>x.usuario===API.me);return{avg,n:r.length,mine:m?+m.estrellas:0}}
function starStr(avg){const n=Math.round(avg);return "★".repeat(n)+"☆".repeat(5-n)}
function alertsFor(id){return S.reports.filter(r=>r.parque===id&&!r.resuelto)}
const normal=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function parseCoords(s){
  s=String(s||"").trim();if(!s)return null;
  const num="(-?\\d{1,3}(?:\\.\\d+)?)";
  const pats=[new RegExp("!3d"+num+"!4d"+num),new RegExp("@"+num+","+num),new RegExp("[?&](?:q|query|ll|destination|center)=(?:loc:)?"+num+"(?:,|%2C)\\s*"+num,"i"),new RegExp("mlat="+num+"&mlon="+num),new RegExp("#map=\\d+/"+num+"/"+num),new RegExp("^"+num+"\\s*[,; ]\\s*"+num+"$")];
  for(const re of pats){const m=s.match(re);if(m){const lat=+m[1],lng=+m[2];if(Math.abs(lat)<=90&&Math.abs(lng)<=180)return{lat,lng}}}
  const dms=s.match(/(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([EOW])/i);
  if(dms){const lat=(+dms[1]+dms[2]/60+dms[3]/3600)*(/S/i.test(dms[4])?-1:1);const lng=(+dms[5]+dms[6]/60+dms[7]/3600)*(/[OW]/i.test(dms[8])?-1:1);return{lat,lng}}
  return null;
}
async function compress(file,max){
  try{const bmp=await createImageBitmap(file,{imageOrientation:"from-image"});const s=Math.min(1,max/Math.max(bmp.width,bmp.height));
    const c=document.createElement("canvas");c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.82));if(b)return b}catch(e){}
  throw Object.assign(new Error("bad image"),{code:"format"});
}
async function copy(text,btn,ok){try{await navigator.clipboard.writeText(text);flash(btn,ok||t("Copiado"))}catch(e){flash(btn,t("Selecciona y copia"))}}
function flash(btn,msg){if(!btn)return;const o=btn.textContent;btn.textContent=msg;setTimeout(()=>btn.textContent=o,1600)}
function setHash(h){try{if(location.hash!==h)history.replaceState(null,"",h||location.pathname+location.search)}catch(e){}}
const parkUrl=id=>location.origin+location.pathname+"#p-"+id;

/* =====================================================================
   Vistas
   ===================================================================== */
function render(){
  $("#count").textContent=S.loaded?nParks(S.parks.size):(S.error?t("Sin conexión"):t("Cargando…"));
  const pend=[...S.parks.values()].filter(p=>p.estado==="pendiente").length+S.reports.length;
  const ab=$("#adminBtn");ab.hidden=!API.admin;ab.textContent=t("Moderar")+(pend?" ("+pend+")":"");
  syncMap();
  if(S.view==="detalle")renderDetail();else if(S.view==="nuevo")renderNew();else if(S.view==="admin")renderAdmin();else renderList();
}
const demoBanner=()=>API.demo?`<div class="banner"><b>${t("Modo demostración.")}</b> ${t("Esta web aún no está conectada a la base de datos pública: los parques que añadas se guardan solo en este navegador.")}</div>`:"";
const offlineBanner=()=>S.offline?`<div class="banner">${t("Sin conexión: estás viendo los últimos parques guardados en este dispositivo.")}</div>`:"";

function renderList(){
  if(S.view!=="lista")return;
  setHash("");
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  let arr=[...S.parks.entries()].map(([id,p])=>({id,p,d:km(ref,p),r:rating(id),a:alertsFor(id)}));
  const q=normal(S.q).trim();
  if(q)arr=arr.filter(x=>normal([x.p.nombre,x.p.ciudad,x.p.pais,x.p.descripcion].join(" ")).includes(q));
  if(S.filters.size)arr=arr.filter(x=>[...S.filters].every(f=>(x.p.equipamiento||[]).includes(f)||(x.p.extras||[]).includes(f)));
  if(S.minStars)arr=arr.filter(x=>x.r.n&&x.r.avg>=S.minStars);
  if(S.sort==="cerca")arr.sort((a,b)=>a.d-b.d);else if(S.sort==="valorados")arr.sort((a,b)=>b.r.avg-a.r.avg||b.r.n-a.r.n);else arr.sort((a,b)=>(b.p.creado||0)-(a.p.creado||0));
  const chip=([k,l])=>`<button type="button" class="chip" data-f="${k}" aria-pressed="${S.filters.has(k)}">${esc(t(l))}</button>`;
  const nf=S.filters.size+(S.minStars?1:0);
  let body;
  if(S.error&&!S.loaded)body=`<div class="empty-state"><h3>${t("No se pueden cargar los parques")}</h3><p class="note">${esc(S.error)}</p><button class="btn" type="button" data-act="retry">${t("Reintentar")}</button></div>`;
  else if(!S.loaded)body=`<p class="muted">${t("Cargando parques…")}</p>`;
  else if(!S.parks.size)body=`<div class="empty-state"><h3>${t("Todavía no hay parques")}</h3><p class="note">${t("Sé la primera persona en marcar uno: pulsa Añadir parque, usa tu ubicación, toca el sitio en el mapa o pega un enlace de Google Maps, y sube hasta 5 fotos.")}</p><button class="btn primary" type="button" data-act="add">${t("+ Añadir el primero")}</button></div>`;
  else if(!arr.length)body=`<p class="muted">${t("Ningún parque coincide.")}${q?" "+esc(t("Pulsa Intro para buscar “{q}” como lugar en el mapa.",{q:S.q})):""}</p>`;
  else body=`<div class="list">${arr.slice(0,200).map(x=>{const ph=(x.p.fotos||[])[0];return `<button type="button" class="item" data-id="${esc(x.id)}">
      ${ph?`<img class="thumb" alt="" loading="lazy" src="${esc(API.photoUrl(ph))}">`:`<span class="thumb empty">—</span>`}
      <span class="item-body"><span class="item-name">${esc(x.p.nombre)}</span>
      ${x.p.estado==="pendiente"?`<span class="tag">${t("Pendiente de revisión")}</span>`:""}
      ${x.a.length?`<span class="tag warn">⚠ ${esc(t(TIPOS[x.a[0].tipo]))}</span>`:""}
      <span class="item-meta"><span>${esc([x.p.ciudad,x.p.pais].filter(Boolean).join(", ")||t("Sin ciudad"))}</span>${S.sort==="cerca"?`<span class="mono">${fmtKm(x.d)}</span>`:""}</span>
      <span class="item-meta">${x.r.n?`<span class="stars">${starStr(x.r.avg)}</span><span>${fmtAvg(x.r.avg)} (${x.r.n})</span>`:`<span>${t("Sin valoraciones")}</span>`}<span>${t("{n} elementos",{n:(x.p.equipamiento||[]).length})}</span></span></span></button>`}).join("")}</div>`;
  panel.innerHTML=`<div class="view">
    ${demoBanner()}${offlineBanner()}
    <div class="search"><input type="search" id="q" placeholder="${esc(t("Buscar parque, ciudad o país"))}" value="${esc(S.q)}" aria-label="${esc(t("Buscar parques"))}" enterkeyhint="search"><button class="btn" type="button" id="near">${svgI("locate",16)} ${t("Cerca de mí")}</button></div>
    <div class="note" id="geoNote"${S.geoMsg?"":" hidden"}>${esc(S.geoMsg)}</div>
    <details class="filters" id="filters"${nf||S.filtersOpen?" open":""}><summary>${t("Filtros")}${nf?` (${nf})`:""}</summary>
      <div class="fgroup"><span class="flabel">${t("Valoración mínima")}</span>
        <div class="chips">${[[0,t("Cualquiera")],[3,"★ 3+"],[4,"★ 4+"],[4.5,"★ "+fmtAvg(4.5)+"+"]].map(([v,l])=>`<button type="button" class="chip" data-stars="${v}" aria-pressed="${S.minStars===v}">${esc(l)}</button>`).join("")}</div></div>
      <div class="fgroup"><span class="flabel">${t("Equipamiento")}</span><div class="chips">${EQUIP.map(chip).join("")}</div></div>
      <div class="fgroup"><span class="flabel">${t("Servicios")}</span><div class="chips">${EXTRAS.map(chip).join("")}</div></div>
      ${nf?`<button type="button" class="back" id="clearF">${t("Quitar filtros")}</button>`:""}
    </details>
    <div class="sortrow"><span class="muted">${S.loaded?t("{a} de {b}",{a:arr.length,b:S.parks.size}):""}</span>
      <label>${t("Ordenar:")} <select id="sort"><option value="cerca"${S.sort==="cerca"?" selected":""}>${S.myPos?t("Más cerca de ti"):t("Cerca del centro del mapa")}</option><option value="valorados"${S.sort==="valorados"?" selected":""}>${t("Mejor valorados")}</option><option value="recientes"${S.sort==="recientes"?" selected":""}>${t("Más recientes")}</option></select></label></div>
    ${body}
    ${API.demo||API.admin?"":`<p class="note foot"><a href="#admin" id="adminLink">${t("Acceso de moderación")}</a></p>`}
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
  if(!navigator.geolocation){S.geoMsg=t("Este navegador no permite compartir la ubicación.");renderList();return}
  S.geoMsg=t("Buscando tu ubicación…");renderList();
  navigator.geolocation.getCurrentPosition(pos=>{
    S.myPos={lat:pos.coords.latitude,lng:pos.coords.longitude};S.sort="cerca";S.geoMsg="";
    map.flyTo({center:[S.myPos.lng,S.myPos.lat],zoom:13});renderList();
  },err=>{S.geoMsg=err&&err.code===1?t("No has dado permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador para esta web."):t("No se pudo obtener tu ubicación.");renderList()},
  {enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
// Busca cualquier ciudad, dirección o lugar del mundo (Nominatim).
async function goToPlace(text){
  text=String(text||"").trim();if(!text)return;
  const c=parseCoords(text);if(c){map.flyTo({center:[c.lng,c.lat],zoom:16});return}
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=${lang}&q=${encodeURIComponent(text)}`);
    const j=await r.json();
    if(j&&j[0]){const b=j[0].boundingbox;map.fitBounds([[+b[2],+b[0]],[+b[3],+b[1]]],{maxZoom:15,padding:30})}
    else{S.geoMsg=t("No encuentro “{q}” en el mapa.",{q:text});renderList();S.geoMsg=""}
  }catch(e){}
}

function openPark(id){
  if(!S.parks.has(id))return;
  S.view="detalle";S.sel=id;S.tab="info";clearDraft();const p=S.parks.get(id);
  setSheet("full");
  map.flyTo({center:[p.lng,p.lat],zoom:Math.max(map.getZoom(),15),padding:mapPad()});
  render();panel.scrollTop=0;loadComments(id);
}
function backToList(){S.view="lista";S.sel=null;clearDraft();setSheet("mid");render()}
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
  const tabs=[["info",t("Ficha")],["rutinas",t("Rutinas")],["comentarios",t("Comentarios")+(coms&&coms.length?" ("+coms.length+")":"")]];
  let tabBody="";
  if(S.tab==="rutinas"){
    const rs=rutinas(p.equipamiento||[]);
    tabBody=`<p class="note" style="margin:0">${t("Circuitos pensados para el equipamiento de este parque. Calienta 5-10 minutos antes y ajusta las repeticiones a tu nivel.")}</p>
      ${rs[0].sinTraccion?`<div class="banner">${t("Este parque no tiene marcada ninguna barra para dominadas o remo, así que las rutinas usan sobre todo ejercicios de suelo.")}</div>`:""}
      ${rs.map(x=>`<div class="routine"><h3>${esc(t(x.nombre))}</h3><p class="note">${esc(t(x.nota))}</p><ol>${x.ej.map(e=>`<li><span>${esc(t(e.t))}</span><span class="mono">${esc(t(e.d))}</span></li>`).join("")}</ol></div>`).join("")}`;
  }else if(S.tab==="comentarios"){
    tabBody=`<form id="comForm" class="comform">
        <label class="f" for="comTipo">${t("¿Qué quieres contar?")}<select id="comTipo"><option value="comentario">${t("Un comentario")}</option><option value="danado">${t("Avisar: algo está dañado")}</option><option value="cerrado">${t("Avisar: el parque está cerrado")}</option></select></label>
        <textarea id="comTexto" maxlength="500" placeholder="${esc(t("Ej.: la barra alta está suelta, mejor ir por la mañana, hay mucha sombra…"))}" aria-label="${esc(t("Texto del comentario"))}"></textarea>
        <div class="row" style="align-items:center"><button class="btn primary" type="submit" id="comSend">${t("Publicar")}</button><span class="note" id="comMsg"></span></div>
      </form>
      ${!coms?`<p class="muted">${t("Cargando comentarios…")}</p>`:!coms.length?`<p class="muted">${t("Todavía no hay comentarios.")}</p>`:
      `<div class="comments">${coms.map(c=>`<div class="comment${c.tipo!=="comentario"&&!c.resuelto?" alert":""}">
        <div class="cmeta">${c.tipo!=="comentario"?`<b>${c.resuelto?"✓ "+t("Resuelto")+" · ":"⚠ "}${esc(t(TIPOS[c.tipo]))}</b> · `:""}${fmtDate(c.creado)}</div>
        ${c.texto?`<p>${esc(c.texto)}</p>`:""}
        <div class="row">${c.usuario===API.me||API.admin?`<button class="back small" type="button" data-delc="${esc(c.id)}">${t("Borrar")}</button>`:""}
        ${API.admin&&c.tipo!=="comentario"&&!c.resuelto?`<button class="back small" type="button" data-resc="${esc(c.id)}">${t("Marcar resuelto")}</button>`:""}</div>
      </div>`).join("")}</div>`}`;
  }else{
    tabBody=`
    <div><h3>${t("Tu valoración")}</h3><div class="rate" id="rate" role="group" aria-label="${esc(t("Valora de 1 a 5"))}">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" class="${n<=r.mine?"on":""}" aria-label="${esc(t("{n} de 5",{n}))}">★</button>`).join("")}</div><div class="note" id="rmsg"></div></div>
    ${p.descripcion?`<p style="margin:0;white-space:pre-line">${esc(p.descripcion)}</p>`:""}
    <div><h3>${t("Equipamiento")}</h3>${(p.equipamiento||[]).length?`<div class="eqgrid">${p.equipamiento.map(k=>`<span class="eq">${EQ_ICON[k]?svgI(EQ_ICON[k],22):""}${esc(lbl(k))}</span>`).join("")}</div>`:`<div class="muted" style="margin-top:6px">${t("Sin indicar")}</div>`}</div>
    ${(p.extras||[]).length?`<div><h3>${t("Servicios")}</h3><div class="chips" style="margin-top:6px">${p.extras.map(k=>`<span class="chip static">${esc(lbl(k))}</span>`).join("")}</div></div>`:""}
    <dl class="kv"><dt>${t("Coordenadas")}</dt><dd class="mono">${ll}</dd>
      ${dist?`<dt>${t("Distancia")}</dt><dd>${esc(t("{d} de ti",{d:dist}))}</dd>`:""}
      ${p.creado?`<dt>${t("Añadido")}</dt><dd>${fmtDate(p.creado)}</dd>`:""}</dl>
    <div class="row">
      <a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a>
      <a class="btn" href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>
      <button class="btn" type="button" id="copyll">${t("Copiar coordenadas")}</button>
    </div>
    ${(mine||API.admin)?`<div class="row" id="delrow"><button class="btn danger ghost" type="button" id="del">${t("Borrar este parque")}</button></div>`:""}`;
  }
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Todos los parques")}</button>
    ${p.estado==="pendiente"?`<div class="banner">${API.admin?t("Este parque está pendiente de tu aprobación."):t("Pendiente de revisión: solo tú lo ves hasta que se apruebe.")}${API.admin?` <button class="btn primary" type="button" id="approve">${t("Aprobar")}</button>`:""}</div>`:""}
    ${alerts.length?`<div class="banner warn">⚠ ${alerts.some(a=>a.tipo==="cerrado")?t("Hay avisos de que el parque está cerrado."):t("Hay avisos de que algo está dañado.")} <a href="#" id="seeAlerts">${t("Ver avisos")}</a></div>`:""}
    ${fotos.length?`<div class="gallery" id="gal" tabindex="0" aria-label="${esc(t("Fotos del parque"))}">${fotos.map((f,i)=>`<img src="${esc(API.photoUrl(f))}" alt="${esc(t("Foto {n} de {p}",{n:i+1,p:p.nombre}))}" loading="lazy">`).join("")}</div>
      ${fotos.length>1?`<div class="galnav"><button class="btn ghost" type="button" id="gprev" aria-label="${esc(t("Foto anterior"))}">‹</button><span id="gidx">1 / ${fotos.length}</span><button class="btn ghost" type="button" id="gnext" aria-label="${esc(t("Foto siguiente"))}">›</button></div>`:""}`
      :`<div class="gallery nophoto"><div class="ph">${t("Este parque aún no tiene fotos")}</div></div>`}
    <div class="ptitle"><h2>${esc(p.nombre)}</h2><div class="eyebrow">${svgI("pin",14)}${esc([p.ciudad,p.pais].filter(Boolean).join(", ")||t("Ubicación sin ciudad"))}${dist?" · "+esc(dist):""}</div></div>
    <div class="row" style="align-items:center;justify-content:space-between">
      <span>${r.n?`<span class="stars">${starStr(r.avg)}</span> <b>${fmtAvg(r.avg)}</b> <span class="muted">(${t(r.n===1?"{n} valoración":"{n} valoraciones",{n:r.n})})</span>`:`<span class="muted">${t("Sin valoraciones todavía")}</span>`}</span>
      <button class="btn" type="button" id="share">${svgI("share",16)} ${t("Compartir")}</button>
    </div>
    <a class="btn primary big" href="${dir}" target="_blank" rel="noopener">${svgI("nav",18)} ${t("Cómo llegar")}</a>
    <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${S.tab===k}">${esc(l)}</button>`).join("")}</div>
    ${tabBody}
  </div>`;
  $("#back").addEventListener("click",backToList);
  panel.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{S.tab=b.dataset.tab;renderDetail()}));
  const sa=$("#seeAlerts");sa&&sa.addEventListener("click",e=>{e.preventDefault();S.tab="comentarios";renderDetail()});
  const ap=$("#approve");ap&&ap.addEventListener("click",()=>approve(id,ap));
  $("#share").addEventListener("click",async e=>{const btn=e.currentTarget,url=parkUrl(id);
    if(navigator.share){try{await navigator.share({title:p.nombre+" · Mapa Calistenia",text:t("Parque de calistenia: {p}",{p:p.nombre}),url});return}catch(err){if(err&&err.name==="AbortError")return}}
    copy(url,btn,t("Enlace copiado"))});
  panel.querySelectorAll(".gallery img").forEach(i=>i.addEventListener("error",()=>{const d=document.createElement("div");d.className="ph";d.textContent=t("Esta foto no se puede mostrar");i.replaceWith(d)}));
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
      const row=$("#delrow");row.innerHTML=`<span class="err" style="align-self:center">${esc(t("¿Borrar “{p}” para todo el mundo?",{p:p.nombre}))}</span><button class="btn danger" type="button" id="delok">${t("Sí, borrar")}</button><button class="btn ghost" type="button" id="delno">${t("Cancelar")}</button>`;
      $("#delno").addEventListener("click",renderDetail);
      $("#delok").addEventListener("click",async()=>{
        try{await API.deletePark(id,p);S.parks.delete(id);S.ratings=S.ratings.filter(x=>x.parque!==id);S.reports=S.reports.filter(x=>x.parque!==id);saveCache();backToList()}
        catch(e){row.innerHTML=`<span class="err">${t("No se pudo borrar el parque.")}</span>`}});
    });
  }
  if(S.tab==="comentarios"){
    $("#comForm").addEventListener("submit",async e=>{
      e.preventDefault();
      const tipo=$("#comTipo").value,texto=$("#comTexto").value.trim(),msg=$("#comMsg"),btn=$("#comSend");
      if(tipo==="comentario"&&!texto){msg.textContent=t("Escribe algo antes de publicar.");return}
      btn.disabled=true;msg.textContent=t("Publicando…");
      try{const c=await API.addComment(id,tipo,texto);(S.comments[id]=S.comments[id]||[]).unshift(c);if(tipo!=="comentario")S.reports.push(c);saveCache();render()}
      catch(err){btn.disabled=false;msg.textContent=/limit|row-level/i.test(err&&err.message||"")?t("Has publicado muchos comentarios hoy. Inténtalo mañana."):t("No se pudo publicar. Revisa la conexión.")}
    });
    panel.querySelectorAll("[data-delc]").forEach(b=>b.addEventListener("click",async()=>{
      const cid=b.dataset.delc;try{await API.deleteComment(cid);S.comments[id]=(S.comments[id]||[]).filter(c=>c.id!==cid);S.reports=S.reports.filter(c=>c.id!==cid);render()}catch(e){flash(b,t("No se pudo borrar"))}}));
    panel.querySelectorAll("[data-resc]").forEach(b=>b.addEventListener("click",()=>resolveReport(b.dataset.resc,b)));
  }
}

async function rate(id,n){
  const msg=$("#rmsg");msg.textContent=t("Guardando…");
  try{
    await API.rate(id,n);
    S.ratings=S.ratings.filter(x=>!(x.parque===id&&x.usuario===API.me));S.ratings.push({parque:id,usuario:API.me,estrellas:n});
    saveCache();if(S.view==="detalle"&&S.sel===id)renderDetail();
  }catch(e){msg.textContent=t("No se pudo guardar tu valoración. Inténtalo de nuevo.")}
}
async function approve(id,btn){
  try{await API.approve(id);const p=S.parks.get(id);if(p)p.estado="aprobado";saveCache();render()}catch(e){flash(btn,t("No se pudo aprobar"))}
}
async function resolveReport(cid,btn){
  try{await API.resolveComment(cid);S.reports=S.reports.filter(c=>c.id!==cid);Object.values(S.comments).forEach(l=>l.forEach(c=>{if(c.id===cid)c.resuelto=true}));saveCache();render()}
  catch(e){flash(btn,t("No se pudo marcar"))}
}

/* =====================================================================
   Moderación (solo cuentas de administración)
   ===================================================================== */
function openAdmin(){S.view="admin";S.sel=null;clearDraft();render();panel.scrollTop=0}
function renderAdmin(){
  setHash("#admin");
  if(API.demo){panel.innerHTML=`<div class="view"><button class="back" type="button" id="back">← ${t("Volver")}</button><h2>${t("Moderación")}</h2><div class="banner">${t("La moderación se activa cuando la web está conectada a Supabase.")}</div></div>`;$("#back").addEventListener("click",backToList);return}
  if(!API.admin){
    panel.innerHTML=`<form class="view" id="loginForm">
      <button class="back" type="button" id="back">← ${t("Volver")}</button>
      <div><div class="eyebrow">${t("Solo administración")}</div><h2>${t("Entrar a moderar")}</h2></div>
      ${API.email?`<div class="banner">${esc(t("Has entrado como {e}, pero esa cuenta no es de administración.",{e:API.email}))}</div>`:""}
      <label class="f" for="email">Email<input type="email" autocomplete="username" id="email" required></label>
      <label class="f" for="pass">${t("Contraseña")}<input type="password" autocomplete="current-password" id="pass" required></label>
      <button class="btn primary" type="submit">${t("Entrar")}</button>
      <div class="note" id="loginMsg"></div>
    </form>`;
    $("#back").addEventListener("click",backToList);
    $("#loginForm").addEventListener("submit",async e=>{
      e.preventDefault();const msg=$("#loginMsg");msg.textContent=t("Comprobando…");
      try{await API.adminLogin($("#email").value.trim(),$("#pass").value);await afterLogin()}
      catch(err){const m=String(err&&err.message||"");msg.textContent=/invalid login|credentials/i.test(m)?t("Email o contraseña incorrectos."):/not confirmed/i.test(m)?t("El email no está confirmado."):t("No se pudo entrar.")+" ("+m+")"}
    });
    return;
  }
  const pend=[...S.parks.entries()].filter(([,p])=>p.estado==="pendiente").sort((a,b)=>a[1].creado-b[1].creado);
  const reps=S.reports.slice().sort((a,b)=>b.creado-a.creado);
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Volver al mapa")}</button>
    <div><div class="eyebrow">${t("Moderación")} · ${esc(API.email||"")}</div><h2>${t("Por revisar")}</h2></div>
    <h3>${t("Parques nuevos")} (${pend.length})</h3>
    ${pend.length?`<div class="list">${pend.map(([id,p])=>`<div class="modrow"><button type="button" class="linkish" data-open="${esc(id)}"><b>${esc(p.nombre)}</b><br><span class="note">${esc([p.ciudad,p.pais].filter(Boolean).join(", "))} · ${fmtDate(p.creado)} · ${t("{n} fotos",{n:(p.fotos||[]).length})}</span></button>
      <div class="row"><button class="btn primary" type="button" data-ok="${esc(id)}">${t("Aprobar")}</button><button class="btn danger ghost" type="button" data-no="${esc(id)}">${t("Rechazar")}</button></div></div>`).join("")}</div>`:`<p class="muted">${t("No hay parques pendientes.")}</p>`}
    <h3>${t("Avisos abiertos")} (${reps.length})</h3>
    ${reps.length?`<div class="list">${reps.map(c=>{const p=S.parks.get(c.parque);return `<div class="modrow"><button type="button" class="linkish" data-open="${esc(c.parque)}"><b>⚠ ${esc(t(TIPOS[c.tipo]))}</b> · ${esc(p?p.nombre:t("Parque borrado"))}<br><span class="note">${fmtDate(c.creado)}${c.texto?" · “"+esc(c.texto)+"”":""}</span></button>
      <div class="row"><button class="btn" type="button" data-res="${esc(c.id)}">${t("Marcar resuelto")}</button></div></div>`}).join("")}</div>`:`<p class="muted">${t("No hay avisos abiertos.")}</p>`}
    <button class="btn ghost" type="button" id="logout">${t("Cerrar sesión de administración")}</button>
  </div>`;
  $("#back").addEventListener("click",backToList);
  panel.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>openPark(b.dataset.open)));
  panel.querySelectorAll("[data-ok]").forEach(b=>b.addEventListener("click",()=>approve(b.dataset.ok,b)));
  panel.querySelectorAll("[data-res]").forEach(b=>b.addEventListener("click",()=>resolveReport(b.dataset.res,b)));
  panel.querySelectorAll("[data-no]").forEach(b=>b.addEventListener("click",async()=>{
    const id=b.dataset.no,p=S.parks.get(id);
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=t("¿Seguro? Pulsa otra vez");return}
    try{await API.deletePark(id,p);S.parks.delete(id);render()}catch(e){flash(b,t("No se pudo borrar"))}
  }));
  $("#logout").addEventListener("click",async()=>{await API.logout();S.view="lista";await load()});
}
async function afterLogin(){await load();if(API.admin)openAdmin();else render()}

/* =====================================================================
   Alta de parque
   ===================================================================== */
let photoFiles=[];
function startNew(){S.view="nuevo";S.sel=null;S.draft=null;photoFiles=[];clearDraft();setSheet("mid");render();panel.scrollTop=0}
function renderNew(){
  setHash("");
  panel.innerHTML=`<form class="view" id="form" novalidate>
    <button class="back" type="button" id="back">← ${t("Cancelar")}</button>
    <div><div class="eyebrow">${t("Nuevo parque")}</div><h2>${t("Marca un parque")}</h2></div>
    ${demoBanner()}
    ${S.offline?`<div class="banner">${t("Estás sin conexión. Podrás enviar el parque cuando vuelvas a tener internet.")}</div>`:""}
    <div class="loc-box">
      <h3>${t("1. Ubicación exacta")}</h3>
      <button class="btn primary" type="button" id="geoBtn">${svgI("locate",16)} ${t("Usar mi ubicación actual")}</button>
      <div class="note" id="geoMsg" hidden></div>
      <p class="note" style="margin:0">${t("O toca el sitio en el mapa (con zoom verás las calles) y arrastra el pin verde para afinar. También puedes pegar un enlace de Google Maps o unas coordenadas.")}</p>
      <div class="search"><input type="text" id="paste" placeholder="${esc(t("Enlace de Google Maps o coordenadas"))}" aria-label="${esc(t("Enlace o coordenadas"))}"><button class="btn" type="button" id="pasteBtn">${t("Usar")}</button></div>
      <div class="note err" id="pasteErr" hidden></div>
      <div class="loc-status" id="locStatus"></div>
    </div>
    <h3>${t("2. Datos del parque")}</h3>
    <label class="f" for="nombre">${t("Nombre")}<input type="text" id="nombre" maxlength="80" placeholder="${esc(t("Ej.: Street Workout del parque central"))}" required></label>
    <div class="row" style="flex-wrap:nowrap">
      <label class="f" for="ciudad" style="flex:1;min-width:0">${t("Ciudad")}<input type="text" id="ciudad" maxlength="80"></label>
      <label class="f" for="pais" style="flex:1;min-width:0">${t("País")}<input type="text" id="pais" maxlength="60"></label>
    </div>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">${t("Equipamiento")}</legend>
      <div class="checkgrid">${EQUIP.map(([k,l])=>`<label><input type="checkbox" name="eq" value="${k}">${esc(t(l))}</label>`).join("")}</div></fieldset>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">${t("Servicios")}</legend>
      <div class="checkgrid">${EXTRAS.map(([k,l])=>`<label><input type="checkbox" name="ex" value="${k}">${esc(t(l))}</label>`).join("")}</div></fieldset>
    <label class="f" for="desc">${t("Notas")} <span class="hint">${t("Estado de las barras, horarios, cómo llegar…")}</span><textarea id="desc" maxlength="600"></textarea></label>
    <h3>${t("3. Fotos (hasta {n})",{n:MAX_PHOTOS})}</h3>
    <div class="photos" id="photos"></div><input type="file" id="file" accept="image/*" multiple hidden>
    <p class="note" style="margin:0">${API.demo?"":t("Los parques nuevos se revisan antes de aparecer para todo el mundo.")+" "}${t("No subas fotos en las que se reconozca a otras personas.")}</p>
    <div class="err" id="formErr" hidden></div>
    <button class="btn primary" type="submit" id="save">${API.demo?t("Guardar parque"):t("Enviar parque")}</button>
  </form>`;
  $("#back").addEventListener("click",backToList);
  const doPaste=()=>{const v=$("#paste").value.trim();const c=parseCoords(v);const e=$("#pasteErr");
    if(!v){e.hidden=true;return}
    if(c){e.hidden=true;setDraft(c.lat,c.lng,true)}
    else{e.hidden=false;e.textContent=/goo\.gl|maps\.app/.test($("#paste").value)?t("Los enlaces cortos no incluyen las coordenadas. Ábrelo y copia la dirección completa del navegador, o mantén pulsado el punto en Google Maps y copia las coordenadas."):t("No encuentro coordenadas. Prueba con algo como 40.4168, -3.7038.")}};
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
  const show=(s,isErr)=>{msg.hidden=false;msg.className="note"+(isErr?" err":"");msg.textContent=s};
  const fallback=t("Alternativa: toca el sitio en el mapa o pega unas coordenadas abajo.");
  if(!navigator.geolocation){show(t("Este navegador no permite compartir la ubicación.")+" "+fallback,true);return}
  btn.disabled=true;btn.textContent=t("Buscando tu ubicación…");
  const done=()=>{btn.disabled=false;btn.innerHTML=svgI("locate",16)+" "+esc(t("Usar mi ubicación actual"))};
  navigator.geolocation.getCurrentPosition(pos=>{
    done();const c=pos.coords;S.myPos={lat:c.latitude,lng:c.longitude};setDraft(c.latitude,c.longitude,true);
    show(t("Ubicación encontrada (precisión aprox. {m} m). Arrastra el pin verde si hace falta afinar.",{m:Math.round(c.accuracy)}),false);
  },err=>{
    done();
    show((err&&err.code===1?t("No has dado permiso para usar tu ubicación."):err&&err.code===3?t("Tu ubicación ha tardado demasiado."):t("No se pudo obtener tu ubicación."))+" "+fallback,true);
  },{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
}
function updateLocBox(){
  const st=$("#locStatus");if(!st)return;
  const d=S.draft;
  if(!d){st.innerHTML=`<span class="dot"></span><span>${t("Aún no has marcado el sitio")}</span>`;return}
  const pe=$("#pasteErr");if(pe)pe.hidden=true; // ya hay ubicación (GPS, mapa o enlace): el aviso del enlace ya no aplica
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
    if(pf){const im=document.createElement("img");im.src=pf.url;im.alt=t("Foto {n}",{n:i+1});d.appendChild(im);
      const x=document.createElement("button");x.type="button";x.className="x";x.textContent="×";x.setAttribute("aria-label",t("Quitar foto {n}",{n:i+1}));
      x.addEventListener("click",()=>{URL.revokeObjectURL(pf.url);photoFiles.splice(i,1);drawPhotos()});d.appendChild(x)}
    else{d.type="button";d.textContent=i===photoFiles.length?t("+ Añadir foto"):"";d.addEventListener("click",()=>$("#file").click())}
    box.appendChild(d);
  }
}
async function save(){
  const err=$("#formErr"),btn=$("#save"),label=btn.textContent;err.hidden=true;
  const nombre=$("#nombre").value.trim();
  const fail=m=>{err.hidden=false;err.textContent=m;btn.disabled=false;btn.textContent=label};
  if(!S.draft)return fail(t("Marca la ubicación: usa tu ubicación, toca el mapa o pega unas coordenadas."));
  if(!nombre)return fail(t("Escribe un nombre para el parque."));
  if(!API.demo&&navigator.onLine===false)return fail(t("Estás sin conexión. Inténtalo cuando vuelvas a tener internet."));
  btn.disabled=true;btn.textContent=t("Preparando fotos…");
  let blobs;
  try{blobs=[];for(const pf of photoFiles)blobs.push(await compress(pf.file,API.demo?900:1600))}
  catch(e){return fail(t("Una de las fotos no se puede leer. Usa JPG o PNG."))}
  const data={nombre,ciudad:$("#ciudad").value.trim(),pais:$("#pais").value.trim(),lat:S.draft.lat,lng:S.draft.lng,
    equipamiento:[...document.querySelectorAll('input[name=eq]:checked')].map(i=>i.value),
    extras:[...document.querySelectorAll('input[name=ex]:checked')].map(i=>i.value),
    descripcion:$("#desc").value.trim()};
  try{
    const [id,p]=await API.addPark(data,blobs,i=>{btn.textContent=t("Subiendo foto {a} de {b}…",{a:i+1,b:blobs.length})});
    photoFiles.forEach(p=>URL.revokeObjectURL(p.url));photoFiles=[];
    S.parks.set(id,p);S.draft=null;clearDraft();saveCache();openPark(id);
  }catch(e){
    const c=e&&e.code;
    fail(c==="quota"?t("El almacenamiento de este navegador está lleno (modo demostración). Prueba con menos fotos.")
      :c==="photo"?t("No se pudo subir una foto. Revisa la conexión e inténtalo de nuevo.")
      :c==="auth"?t("No se pudo iniciar la sesión anónima. Inténtalo de nuevo en un momento.")
      :/row-level|limit/i.test(e&&e.message||"")?t("Has añadido muchos parques hoy. Inténtalo mañana.")
      :t("No se pudo guardar el parque. Inténtalo de nuevo."));
  }
}

/* =====================================================================
   Cabecera: textos, idioma, instalar app
   ===================================================================== */
$("#tagline").textContent=t("Parques de street workout de todo el mundo");
$("#addBtn").innerHTML=`<span class="lg">${esc(t("+ Añadir parque"))}</span><span class="sm">+ ${esc(t("Añadir"))}</span>`;$("#addBtn").setAttribute("aria-label",t("+ Añadir parque").replace(/^\+\s*/,""));
$("#installBtn").textContent=t("Instalar app");
$("#map").setAttribute("aria-label",t("Mapa con parques de calistenia"));
const ls=$("#lang");ls.value=lang;ls.setAttribute("aria-label",t("Idioma"));
ls.addEventListener("change",()=>window.I18N.setLang(ls.value));
$("#addBtn").addEventListener("click",startNew);

/* Panel que sube desde abajo en el celular: tres alturas (bajo, medio, alto); se arrastra o se toca la barrita. */
const mainEl=$("main"),sheet=$("#sheet"),grab=$("#grab");
const mobileMQ=window.matchMedia?matchMedia("(max-width:760px)"):{matches:false,addEventListener(){}};
const SHEET={low:.2,mid:.5,full:.85};
let sheetState="mid";
function setSheet(st){sheetState=st;mainEl.style.setProperty("--sheet-h",(SHEET[st]*100)+"%");grab.setAttribute("aria-expanded",String(st==="full"))}
function mapPad(){return mobileMQ.matches?{bottom:Math.round(mainEl.clientHeight*SHEET[sheetState]),top:0,left:0,right:0}:{top:0,bottom:0,left:0,right:0}}
grab.addEventListener("click",()=>{if(grab.dataset.dragged){delete grab.dataset.dragged;return}setSheet(sheetState==="full"?"low":sheetState==="low"?"mid":"full")});
let drag=null;
grab.addEventListener("pointerdown",e=>{if(!mobileMQ.matches)return;drag={y:e.clientY,h:sheet.getBoundingClientRect().height,moved:false};grab.setPointerCapture(e.pointerId)});
grab.addEventListener("pointermove",e=>{if(!drag)return;const dy=drag.y-e.clientY;if(Math.abs(dy)>4)drag.moved=true;if(!drag.moved)return;
  sheet.classList.add("dragging");mainEl.classList.add("dragging");const H=mainEl.clientHeight;const h=Math.max(H*.12,Math.min(H*.95,drag.h+dy));mainEl.style.setProperty("--sheet-h",h+"px")});
grab.addEventListener("pointerup",()=>{if(!drag)return;sheet.classList.remove("dragging");mainEl.classList.remove("dragging");
  if(drag.moved){grab.dataset.dragged="1";const f=sheet.getBoundingClientRect().height/mainEl.clientHeight;let best="mid",bd=9;for(const k in SHEET){const d=Math.abs(SHEET[k]-f);if(d<bd){bd=d;best=k}}setSheet(best)}
  drag=null});
grab.addEventListener("pointercancel",()=>{if(drag){sheet.classList.remove("dragging");mainEl.classList.remove("dragging");setSheet(sheetState);drag=null}});
grab.addEventListener("keydown",e=>{if(e.key==="ArrowUp"){e.preventDefault();setSheet(sheetState==="low"?"mid":"full")}if(e.key==="ArrowDown"){e.preventDefault();setSheet(sheetState==="full"?"mid":"low")}});
grab.setAttribute("aria-label",t("Subir o bajar el panel"));
setSheet("mid");
$("#adminBtn").addEventListener("click",openAdmin);

/* =====================================================================
   App instalable (PWA) y uso sin conexión
   ===================================================================== */
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){
  // Cuando se publica una versión nueva, la página se recarga sola una vez para usarla.
  const hadSW=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadSW&&!reloaded&&S.view!=="nuevo"){reloaded=true;location.reload()}});
  navigator.serviceWorker.register("sw.js").then(r=>r.update()).catch(()=>{});
}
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
    else S.error=t("Revisa tu conexión e inténtalo de nuevo.");
  }
  if(firstLoad&&S.loaded){
    firstLoad=false;
    if(routeFromHash())return;
    if(S.parks.size){
      const b=new maplibregl.LngLatBounds();S.parks.forEach(p=>b.extend([p.lng,p.lat]));
      if(S.parks.size===1)map.jumpTo({center:b.getCenter(),zoom:14});else map.fitBounds(b,{padding:40,maxZoom:14,duration:0});
    }
  }
  if(S.view!=="nuevo")render();else{$("#count").textContent=nParks(S.parks.size);syncMap()}
}
function routeFromHash(){
  const h=location.hash||"";
  const m=h.match(/^#p-([A-Za-z0-9-]+)$/);
  if(m&&S.parks.has(m[1])){openPark(m[1]);return true}
  if(h==="#admin"){openAdmin();return true}
  return false;
}
window.addEventListener("hashchange",()=>{if(S.loaded)routeFromHash()});
load();
})();
