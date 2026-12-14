(function(){
"use strict";
const {t,lang}=window.I18N;
const EQUIP=[["barra-alta","Barra alta / dominadas"],["paralelas","Paralelas"],["barras-bajas","Barras bajas (remo)"],["fondos","Barras de fondos"],["espalderas","Espalderas"],["pasamanos","Pasamanos"],["anillas","Anillas"],["banco","Banco de abdominales"],["muscle-up","Barra muscle-up"],["caucho","Suelo de caucho"]];
const EXTRAS=[["luz","Iluminación nocturna"],["agua","Fuente de agua"],["sombra","Sombra o techado"],["gratis","Gratis 24 h"]];
const LABEL=Object.fromEntries(EQUIP.concat(EXTRAS));
const lbl=k=>LABEL[k]?t(LABEL[k]):k;
const TIPOS={comentario:"Comentario",danado:"Está dañado",cerrado:"Está cerrado"};
const MAX_PHOTOS=5;
const ESPEC=[["principiantes","Principiantes"],["fuerza","Fuerza y dominadas"],["skills","Skills (muscle-up, front lever, planche)"],["parada","Parada de manos"],["movilidad","Movilidad y flexibilidad"],["peso","Bajar de peso"],["ninos","Niños y jóvenes"],["mayores","Personas mayores"],["online","También online"]];
const ESPEC_L=Object.fromEntries(ESPEC);
const MAX_TR_PARKS=5;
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
const pad2=n=>String(n).padStart(2,"0");
const isoDate=d=>d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
const hoyISO=()=>isoDate(new Date());
// Suma un mes a una fecha AAAA-MM-DD (si ya venció o no hay fecha, cuenta desde hoy).
function sumarMes(iso){const h=hoyISO();const b=iso&&iso>h?iso:h;const [y,m,d]=b.split("-").map(Number);const x=new Date(y,m,d);if(x.getDate()!==d)x.setDate(0);return isoDate(x)}
const fmtISO=iso=>{const [y,m,d]=String(iso).split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString(lang,{day:"numeric",month:"long",year:"numeric"})};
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
  locate:["M12 2v3M12 19v3M2 12h3M19 12h3","M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0z"],
  liga:["M4 12c0-3.3 3.6-6 8-6s8 2.7 8 6-3.6 6-8 6-8-2.7-8-6z","M7 12c0-1.7 2.2-3 5-3s5 1.3 5 3-2.2 3-5 3-5-1.3-5-3z"],
  pesa:["M9 7a3 3 0 0 1 6 0","M7 9h10l1.5 11h-13z"],
  mano:["M7 11V5.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L4 15.5a1.5 1.5 0 0 1 2.5-1.7L7 14.5"]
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
  // Entrenadores: la lista pública sale de la vista entrenadores_publicos (sin email); el perfil propio y el panel admin leen la tabla.
  const fromTr=r=>({id:r.id,usuario:r.usuario,nombre:r.nombre,foto:r.foto||"",bio:r.bio||"",especialidades:r.especialidades||[],precio:r.precio||"",
    whatsapp:r.whatsapp||"",instagram:r.instagram||"",email:r.email||"",parques:r.parques||[],estado:r.estado||"aprobado",pagadoHasta:r.pagado_hasta||null,regalo:!!r.regalo,mpEstado:r.mp_estado||"",creado:Date.parse(r.creado)||0});
  const toTr=d=>({nombre:d.nombre,bio:d.bio,especialidades:d.especialidades,precio:d.precio,whatsapp:d.whatsapp,instagram:d.instagram,email:d.email,parques:d.parques});
  B.loadTrainers=async()=>chk(await sb.from("entrenadores_publicos").select("*").limit(5000)).map(fromTr);
  B.myTrainer=async()=>{if(!B.me)return null;const d=chk(await sb.from("entrenadores").select("*").eq("usuario",B.me).maybeSingle());return d?fromTr(d):null};
  B.allTrainers=async()=>chk(await sb.from("entrenadores").select("*").order("creado",{ascending:false}).limit(5000)).map(fromTr);
  B.saveTrainer=async(d,blob,prev)=>{
    const me=await ensureUser();const row=toTr(d);let nueva=null;
    if(blob){nueva=me+"/entrenador-"+uuid()+".jpg";
      const {error}=await sb.storage.from("fotos").upload(nueva,blob,{contentType:"image/jpeg",upsert:false});
      if(error)throw Object.assign(new Error(error.message),{code:"photo"});row.foto=nueva}
    const q=prev?sb.from("entrenadores").update(row).eq("id",prev.id):sb.from("entrenadores").insert(row);
    const {data,error}=await q.select().single();
    if(error){if(nueva)sb.storage.from("fotos").remove([nueva]);throw error}
    if(nueva&&prev&&prev.foto)sb.storage.from("fotos").remove([prev.foto]);
    return fromTr(data);
  };
  B.adminTrainer=async(id,patch)=>{const row={};if("estado" in patch)row.estado=patch.estado;if("pagadoHasta" in patch)row.pagado_hasta=patch.pagadoHasta;
    return fromTr(chk(await sb.from("entrenadores").update(row).eq("id",id).select().single()))};
  // Mercado Pago (supabase/functions/mercadopago): "suscribir" devuelve el enlace de pago; "revisar" activa los meses ya cobrados.
  B.mp=async(accion,extra)=>{await ensureUser();
    const {data,error}=await sb.functions.invoke("mercadopago",{body:{accion,...(extra||{})}});
    if(error){let j=null;try{j=await error.context.json()}catch(e){}throw Object.assign(new Error((j&&j.detalle)||error.message),{code:(j&&j.error)||"red"})}
    return data};
  B.deleteTrainer=async tr=>{const {error,count}=await sb.from("entrenadores").delete({count:"exact"}).eq("id",tr.id);
    if(error)throw error;if(!count)throw Object.assign(new Error("forbidden"),{code:"forbidden"});if(tr.foto)sb.storage.from("fotos").remove([tr.foto])};
  // Comunidad (supabase/comunidad.sql): apodos, check-ins, juntadas y retos con video.
  B.loadAtletas=async()=>chk(await sb.from("atletas").select("usuario,apodo").limit(50000));
  B.saveApodo=async apodo=>{const me=await ensureUser();chk(await sb.from("atletas").upsert({usuario:me,apodo},{onConflict:"usuario"}));return me};
  B.checkin=async(parque,dia,lat,lng)=>{await ensureUser();chk(await sb.rpc("hacer_checkin",{p_parque:parque,p_dia:dia,p_lat:lat,p_lng:lng}))};
  B.myCheckins=async()=>B.me?chk(await sb.from("checkins").select("parque,dia").eq("usuario",B.me).order("dia",{ascending:false}).limit(3000)):[];
  B.parkCheckins=async(parque,desde)=>chk(await sb.from("checkins").select("usuario,dia").eq("parque",parque).gte("dia",desde).limit(20000));
  const fromJ=r=>({id:r.id,parque:r.parque,usuario:r.usuario,titulo:r.titulo,cuando:Date.parse(r.cuando)||0,nota:r.nota||"",asistentes:(r.juntada_asistentes||[]).map(a=>a.usuario)});
  B.loadJuntadas=async()=>chk(await sb.from("juntadas").select("*,juntada_asistentes(usuario)").gte("cuando",new Date(Date.now()-3*3600e3).toISOString()).order("cuando").limit(3000)).map(fromJ);
  B.addJuntada=async d=>{
    const me=await ensureUser();
    const r=chk(await sb.from("juntadas").insert({parque:d.parque,titulo:d.titulo,cuando:new Date(d.cuando).toISOString(),nota:d.nota}).select().single());
    await sb.from("juntada_asistentes").insert({juntada:r.id});
    return fromJ({...r,juntada_asistentes:[{usuario:me}]});
  };
  B.joinJuntada=async id=>{await ensureUser();chk(await sb.from("juntada_asistentes").insert({juntada:id}))};
  B.leaveJuntada=async id=>{chk(await sb.from("juntada_asistentes").delete().eq("juntada",id).eq("usuario",B.me))};
  const delOne=async(tabla,id)=>{const {error,count}=await sb.from(tabla).delete({count:"exact"}).eq("id",id);if(error)throw error;if(!count)throw Object.assign(new Error("forbidden"),{code:"forbidden"})};
  B.deleteJuntada=id=>delOne("juntadas",id);
  const fromM=r=>({id:r.id,reto:r.reto,parque:r.parque,usuario:r.usuario,valor:r.valor,video:r.video,creado:Date.parse(r.creado)||0});
  B.loadMarcas=async()=>chk(await sb.from("marcas").select("*").order("valor",{ascending:false}).limit(20000)).map(fromM);
  B.addMarca=async d=>{await ensureUser();return fromM(chk(await sb.from("marcas").insert({reto:d.reto,parque:d.parque,valor:d.valor,video:d.video}).select().single()))};
  B.deleteMarca=id=>delOne("marcas",id);
  // Vistas por parque (supabase/vistas.sql): sumar no necesita cuenta; leer, solo la administración.
  B.addView=async parque=>{await sb.rpc("sumar_vista",{p_parque:parque})};
  B.topViews=async dias=>chk(await sb.rpc("parques_mas_vistos",{dias}));
  // Visitas de la web desde Cloudflare Web Analytics (Edge Function supabase/functions/estadisticas, solo admin).
  B.webStats=async dias=>{
    const {data,error}=await sb.functions.invoke("estadisticas",{body:{dias}});
    if(error){let m="";try{m=(await error.context.json()).error||""}catch(e){}
      throw Object.assign(new Error(m||error.message),{code:m?"cf":"off"})}
    return data;
  };
  // Fotos de visitantes en parques existentes (supabase/fotos-visitantes.sql): quedan pendientes hasta que la administración las aprueba.
  const fromFp=r=>({id:r.id,parque:r.parque,usuario:r.usuario,ruta:r.ruta,creado:Date.parse(r.creado)||0});
  B.addPhotos=async(parque,blobs,progress)=>{
    const me=await ensureUser();const subidas=[];
    try{
      for(let i=0;i<blobs.length;i++){
        progress&&progress(i);
        const ruta=me+"/"+uuid()+".jpg";
        const {error}=await sb.storage.from("fotos").upload(ruta,blobs[i],{contentType:"image/jpeg",upsert:false});
        if(error)throw Object.assign(new Error(error.message),{code:"photo"});
        const r=await sb.from("fotos_pendientes").insert({parque,ruta}).select().single();
        if(r.error){sb.storage.from("fotos").remove([ruta]);throw r.error}
        subidas.push(fromFp(r.data));
      }
    }catch(e){e.sent=subidas.length;throw e}
    // La administración no se modera a sí misma: sus fotos se publican al tiro.
    let fotos=null;if(B.admin)for(const f of subidas)fotos=chk(await sb.rpc("aprobar_foto",{p_id:f.id}));
    return {pendientes:B.admin?[]:subidas,fotos};
  };
  B.parkPendingPhotos=async parque=>B.me?chk(await sb.from("fotos_pendientes").select("*").eq("parque",parque).order("creado").limit(10)).map(fromFp):[];
  B.loadPendingPhotos=async()=>chk(await sb.from("fotos_pendientes").select("*").order("creado").limit(500)).map(fromFp);
  B.approvePhoto=async id=>chk(await sb.rpc("aprobar_foto",{p_id:id}));
  B.rejectPhoto=async f=>{const {error,count}=await sb.from("fotos_pendientes").delete({count:"exact"}).eq("id",f.id);
    if(error)throw error;if(!count)throw Object.assign(new Error("forbidden"),{code:"forbidden"});sb.storage.from("fotos").remove([f.ruta])};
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
  // En modo demostración el perfil de entrenador se publica al momento, como si ya estuviera pagado.
  const TK=K+"-entrenadores";
  const readT=()=>{try{return JSON.parse(localStorage.getItem(TK))||{}}catch(e){return{}}};
  const writeT=d=>{try{localStorage.setItem(TK,JSON.stringify(d))}catch(e){throw Object.assign(new Error("full"),{code:"quota"})}};
  B.loadTrainers=async()=>Object.values(readT()).filter(x=>x.estado==="aprobado"&&x.pagadoHasta>=hoyISO());
  B.myTrainer=async()=>readT()[B.me]||null;
  B.allTrainers=async()=>Object.values(readT());
  B.saveTrainer=async(d,blob,prev)=>{
    const db=readT();const tr={...(prev||{id:uuid(),usuario:B.me,creado:Date.now(),estado:"aprobado",pagadoHasta:sumarMes(hoyISO())}),...d};
    if(blob)tr.foto=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(blob)});
    db[B.me]=tr;writeT(db);return tr;
  };
  B.deleteTrainer=async tr=>{const db=readT();delete db[tr.usuario];writeT(db)};
  // Comunidad en modo demostración: todo en este navegador.
  const CK=K+"-comunidad";
  const readC=()=>{try{const d=JSON.parse(localStorage.getItem(CK))||{};return{atletas:d.atletas||{},checkins:d.checkins||[],juntadas:d.juntadas||[],marcas:d.marcas||[]}}catch(e){return{atletas:{},checkins:[],juntadas:[],marcas:[]}}};
  const writeC=d=>{try{localStorage.setItem(CK,JSON.stringify(d))}catch(e){throw Object.assign(new Error("full"),{code:"quota"})}};
  B.loadAtletas=async()=>Object.entries(readC().atletas).map(([usuario,apodo])=>({usuario,apodo}));
  B.saveApodo=async apodo=>{const d=readC();if(Object.entries(d.atletas).some(([u,a])=>u!==B.me&&a.toLowerCase()===apodo.toLowerCase()))throw new Error("duplicate");d.atletas[B.me]=apodo;writeC(d);return B.me};
  B.checkin=async(parque,dia)=>{const d=readC();if(!d.checkins.some(c=>c.parque===parque&&c.usuario===B.me&&c.dia===dia))d.checkins.push({parque,usuario:B.me,dia});writeC(d)};
  B.myCheckins=async()=>readC().checkins.filter(c=>c.usuario===B.me);
  B.parkCheckins=async(parque,desde)=>readC().checkins.filter(c=>c.parque===parque&&c.dia>=desde);
  B.loadJuntadas=async()=>readC().juntadas.filter(j=>j.cuando>Date.now()-3*3600e3).sort((a,b)=>a.cuando-b.cuando);
  B.addJuntada=async x=>{const d=readC();const j={id:uuid(),usuario:B.me,asistentes:[B.me],...x};d.juntadas.push(j);writeC(d);return j};
  B.joinJuntada=async id=>{const d=readC();d.juntadas.forEach(j=>{if(j.id===id&&!j.asistentes.includes(B.me))j.asistentes.push(B.me)});writeC(d)};
  B.leaveJuntada=async id=>{const d=readC();d.juntadas.forEach(j=>{if(j.id===id)j.asistentes=j.asistentes.filter(u=>u!==B.me)});writeC(d)};
  B.deleteJuntada=async id=>{const d=readC();d.juntadas=d.juntadas.filter(j=>j.id!==id);writeC(d)};
  B.loadMarcas=async()=>readC().marcas;
  B.addMarca=async x=>{const d=readC();const m={id:uuid(),usuario:B.me,creado:Date.now(),...x};d.marcas.push(m);writeC(d);return m};
  B.deleteMarca=async id=>{const d=readC();d.marcas=d.marcas.filter(m=>m.id!==id);writeC(d)};
  B.addView=async()=>{};
  B.topViews=async()=>[];
  B.webStats=async()=>{throw Object.assign(new Error("demo"),{code:"off"})};
  // En modo demostración las fotos nuevas se agregan al parque al momento.
  B.addPhotos=async(parque,blobs,progress)=>{
    const db=read();const p=db.parks[parque];if(!p)throw new Error("not found");
    for(let i=0;i<blobs.length&&(p.fotos||[]).length<MAX_PHOTOS;i++){progress&&progress(i);
      p.fotos=(p.fotos||[]).concat(await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(blobs[i])}))}
    write(db);return {pendientes:[],fotos:p.fotos};
  };
  B.parkPendingPhotos=async()=>[];
  B.loadPendingPhotos=async()=>[];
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
  draft:null,myPos:null,geoMsg:"",tab:"info",filtersOpen:false,trainers:[],allTr:[],mine:undefined,trParks:[],trQ:"",
  atletas:new Map(),myCk:[],juntadas:[],marcas:null,marcasErr:false,parkCk:{},comOff:false,reto:"dominadas",retoScope:"",retoPark:null,retoOk:null,apodoAsk:null,
  pendPh:{},addPh:null,pendAll:undefined};
const TRCFG=CFG.entrenadores||{};
const trainersFor=id=>S.trainers.filter(x=>(x.parques||[]).includes(id));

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
// "Moderar (n)": n = parques, avisos y entrenadores por revisar.
function modLabel(){const n=[...S.parks.values()].filter(p=>p.estado==="pendiente").length+S.reports.length+S.allTr.filter(x=>x.estado==="pendiente").length;return t("Moderar")+(n?" ("+n+")":"")}
function render(){
  $("#count").textContent=S.loaded?nParks(S.parks.size):(S.error?t("Sin conexión"):t("Cargando…"));
  const ab=$("#adminBtn");ab.hidden=!API.admin;ab.textContent=modLabel();
  syncMap();
  if(S.view==="detalle")renderDetail();else if(S.view==="nuevo")renderNew();else if(S.view==="admin")renderAdmin();else if(S.view==="entrenador")renderTrainer();
  else if(S.view==="retos")renderRetos();else if(S.view==="perfil")renderPerfil();else if(S.view==="tienda")renderTienda();else renderList();
}
const demoBanner=()=>API.demo?`<div class="banner"><b>${t("Modo demostración.")}</b> ${t("Esta web aún no está conectada a la base de datos pública: los parques que añadas se guardan solo en este navegador.")}</div>`:"";
const offlineBanner=()=>S.offline?`<div class="banner">${t("Sin conexión: estás viendo los últimos parques guardados en este dispositivo.")}</div>`:"";

function renderList(){
  if(S.view!=="lista")return;
  if(S.loaded)setHash(""); // antes de cargar no se borra: así funcionan los enlaces directos (#p-…, #admin, #entrenador)
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  let arr=[...S.parks.entries()].map(([id,p])=>({id,p,d:km(ref,p),r:rating(id),a:alertsFor(id),tr:trainersFor(id).length}));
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
      ${x.tr?`<span class="tag coach">${esc(t(x.tr===1?"{n} entrenador":"{n} entrenadores",{n:x.tr}))}</span>`:""}
      <span class="item-meta"><span>${esc([x.p.ciudad,x.p.pais].filter(Boolean).join(", ")||t("Sin ciudad"))}</span>${S.sort==="cerca"?`<span class="mono">${fmtKm(x.d)}</span>`:""}</span>
      <span class="item-meta">${x.r.n?`<span class="stars">${starStr(x.r.avg)}</span><span>${fmtAvg(x.r.avg)} (${x.r.n})</span>`:`<span>${t("Sin valoraciones")}</span>`}<span>${t("{n} elementos",{n:(x.p.equipamiento||[]).length})}</span></span></span></button>`}).join("")}</div>`;
  panel.innerHTML=`<div class="view">
    ${demoBanner()}${offlineBanner()}
    <div class="search"><input type="search" id="q" placeholder="${esc(t("Buscar parque, ciudad o país"))}" value="${esc(S.q)}" aria-label="${esc(t("Buscar parques"))}" enterkeyhint="search"><button class="btn" type="button" id="near">${svgI("locate",16)} ${t("Cerca de mí")}</button></div>
    <div class="note" id="geoNote"${S.geoMsg?"":" hidden"}>${esc(S.geoMsg)}</div>
    ${API.admin?`<button class="btn adminbar" type="button" id="goAdmin">🛡 ${esc(modLabel())}</button>`:""}
    ${navRow()}
    ${q||nf?"":coachCta()+nearCard()+juntadasCerca()}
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
    ${q||nf?"":countryCta()}
    ${API.demo?"":`<p class="note foot"><a href="#admin" id="adminLink">${API.admin?esc(modLabel()):t("Acceso de moderación")}</a></p>`}
    ${contacto()}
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
  const tl=$("#trLink");tl&&tl.addEventListener("click",()=>openTrainer());
  const on=(sel,fn)=>{const el=$(sel);el&&el.addEventListener("click",fn)};
  on("#near3",nearMe);on("#goRetos",()=>openRetos());on("#goPerfil",openPerfil);on("#goTienda",openTienda);on("#goAdmin",openAdmin);
  on("#ctryAdd",startNew);on("#ctryRank",()=>openRetos("parques"));
  panel.querySelectorAll("[data-id3]").forEach(b=>b.addEventListener("click",()=>openPark(b.dataset.id3)));
  panel.querySelectorAll("[data-jopen]").forEach(b=>{const go=()=>{openPark(b.dataset.jopen);S.tab="juntadas";renderDetail()};b.addEventListener("click",go);b.addEventListener("keydown",e=>{if(e.key==="Enter")go()})});
}
// Contacto discreto al pie (config.js → contacto).
function contacto(){const c=CFG.contacto;if(!c||!c.whatsapp)return "";const n=String(c.whatsapp).replace(/\D/g,"");
  return `<p class="note foot contacto">${esc(c.nombre||"")} · <a href="https://wa.me/${n}" target="_blank" rel="noopener">WhatsApp ${esc(c.whatsappVisible||"+"+n)}</a></p>`}
function navRow(){
  const st=comOn()?streak():null,shop=shopItems().length;
  if(!st&&!shop)return "";
  return `<div class="navrow">${st?`<button class="navb" type="button" id="goRetos">🏆 <span>${t("Retos")}</span></button>
    <button class="navb" type="button" id="goPerfil">🔥 <span>${st.cur?esc(t(st.cur===1?"{n} día":"{n} días",{n:st.cur})):t("Tu racha")}</span></button>`:""}
    ${shop?`<button class="navb" type="button" id="goTienda">🛒 <span>${t("Tienda")}</span></button>`:""}</div>`;
}
function nearMe(){
  if(!navigator.geolocation){S.geoMsg=t("Este navegador no permite compartir la ubicación.");renderList();return}
  S.geoMsg=t("Buscando tu ubicación…");renderList();
  navigator.geolocation.getCurrentPosition(pos=>{
    S.myPos={lat:pos.coords.latitude,lng:pos.coords.longitude};S.sort="cerca";S.geoMsg="";
    fitNear();renderList();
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
  if(S.addPh&&S.addPh.id!==id)closeAddPhotos();
  setSheet("full");
  map.flyTo({center:[p.lng,p.lat],zoom:Math.max(map.getZoom(),15),padding:mapPad()});
  render();panel.scrollTop=0;loadComments(id);loadPendPh(id);countView(id);
}
// Suma una vista al parque, una sola vez por visita (no cuenta a la administración).
const viewed=new Set();
function countView(id){if(viewed.has(id)||API.admin||API.demo||S.parks.get(id)?.estado==="pendiente")return;viewed.add(id);API.addView(id).catch(()=>{})}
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
  const nj=S.juntadas.filter(j=>j.parque===id).length;
  const tabs=[["info",t("Ficha")]].concat(comOn()&&p.estado!=="pendiente"?[["juntadas",t("Juntas")+(nj?" ("+nj+")":"")],["ranking",t("Ranking")]]:[])
    .concat([["rutinas",t("Rutinas")],["comentarios",t("Comentarios")+(coms&&coms.length?" ("+coms.length+")":"")]]);
  if(!tabs.some(x=>x[0]===S.tab))S.tab="info";
  let tabBody="";
  if(S.tab==="juntadas")tabBody=juntadasTab(id);
  else if(S.tab==="ranking"){if(!(id in S.parkCk)){S.parkCk[id]=undefined;loadParkCk(id)}ensureMarcas();tabBody=rankingTab(id)}
  else if(S.tab==="rutinas"){
    const rs=rutinas(p.equipamiento||[]);
    tabBody=`<p class="note" style="margin:0">${t("Circuitos pensados para el equipamiento de este parque. Calienta 5-10 minutos antes y ajusta las repeticiones a tu nivel.")}</p>
      ${rs[0].sinTraccion?`<div class="banner">${t("Este parque no tiene marcada ninguna barra para dominadas o remo, así que las rutinas usan sobre todo ejercicios de suelo.")}</div>`:""}
      ${rs.map(x=>`<div class="routine"><h3>${esc(t(x.nombre))}</h3><p class="note">${esc(t(x.nota))}</p><ol>${x.ej.map(e=>`<li><span>${esc(t(e.t))}</span><span class="mono">${esc(t(e.d))}</span></li>`).join("")}</ol></div>`).join("")}
      ${shopItems().length?`<p class="note" style="margin:0">🛒 ${t("¿Quieres entrenar también en casa?")} <a href="#tienda" id="goShop">${t("Mira barras, anillas y ligas")}</a></p>`:""}`;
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
    ${trainersBlock(id,p)}
    ${(p.extras||[]).length?`<div><h3>${t("Servicios")}</h3><div class="chips" style="margin-top:6px">${p.extras.map(k=>`<span class="chip static">${esc(lbl(k))}</span>`).join("")}</div></div>`:""}
    <dl class="kv"><dt>${t("Coordenadas")}</dt><dd class="mono">${ll}</dd>
      ${dist?`<dt>${t("Distancia")}</dt><dd>${esc(t("{d} de ti",{d:dist}))}</dd>`:""}
      ${p.creado?`<dt>${t("Añadido")}</dt><dd>${fmtDate(p.creado)}</dd>`:""}</dl>
    <div class="row">
      <a class="btn" href="${gm}" target="_blank" rel="noopener">Google Maps</a>
      <a class="btn" href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>
      <button class="btn" type="button" id="copyll">${t("Copiar coordenadas")}</button>
    </div>
    ${(API.admin||(API.demo&&mine))?`<div class="row" id="delrow"><button class="btn danger ghost" type="button" id="del">${t("Borrar este parque")}</button></div>`:""}`;
  }
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Todos los parques")}</button>
    ${p.estado==="pendiente"?`<div class="banner">${API.admin?t("Este parque está pendiente de tu aprobación."):t("Pendiente de revisión: solo tú lo ves hasta que se apruebe.")}${API.admin?` <button class="btn primary" type="button" id="approve">${t("Aprobar")}</button>`:""}</div>`:""}
    ${alerts.length?`<div class="banner warn">⚠ ${alerts.some(a=>a.tipo==="cerrado")?t("Hay avisos de que el parque está cerrado."):t("Hay avisos de que algo está dañado.")} <a href="#" id="seeAlerts">${t("Ver avisos")}</a></div>`:""}
    ${fotos.length?`<div class="gallery" id="gal" tabindex="0" aria-label="${esc(t("Fotos del parque"))}">${fotos.map((f,i)=>`<img src="${esc(API.photoUrl(f))}" alt="${esc(t("Foto {n} de {p}",{n:i+1,p:p.nombre}))}" loading="lazy">`).join("")}</div>
      ${fotos.length>1?`<div class="galnav"><button class="btn ghost" type="button" id="gprev" aria-label="${esc(t("Foto anterior"))}">‹</button><span id="gidx">1 / ${fotos.length}</span><button class="btn ghost" type="button" id="gnext" aria-label="${esc(t("Foto siguiente"))}">›</button></div>`:""}`
      :`<div class="gallery nophoto"><div class="ph">${t("Este parque aún no tiene fotos")}</div></div>`}
    ${addPhotosBox(id,p)}
    <div class="ptitle"><h2>${esc(p.nombre)}</h2><div class="eyebrow">${svgI("pin",14)}${esc([p.ciudad,p.pais].filter(Boolean).join(", ")||t("Ubicación sin ciudad"))}${dist?" · "+esc(dist):""}</div></div>
    <div class="row" style="align-items:center;justify-content:space-between">
      <span>${r.n?`<span class="stars">${starStr(r.avg)}</span> <b>${fmtAvg(r.avg)}</b> <span class="muted">(${t(r.n===1?"{n} valoración":"{n} valoraciones",{n:r.n})})</span>`:`<span class="muted">${t("Sin valoraciones todavía")}</span>`}</span>
      <button class="btn" type="button" id="share">${svgI("share",16)} ${t("Compartir")}</button>
    </div>
    <a class="btn primary big" href="${dir}" target="_blank" rel="noopener">${svgI("nav",18)} ${t("Cómo llegar")}</a>
    ${checkinBox(id,p)}
    <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${S.tab===k}">${esc(l)}</button>`).join("")}</div>
    ${tabBody}
  </div>`;
  $("#back").addEventListener("click",backToList);
  panel.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{S.tab=b.dataset.tab;S.apodoAsk=null;if(S.tab==="ranking")delete S.parkCk[id];renderDetail()}));
  const ckb=$("#ckBtn");ckb&&ckb.addEventListener("click",()=>doCheckin(id));
  if(S.tab!=="juntadas")bindApodo(()=>renderDetail());
  if(S.tab==="juntadas")bindJuntadas(id);
  if(S.tab==="ranking"){const rh=$("#retoHere");rh&&rh.addEventListener("click",()=>openRetos(null,id));bindDelMarcas()}
  const gs=$("#goShop");gs&&gs.addEventListener("click",e=>{e.preventDefault();openTienda()});
  const sa=$("#seeAlerts");sa&&sa.addEventListener("click",e=>{e.preventDefault();S.tab="comentarios";renderDetail()});
  const ap=$("#approve");ap&&ap.addEventListener("click",()=>approve(id,ap));
  bindAddPhotos(id);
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
    const tc=$("#trHere");tc&&tc.addEventListener("click",e=>{e.preventDefault();openTrainer(id)});
    panel.querySelectorAll("img.tphoto").forEach(i=>i.addEventListener("error",()=>i.remove()));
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
/* Fotos de visitantes en parques que ya existen: se revisan antes de publicarse (máx. MAX_PHOTOS por parque). */
async function loadPendPh(id){
  try{S.pendPh[id]=await API.parkPendingPhotos(id)}catch(e){S.pendPh[id]="off"}
  if(S.view==="detalle"&&S.sel===id)renderDetail();
}
function closeAddPhotos(){if(S.addPh)S.addPh.files.forEach(f=>URL.revokeObjectURL(f.url));S.addPh=null}
function photoRoom(id,p){const pend=Array.isArray(S.pendPh[id])?S.pendPh[id].length:0;return Math.max(0,MAX_PHOTOS-(p.fotos||[]).length-pend)}
function addPhotosBox(id,p){
  if(p.estado==="pendiente"||S.offline)return "";
  const pend=S.pendPh[id];
  if(pend===undefined||pend==="off")return ""; // cargando, o falta ejecutar supabase/fotos-visitantes.sql
  const room=photoRoom(id,p);
  const info=pend.length?`<p class="note" style="margin:0">${API.admin?t(pend.length===1?"{n} foto de visitantes espera revisión en Moderar.":"{n} fotos de visitantes esperan revisión en Moderar.",{n:pend.length})
    :t(pend.length===1?"Tienes {n} foto esperando revisión.":"Tienes {n} fotos esperando revisión.",{n:pend.length})}</p>`:"";
  const a=S.addPh&&S.addPh.id===id?S.addPh:null;
  if(!a)return info+(room?`<button class="btn" type="button" id="addPhBtn">${t("+ Agregar fotos")}</button>`:"");
  return info+`<div class="loc-box" id="addPhBox">
    <h3>${t("Agregar fotos (hasta {n})",{n:room})}</h3>
    <div class="photos" id="aphotos"></div><input type="file" id="afile" accept="image/*" multiple hidden>
    <p class="note" style="margin:0">${API.demo||API.admin?"":t("Las fotos se revisan antes de aparecer para todo el mundo.")+" "}${t("No subas fotos en las que se reconozca a otras personas.")}</p>
    <div class="err" id="aphErr" hidden></div>
    <div class="row"><button class="btn primary" type="button" id="aphSend">${t("Enviar fotos")}</button><button class="btn ghost" type="button" id="aphNo">${t("Cancelar")}</button></div>
  </div>`;
}
function bindAddPhotos(id){
  const b=$("#addPhBtn");b&&b.addEventListener("click",()=>{closeAddPhotos();S.addPh={id,files:[]};renderDetail();$("#afile").click()});
  if(!$("#addPhBox"))return;
  const p=S.parks.get(id),room=photoRoom(id,p);
  const draw=()=>{const box=$("#aphotos");box.innerHTML="";const fs=S.addPh.files;
    for(let i=0;i<room;i++){const pf=fs[i];const d=document.createElement(pf?"div":"button");d.className="slot";
      if(pf){const im=document.createElement("img");im.src=pf.url;im.alt=t("Foto {n}",{n:i+1});d.appendChild(im);
        const x=document.createElement("button");x.type="button";x.className="x";x.textContent="×";x.setAttribute("aria-label",t("Quitar foto {n}",{n:i+1}));
        x.addEventListener("click",()=>{URL.revokeObjectURL(pf.url);fs.splice(i,1);draw()});d.appendChild(x)}
      else{d.type="button";d.textContent=i===fs.length?t("+ Añadir foto"):"";d.addEventListener("click",()=>$("#afile").click())}
      box.appendChild(d)}};
  $("#afile").addEventListener("change",e=>{for(const f of e.target.files){if(S.addPh.files.length>=room)break;if(/^image\//.test(f.type))S.addPh.files.push({file:f,url:URL.createObjectURL(f)})}e.target.value="";draw()});
  $("#aphNo").addEventListener("click",()=>{closeAddPhotos();renderDetail()});
  $("#aphSend").addEventListener("click",()=>sendPhotos(id));
  draw();
}
function phNotice(msg,warn){const m=document.createElement("div");m.className="banner"+(warn?" warn":"");m.textContent=msg;
  const at=$("#addPhBtn")||panel.querySelector(".ptitle");at&&at.before(m)}
async function sendPhotos(id){
  const err=$("#aphErr"),btn=$("#aphSend"),label=btn.textContent,a=S.addPh;err.hidden=true;
  const fail=m=>{err.hidden=false;err.textContent=m;btn.disabled=false;btn.textContent=label};
  if(!a.files.length)return fail(t("Elige al menos una foto."));
  if(!API.demo&&navigator.onLine===false)return fail(t("Estás sin conexión. Inténtalo cuando vuelvas a tener internet."));
  btn.disabled=true;btn.textContent=t("Preparando fotos…");
  let blobs;
  try{blobs=[];for(const pf of a.files)blobs.push(await compress(pf.file,API.demo?900:1600))}
  catch(e){return fail(t("Una de las fotos no se puede leer. Usa JPG o PNG."))}
  try{
    const r=await API.addPhotos(id,blobs,i=>{btn.textContent=t("Subiendo foto {a} de {b}…",{a:i+1,b:blobs.length})});
    const p=S.parks.get(id);if(p&&r.fotos)p.fotos=r.fotos;
    S.pendPh[id]=(Array.isArray(S.pendPh[id])?S.pendPh[id]:[]).concat(r.pendientes);
    closeAddPhotos();saveCache();renderDetail();
    if(r.pendientes.length)phNotice(t("¡Gracias! Tus fotos aparecerán cuando se revisen."));
  }catch(e){
    if(e&&e.sent){closeAddPhotos();await loadPendPh(id);phNotice(t("Se enviaron {a} de {b} fotos. Las demás no se pudieron subir.",{a:e.sent,b:blobs.length}),true);return}
    const c=e&&e.code,m=String(e&&e.message||"");
    fail(c==="quota"?t("El almacenamiento de este navegador está lleno (modo demostración). Prueba con menos fotos.")
      :c==="photo"?t("No se pudo subir una foto. Revisa la conexión e inténtalo de nuevo.")
      :c==="auth"?t("No se pudo iniciar la sesión anónima. Inténtalo de nuevo en un momento.")
      :/row-level/i.test(m)?t("Este parque ya tiene el máximo de fotos (contando las que esperan revisión), o subiste muchas fotos hoy.")
      :t("No se pudieron enviar las fotos. Inténtalo de nuevo."));
  }
}
async function resolveReport(cid,btn){
  try{await API.resolveComment(cid);S.reports=S.reports.filter(c=>c.id!==cid);Object.values(S.comments).forEach(l=>l.forEach(c=>{if(c.id===cid)c.resuelto=true}));saveCache();render()}
  catch(e){flash(btn,t("No se pudo marcar"))}
}

/* =====================================================================
   Entrenadores (perfil de pago mensual que aparece en los parques)
   ===================================================================== */
function trainerCard(x,p){
  const ini=String(x.nombre||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  const msg=encodeURIComponent(t("Hola {n}, te vi en Mapa Calistenia ({p}). Quiero información sobre tus clases.",{n:x.nombre,p:p?p.nombre:""}));
  return `<div class="trainer">
    <div class="thead">${x.foto?`<img class="tphoto" src="${esc(API.photoUrl(x.foto))}" alt="" loading="lazy">`:""}<span class="tphoto empty" aria-hidden="true">${esc(ini)}</span>
      <div><b class="tname">${esc(x.nombre)}</b>${x.precio?`<div class="tprice">${esc(x.precio)}</div>`:""}</div></div>
    ${(x.especialidades||[]).length?`<div class="chips">${x.especialidades.map(k=>`<span class="chip static">${esc(ESPEC_L[k]?t(ESPEC_L[k]):k)}</span>`).join("")}</div>`:""}
    ${x.bio?`<p class="tbio">${esc(x.bio)}</p>`:""}
    <div class="row">${x.whatsapp?`<a class="btn primary" href="https://wa.me/${esc(x.whatsapp)}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a>`:""}${x.instagram?`<a class="btn" href="https://www.instagram.com/${esc(x.instagram)}/" target="_blank" rel="noopener">Instagram</a>`:""}</div>
  </div>`;
}
function trainersBlock(id,p){
  const list=trainersFor(id);
  return `<div><h3>${t("Entrenadores en este parque")}</h3>
    ${list.length?`<div class="trainers">${list.map(x=>trainerCard(x,p)).join("")}</div>`:""}
    <p class="note" style="margin:6px 0 0">${list.length?"":t("Todavía no hay entrenadores en este parque.")+" "}<a href="#entrenador" id="trHere">${t("¿Das clases aquí? Publica tu perfil")}</a></p></div>`;
}
let trPhoto=null;
async function openTrainer(parkId){
  S.view="entrenador";S.sel=null;clearDraft();S.mine=undefined;S.trQ="";S.trOk="";S.trNote="";trPhoto=null;
  setSheet("full");render();panel.scrollTop=0;
  try{S.mine=await API.myTrainer()}catch(e){S.mine=null}
  if(S.mine&&MPON()&&S.mine.mpEstado&&!(S.mine.estado==="aprobado"&&S.mine.pagadoHasta&&S.mine.pagadoHasta>hoyISO()))mpRevisar(false);
  S.trParks=S.mine?S.mine.parques.filter(x=>S.parks.has(x)):[];
  if(parkId&&!S.trParks.includes(parkId)&&S.trParks.length<MAX_TR_PARKS)S.trParks.push(parkId);
  if(S.view==="entrenador")renderTrainer();
}
function trStatus(m){
  if(API.demo)return `<div class="banner">${t("Modo demostración: tu perfil se publica al momento en este navegador, sin pago.")}</div>`;
  const h=hoyISO(),al=m.pagadoHasta&&m.pagadoHasta>=h;
  if(m.estado==="pausado")return `<div class="banner warn">${t("Tu perfil está pausado y no aparece en el mapa. Escríbenos si crees que es un error.")}</div>`;
  if(m.estado==="aprobado"&&al)return `<div class="banner ok">✓ ${esc(t("Tu perfil está publicado hasta el {d}.",{d:fmtISO(m.pagadoHasta)}))}</div>`;
  if(m.estado==="aprobado")return `<div class="banner warn">${t("Tu perfil está inactivo: la suscripción venció el {d}, así que no aparece en el mapa. Tus datos siguen guardados; paga la mensualidad y vuelves a aparecer de inmediato.",{d:m.pagadoHasta?fmtISO(m.pagadoHasta):"—"})}</div>`;
  if(m.regalo)return `<div class="banner ok">🎁 ${esc(t("Tienes 1 mes de regalo por agregar un parque. Tu perfil se publica cuando lo revisemos, hasta el {d}.",{d:fmtISO(m.pagadoHasta)}))}</div>`;
  return `<div class="banner">${t("Recibimos tu perfil. Se publica cuando lo revisemos y se confirme el primer pago.")}</div>`;
}
const MPON=()=>!!(TRCFG.mercadoPago&&API.mp);
// Pago con Mercado Pago: suscripción que se cobra sola cada mes y activa el perfil sin intervención.
function mpBox(m){
  if(!MPON())return "";
  if(m.mpEstado==="authorized")return `<div class="banner ok">✓ ${t("Suscripción activa con Mercado Pago: se cobra sola cada mes y tu perfil se renueva solo. Puedes cancelarla en tu cuenta de Mercado Pago → Suscripciones.")}</div>
    <button class="btn" type="button" id="mpCheck">${t("Revisar pago")}</button>`;
  return `<label class="f" for="mpEmail">${t("Email de tu cuenta de Mercado Pago")} <span class="hint">${t("Tiene que ser el mismo con el que entras a Mercado Pago.")}</span>
      <input type="email" id="mpEmail" maxlength="120" autocomplete="email" value="${esc(m.email||"")}"></label>
    <button class="btn primary big" type="button" id="mpPay">${t("Pagar con Mercado Pago")}</button>
    <p class="note" style="margin:0" id="mpMsg">${t("Se cobra cada mes de forma automática con tarjeta o saldo de Mercado Pago. Tu perfil se activa solo apenas se apruebe el pago. Puedes cancelar cuando quieras.")}</p>
    ${m.mpEstado==="pending"?`<button class="btn" type="button" id="mpCheck">${t("Ya pagué: revisar pago")}</button>`:""}`;
}
function bindMp(){
  const msg=$("#mpMsg"),pay=$("#mpPay"),em=$("#mpEmail"),chk=$("#mpCheck");
  em&&em.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();pay.click()}});
  pay&&pay.addEventListener("click",async()=>{
    const email=em.value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg.innerHTML=`<span class="err">${t("Escribe un email válido.")}</span>`;em.focus();return}
    pay.disabled=true;pay.textContent=t("Abriendo Mercado Pago…");
    try{const r=await API.mp("suscribir",{email});if(!r||!r.url)throw new Error("sin url");location.href=r.url}
    catch(e){pay.disabled=false;pay.textContent=t("Pagar con Mercado Pago");
      msg.innerHTML=`<span class="err">${e.code==="ya_activa"?t("Ya tienes una suscripción activa."):t("No se pudo abrir Mercado Pago. Inténtalo de nuevo o paga por transferencia.")}</span>`}
  });
  chk&&chk.addEventListener("click",async()=>{chk.disabled=true;chk.textContent=t("Revisando…");await mpRevisar(true);
    if(S.view==="entrenador"&&$("#mpCheck")){const b=$("#mpCheck");b.disabled=false;b.textContent=t("Revisar pago")}});
}
// Pregunta a Mercado Pago por cobros que aún no se hayan anotado (por si el aviso automático tarda) y recarga el perfil.
async function mpRevisar(avisar){
  try{const r=await API.mp("revisar");
    if(r&&r.nuevos||avisar){S.mine=await API.myTrainer();try{S.trainers=await API.loadTrainers()}catch(e){}saveCache();
      if(r&&r.nuevos){S.trOk=t("¡Pago recibido! Tu perfil quedó activo.");S.trNote=""}
      else if(avisar){S.trOk="";S.trNote=t("Todavía no vemos un pago aprobado. Mercado Pago puede tardar unos minutos.")}
      if(S.view==="entrenador")renderTrainer()}}
  catch(e){if(avisar&&S.view==="entrenador"){S.trOk="";S.trNote=t("No se pudo revisar el pago. Inténtalo de nuevo en un rato.");renderTrainer()}}
}
function payBox(m){
  if(API.demo)return "";
  return `<div class="paybox"><h3>${t("Suscripción mensual")}</h3>
    ${TRCFG.precio?`<div class="pprice">${esc(TRCFG.precio)}</div>`:""}
    ${mpBox(m)}
    ${!MPON()&&TRCFG.pagoUrl?`<a class="btn primary big" href="${esc(TRCFG.pagoUrl)}" target="_blank" rel="noopener">${t("Pagar suscripción")}</a>
      <p class="note" style="margin:0">${t("Paga con el mismo email que pusiste en tu perfil para que podamos activarlo. Puedes cancelar cuando quieras.")}</p>`:""}
    ${transferBox()}
    ${!MPON()&&!TRCFG.pagoUrl&&!TRCFG.transferencia?`<p class="note" style="margin:0">${t("Te escribiremos al email de tu perfil para coordinar el pago.")}</p>`:""}
  </div>`;
}
// Datos para pagar por transferencia (config.js → entrenadores.transferencia).
function transferBox(){
  const tr=TRCFG.transferencia;if(!tr)return "";
  const rows=[[t("Nombre"),tr.nombre],["RUT",tr.rut],[t("Banco"),tr.banco],[t("Tipo de cuenta"),tr.tipo],[t("N° de cuenta"),tr.cuenta],["Email",tr.email],[t("Monto"),tr.monto]].filter(r=>r[1]);
  const plain=rows.map(r=>r[0]+": "+r[1]).join("\n");
  return `<div class="transfer"><h3>${MPON()||TRCFG.pagoUrl?t("O paga por transferencia"):t("Paga por transferencia")}</h3>
    <dl class="kv">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    <button class="btn" type="button" id="copyTr" data-copy="${esc(plain)}">${t("Copiar datos")}</button>
    <p class="note" style="margin:0">${esc(t("Cada mes, transfiere {m} y envía el comprobante a {e} con tu nombre. Activamos tu perfil apenas lo revisemos.",{m:tr.monto||TRCFG.precio||"",e:tr.email||""}))}</p>
  </div>`;
}
function giftBox(m){
  if(API.demo||(m&&m.regalo))return "";
  const own=[...S.parks.values()].filter(p=>p.creadoPor&&p.creadoPor===API.me),sent=own.length>0;
  return `<div class="banner gift">🎁 <b>${t("1 mes gratis")}</b> ${own.some(p=>p.estado==="aprobado")?t("Ya tienes un parque aprobado: al enviar tu perfil se suma 1 mes gratis."):sent?t("Ya agregaste un parque desde este dispositivo: cuando lo aprobemos, se suma 1 mes gratis a tu perfil."):t("Agrega al mapa un parque que todavía no esté (desde este mismo teléfono o navegador). Cuando lo aprobemos, se suma 1 mes gratis a tu perfil.")}${sent?"":` <a href="#" id="trGift">${t("Agregar un parque")}</a>`}</div>`;
}
function renderTrainer(){
  setHash("#entrenador");
  const m=S.mine;
  if(m===undefined){panel.innerHTML=`<div class="view"><button class="back" type="button" id="back">← ${t("Volver")}</button><p class="muted">${t("Cargando…")}</p></div>`;$("#back").addEventListener("click",backToList);return}
  const v=m||{};
  const ph=trPhoto?trPhoto.url:(v.foto?API.photoUrl(v.foto):"");
  panel.innerHTML=`<form class="view" id="trForm" novalidate>
    <button class="back" type="button" id="back">← ${t("Volver")}</button>
    <div><div class="eyebrow">${t("Entrenadores")}</div><h2>${m?t("Tu perfil de entrenador"):t("Publica tu perfil de entrenador")}</h2></div>
    ${S.trOk?`<div class="banner ok">✓ ${esc(S.trOk)}</div>`:""}${S.trNote?`<div class="banner">${esc(S.trNote)}</div>`:""}
    ${giftBox(m)}
    ${m?trStatus(m)+payBox(m):`<p class="note" style="margin:0">${t("Tu perfil aparece en la ficha de los parques donde das clases. La gente te escribe directo por WhatsApp o Instagram, sin comisiones.")}${TRCFG.precio?" "+esc(t("Cuesta {p}.",{p:TRCFG.precio})):""}</p>`}
    <h3>${t("1. Sobre ti")}</h3>
    <div class="trphoto"><button type="button" class="slot round" id="trPh" aria-label="${esc(t("Foto de perfil"))}">${ph?`<img src="${esc(ph)}" alt="">`:t("+ Foto")}</button>
      <span class="note">${t("Una foto tuya, de frente y con buena luz.")}</span></div>
    <input type="file" id="trFile" accept="image/*" hidden>
    <label class="f" for="trNombre">${t("Nombre")}<input type="text" id="trNombre" maxlength="60" value="${esc(v.nombre||"")}" placeholder="${esc(t("Ej.: Camila Rojas"))}" required></label>
    <label class="f" for="trBio">${t("Presentación")} <span class="hint">${t("Experiencia, certificaciones, horarios, a quién entrenas…")}</span><textarea id="trBio" maxlength="500">${esc(v.bio||"")}</textarea></label>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:14px;margin-bottom:6px">${t("Especialidades")}</legend>
      <div class="checkgrid">${ESPEC.map(([k,l])=>`<label><input type="checkbox" name="esp" value="${k}"${(v.especialidades||[]).includes(k)?" checked":""}>${esc(t(l))}</label>`).join("")}</div></fieldset>
    <label class="f" for="trPrecio">${t("Precio de tus clases")} <span class="hint">${t("Opcional")}</span><input type="text" id="trPrecio" maxlength="60" value="${esc(v.precio||"")}" placeholder="${esc(t("Ej.: $8.000 la clase · 1ª gratis"))}"></label>
    <h3>${t("2. Contacto")}</h3>
    <label class="f" for="trWa">WhatsApp <span class="hint">${t("Con código de país, ej. 56912345678")}</span><input type="tel" id="trWa" maxlength="20" inputmode="tel" value="${esc(v.whatsapp||"")}"></label>
    <label class="f" for="trIg">Instagram <span class="hint">${t("Tu usuario, sin @")}</span><input type="text" id="trIg" maxlength="40" autocapitalize="off" value="${esc(v.instagram||"")}"></label>
    <label class="f" for="trEmail">Email <span class="hint">${t("Privado: solo para el pago y para avisarte. No se publica.")}</span><input type="email" id="trEmail" maxlength="120" autocomplete="email" value="${esc(v.email||"")}" required></label>
    <h3>${t("3. Parques donde das clases (hasta {n})",{n:MAX_TR_PARKS})}</h3>
    <div id="trPicker"></div>
    <div class="err" id="trErr" hidden></div>
    <button class="btn primary" type="submit" id="trSave">${m?t("Guardar cambios"):t("Enviar perfil")}</button>
    ${m?`<div class="row" id="trDelRow"><button class="btn danger ghost" type="button" id="trDel">${t("Borrar mi perfil")}</button></div>`:""}
    ${!m&&!API.demo?`<p class="note" style="margin:0">${t("Tu perfil queda guardado en este dispositivo. Para editarlo después, vuelve desde el mismo teléfono o navegador.")}</p>`:""}
  </form>`;
  $("#back").addEventListener("click",backToList);
  $("#trPh").addEventListener("click",()=>$("#trFile").click());
  $("#trFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(!f||!/^image\//.test(f.type))return;
    if(trPhoto)URL.revokeObjectURL(trPhoto.url);trPhoto={file:f,url:URL.createObjectURL(f)};$("#trPh").innerHTML=`<img src="${esc(trPhoto.url)}" alt="">`});
  $("#trForm").addEventListener("submit",e=>{e.preventDefault();saveTrainer()});
  const ct=$("#copyTr");ct&&ct.addEventListener("click",()=>copy(ct.dataset.copy,ct));
  bindMp();
  const tg=$("#trGift");tg&&tg.addEventListener("click",e=>{e.preventDefault();startNew()});
  const del=$("#trDel");
  if(del)del.addEventListener("click",()=>{
    const row=$("#trDelRow");row.innerHTML=`<span class="err" style="align-self:center">${t("¿Borrar tu perfil? Deja de aparecer en el mapa.")}</span><button class="btn danger" type="button" id="trDelOk">${t("Sí, borrar")}</button><button class="btn ghost" type="button" id="trDelNo">${t("Cancelar")}</button>`;
    $("#trDelNo").addEventListener("click",renderTrainer);
    $("#trDelOk").addEventListener("click",async()=>{try{await API.deleteTrainer(m);S.mine=null;S.trainers=S.trainers.filter(x=>x.id!==m.id);S.trOk="";saveCache();backToList()}catch(e){row.innerHTML=`<span class="err">${t("No se pudo borrar.")}</span>`}});
  });
  drawTrPicker();
}
function drawTrPicker(){
  const box=$("#trPicker");if(!box)return;
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  const q=normal(S.trQ).trim();
  const full=S.trParks.length>=MAX_TR_PARKS;
  const res=full?[]:[...S.parks.entries()].filter(([id,p])=>p.estado!=="pendiente"&&!S.trParks.includes(id)&&(!q||normal([p.nombre,p.ciudad,p.pais].join(" ")).includes(q)))
    .map(([id,p])=>({id,p,d:km(ref,p)})).sort((a,b)=>a.d-b.d).slice(0,6);
  box.innerHTML=`<div class="chips" id="trSel">${S.trParks.length?S.trParks.map(id=>{const p=S.parks.get(id);return `<span class="chip on">${esc(p?p.nombre:id)} <button type="button" class="chipx" data-rm="${esc(id)}" aria-label="${esc(t("Quitar {p}",{p:p?p.nombre:""}))}">×</button></span>`}).join(""):`<span class="muted">${t("Aún no has elegido parques.")}</span>`}</div>
    ${full?"":`<input type="search" id="trQ" placeholder="${esc(t("Busca el parque por nombre o ciudad"))}" value="${esc(S.trQ)}" aria-label="${esc(t("Buscar parques"))}">
    <div class="list picks">${res.map(x=>`<button type="button" class="pick" data-add="${esc(x.id)}"><b>${esc(x.p.nombre)}</b> <span class="note">${esc([x.p.ciudad,x.p.pais].filter(Boolean).join(", "))} · ${fmtKm(x.d)}</span></button>`).join("")||`<p class="muted" style="margin:0">${t("Ningún parque coincide.")} ${t("Si tu parque no está en el mapa, añádelo primero.")}</p>`}</div>`}`;
  box.querySelectorAll("[data-rm]").forEach(b=>b.addEventListener("click",()=>{S.trParks=S.trParks.filter(x=>x!==b.dataset.rm);drawTrPicker()}));
  box.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>{if(S.trParks.length<MAX_TR_PARKS)S.trParks.push(b.dataset.add);S.trQ="";drawTrPicker()}));
  const qi=$("#trQ");
  if(qi)qi.addEventListener("input",()=>{S.trQ=qi.value;const pos=qi.selectionStart;drawTrPicker();const n=$("#trQ");if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}});
}
async function saveTrainer(){
  const err=$("#trErr"),btn=$("#trSave"),label=btn.textContent;err.hidden=true;
  const fail=m=>{err.hidden=false;err.textContent=m;btn.disabled=false;btn.textContent=label};
  const d={nombre:$("#trNombre").value.trim(),bio:$("#trBio").value.trim(),precio:$("#trPrecio").value.trim(),
    especialidades:[...document.querySelectorAll('input[name=esp]:checked')].map(i=>i.value),
    whatsapp:$("#trWa").value.replace(/\D/g,""),
    instagram:$("#trIg").value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i,"").replace(/^@/,"").replace(/[/?#].*$/,""),
    email:$("#trEmail").value.trim(),parques:S.trParks.slice()};
  if(d.nombre.length<2)return fail(t("Escribe tu nombre."));
  if(!d.whatsapp&&!d.instagram)return fail(t("Pon al menos un WhatsApp o un Instagram para que te puedan contactar."));
  if(d.whatsapp&&(d.whatsapp.length<8||d.whatsapp.length>15))return fail(t("El WhatsApp debe llevar el código de país, por ejemplo 56912345678."));
  if(d.instagram&&!/^[A-Za-z0-9._]{1,30}$/.test(d.instagram))return fail(t("El usuario de Instagram no es válido."));
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email))return fail(t("Escribe un email válido."));
  if(!d.parques.length)return fail(t("Elige al menos un parque."));
  if(!API.demo&&navigator.onLine===false)return fail(t("Estás sin conexión. Inténtalo cuando vuelvas a tener internet."));
  btn.disabled=true;btn.textContent=t("Guardando…");
  let blob=null;
  if(trPhoto){try{blob=await compress(trPhoto.file,800)}catch(e){return fail(t("La foto no se puede leer. Usa JPG o PNG."))}}
  try{
    const was=S.mine;
    S.mine=await API.saveTrainer(d,blob,was);
    if(trPhoto){URL.revokeObjectURL(trPhoto.url);trPhoto=null}
    try{S.trainers=await API.loadTrainers()}catch(e){}
    S.trNote="";S.trOk=was?t("Cambios guardados."):API.demo?t("Listo, tu perfil ya aparece en los parques que elegiste."):t("Listo, recibimos tu perfil. Ahora paga la suscripción para publicarlo.");
    saveCache();renderTrainer();panel.scrollTop=0;
  }catch(e){
    const c=e&&e.code,m=String(e&&e.message||"");
    fail(c==="photo"?t("No se pudo subir la foto. Revisa la conexión e inténtalo de nuevo.")
      :c==="auth"?t("No se pudo iniciar la sesión anónima. Inténtalo de nuevo en un momento.")
      :c==="quota"?t("El almacenamiento de este navegador está lleno (modo demostración). Prueba con menos fotos.")
      :/entrenadores/.test(m)&&/exist|schema cache/i.test(m)?t("La sección de entrenadores aún no está activada en la base de datos."):t("No se pudo guardar tu perfil. Inténtalo de nuevo."));
  }
}
// Visitas de toda la web (Cloudflare Web Analytics), con selector de 7 o 30 días.
function adminWeb(){
  const W=S.web||(S.web={dias:7,data:undefined});
  if(W.data===undefined){W.data=null;const d=W.dias;API.webStats(d).then(r=>{if(W.dias===d)W.data=r},e=>{if(W.dias===d)W.data={err:e.code==="cf"?e.message:"off"}}).then(()=>{if(S.view==="admin"&&API.admin)renderAdmin()})}
  const sel=[7,30].map(n=>`<button class="btn${W.dias===n?" primary":""}" type="button" data-webdias="${n}">${t("{n} días",{n})}</button>`).join("");
  const head=`<h3>${t("Visitas de la web")}</h3><div class="row">${sel}</div>`;
  const x=W.data;
  if(x===null)return head+`<p class="muted">${t("Cargando…")}</p>`;
  if(x.err==="off")return head+`<div class="banner warn">${t("Falta conectar Cloudflare: sigue los pasos de “Estadísticas de visitas” en el README.")}</div>`;
  if(x.err)return head+`<div class="banner warn">${t("Cloudflare no respondió:")} ${esc(x.err)}</div>`;
  const nf=n=>Number(n||0).toLocaleString(lang);
  const max=Math.max(1,...x.porDia.map(d=>d.visitas));
  const top=(titulo,xs,vacio)=>`<div><b>${titulo}</b>${xs.length?`<ol class="wtop">${xs.map(i=>`<li><span>${esc(i.nombre||vacio)}</span><span>${nf(i.visitas)}</span></li>`).join("")}</ol>`:`<p class="note">—</p>`}</div>`;
  const pais=c=>{try{return /^[A-Z]{2}$/.test(c)?new Intl.DisplayNames([lang],{type:"region"}).of(c):c}catch(e){return c}};
  const EQ={desktop:t("Computador"),mobile:t("Celular"),tablet:t("Tablet")};
  return head+`<div class="wnums"><div><strong>${nf(x.visitas)}</strong><span class="note">${t("visitas")}</span></div><div><strong>${nf(x.paginas)}</strong><span class="note">${t("páginas vistas")}</span></div></div>
    ${x.porDia.length?`<div class="wbars" role="img" aria-label="${esc(t("Visitas por día"))}">${x.porDia.map(d=>`<span style="height:${Math.max(2,Math.round(d.visitas/max*100))}%" title="${esc(fmtISO(d.dia)+": "+nf(d.visitas))}"></span>`).join("")}</div>`:""}
    <div class="wgrid">${top(t("Países"),x.paises.map(i=>({...i,nombre:pais(i.nombre)})),"?")}${top(t("De dónde llegan"),x.origen,t("Directo"))}${top(t("Equipo"),x.equipos.map(i=>({...i,nombre:EQ[i.nombre]||i.nombre})),"?")}</div>`;
}
// Parques más vistos en los últimos 30 días (supabase/vistas.sql). Se cargan al abrir "Moderar".
function adminViews(){
  if(S.vistas===undefined){S.vistas=null;API.topViews(30).then(r=>{S.vistas=r||[]},()=>{S.vistas="off"}).then(()=>{if(S.view==="admin"&&API.admin)renderAdmin()})}
  const head=`<h3>${t("Parques más vistos (30 días)")}</h3>`;
  if(S.vistas===null)return head+`<p class="muted">${t("Cargando…")}</p>`;
  if(S.vistas==="off")return head+`<div class="banner warn">${t("Falta activar las vistas por parque: ejecuta supabase/vistas.sql en Supabase.")}</div>`;
  const rows=S.vistas.filter(v=>S.parks.has(v.parque)).slice(0,15);
  if(!rows.length)return head+`<p class="muted">${t("Todavía no hay vistas.")}</p>`;
  return head+`<div class="list">${rows.map(v=>{const p=S.parks.get(v.parque);return `<div class="modrow"><button type="button" class="linkish" data-open="${esc(v.parque)}"><b>${esc(p.nombre)}</b><br><span class="note">${esc([p.ciudad,p.pais].filter(Boolean).join(", "))} · ${t(+v.vistas===1?"{n} vista":"{n} vistas",{n:v.vistas})}</span></button></div>`}).join("")}</div>
`;
}
// Fotos que los visitantes agregaron a parques existentes (supabase/fotos-visitantes.sql).
function adminPhotos(){
  if(S.pendAll===undefined){S.pendAll=null;API.loadPendingPhotos().then(r=>{S.pendAll=r||[]},()=>{S.pendAll="off"}).then(()=>{if(S.view==="admin"&&API.admin)renderAdmin()})}
  const list=Array.isArray(S.pendAll)?S.pendAll.filter(f=>S.parks.has(f.parque)):[];
  const head=`<h3>${t("Fotos nuevas en parques")}${Array.isArray(S.pendAll)?" ("+list.length+")":""}</h3>`;
  if(S.pendAll===null)return head+`<p class="muted">${t("Cargando…")}</p>`;
  if(S.pendAll==="off")return head+`<div class="banner warn">${t("Falta activar las fotos de visitantes: ejecuta supabase/fotos-visitantes.sql en Supabase.")}</div>`;
  if(!list.length)return head+`<p class="muted">${t("No hay fotos pendientes.")}</p>`;
  return head+`<div class="list">${list.map(f=>{const p=S.parks.get(f.parque),url=API.photoUrl(f.ruta),n=(p.fotos||[]).length;return `<div class="modrow phrow">
    <a href="${esc(url)}" target="_blank" rel="noopener"><img class="pthumb" src="${esc(url)}" alt="${esc(t("Foto nueva de {p}",{p:p.nombre}))}" loading="lazy"></a>
    <div><button type="button" class="linkish" data-open="${esc(f.parque)}"><b>${esc(p.nombre)}</b></button><br><span class="note">${fmtDate(f.creado)} · ${t("el parque tiene {n} de {m} fotos",{n,m:MAX_PHOTOS})}</span>
    <div class="row" style="margin-top:6px"><button class="btn primary" type="button" data-phok="${esc(f.id)}"${n>=MAX_PHOTOS?" disabled":""}>${t("Aprobar")}</button><button class="btn danger ghost" type="button" data-phno="${esc(f.id)}">${t("Rechazar")}</button></div></div>
  </div>`}).join("")}</div>`;
}
function bindAdminPhotos(){
  const drop=f=>{S.pendAll=S.pendAll.filter(x=>x.id!==f.id);if(Array.isArray(S.pendPh[f.parque]))S.pendPh[f.parque]=S.pendPh[f.parque].filter(x=>x.id!==f.id)};
  const find=id=>Array.isArray(S.pendAll)&&S.pendAll.find(x=>x.id===id);
  panel.querySelectorAll("[data-phok]").forEach(b=>b.addEventListener("click",async()=>{
    const f=find(b.dataset.phok);if(!f)return;b.disabled=true;
    try{const fotos=await API.approvePhoto(f.id);const p=S.parks.get(f.parque);if(p&&fotos)p.fotos=fotos;drop(f);saveCache();render()}
    catch(e){b.disabled=false;flash(b,/5 fotos/.test(e&&e.message||"")?t("El parque ya tiene 5 fotos"):t("No se pudo aprobar"))}}));
  panel.querySelectorAll("[data-phno]").forEach(b=>b.addEventListener("click",async()=>{
    const f=find(b.dataset.phno);if(!f)return;
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=t("¿Seguro? Pulsa otra vez");return}
    try{await API.rejectPhoto(f);drop(f);render()}catch(e){flash(b,t("No se pudo borrar"))}}));
}
function adminTrainers(){
  const h=hoyISO(),ord={pendiente:0,aprobado:1,pausado:2};
  const list=S.allTr.slice().sort((a,b)=>ord[a.estado]-ord[b.estado]||String(a.pagadoHasta||"").localeCompare(String(b.pagadoHasta||"")));
  const st=x=>x.estado==="pendiente"?t("Pendiente"):x.estado==="pausado"?t("Pausado"):x.pagadoHasta&&x.pagadoHasta>=h?t("Publicado hasta el {d}",{d:fmtISO(x.pagadoHasta)}):x.pagadoHasta?t("Inactivo: venció el {d}",{d:fmtISO(x.pagadoHasta)}):t("Aprobado, sin pago");
  const stp=x=>x.estado==="pendiente"&&x.pagadoHasta&&x.pagadoHasta>=h?" · "+t("pagado hasta el {d}",{d:fmtISO(x.pagadoHasta)}):"";
  return `<h3>${t("Entrenadores")} (${list.length})</h3>
    ${MPON()?`<p class="note" style="margin:0">${t("Quien paga con Mercado Pago se activa solo: cada cobro aprobado suma 1 mes y aprueba el perfil si estaba pendiente.")}</p>
      <button class="btn" type="button" id="mpAll">${t("Revisar pagos de Mercado Pago")}</button>`:""}
    <p class="note" style="margin:0">${t("Cuando te llegue un pago, busca el email y pulsa “+1 mes”. El perfil sale en el mapa hasta esa fecha.")} ${t("Quien agrega un parque recibe 1 mes gratis automáticamente al aprobarle el parque; igual tienes que aprobar su perfil.")}</p>
    ${list.length?`<div class="list">${list.map(x=>`<div class="modrow">
      <div><b>${esc(x.nombre)}</b> <span class="tag${x.estado==="pendiente"?" warn":""}">${esc(st(x)+stp(x))}</span>${x.regalo?` <span class="tag coach">🎁 ${t("Regalo 1 mes")}</span>`:""}${x.mpEstado?` <span class="tag${x.mpEstado==="authorized"?" coach":""}">${esc(mpLabel(x.mpEstado))}</span>`:""}<br>
      <span class="note">${esc(x.email)}${x.whatsapp?" · +"+esc(x.whatsapp):""}${x.instagram?" · @"+esc(x.instagram):""}</span><br>
      <span class="note">${esc(x.parques.map(id=>S.parks.get(id)?.nombre).filter(Boolean).join(", ")||t("Sin parques"))}</span>
      ${x.bio?`<p class="note" style="margin:4px 0 0;white-space:pre-line">${esc(x.bio)}</p>`:""}</div>
      <div class="row">${x.estado==="pendiente"?`<button class="btn primary" type="button" data-trok="${esc(x.id)}">${t("Aprobar")}</button>`:""}<button class="btn${x.estado==="pendiente"?"":" primary"}" type="button" data-trmes="${esc(x.id)}">${t("+1 mes")}</button>
      ${x.estado!=="pausado"?`<button class="btn" type="button" data-trpausa="${esc(x.id)}">${t("Pausar")}</button>`:""}
      <button class="btn danger ghost" type="button" data-trdel="${esc(x.id)}">${t("Borrar")}</button></div></div>`).join("")}</div>`:`<p class="muted">${t("Todavía no hay entrenadores.")}</p>`}`;
}
const mpLabel=e=>e==="authorized"?t("Mercado Pago: activa"):e==="pending"?t("Mercado Pago: sin pagar"):e==="paused"?t("Mercado Pago: pausada"):e==="cancelled"?t("Mercado Pago: cancelada"):"Mercado Pago: "+e;
function bindAdminTrainers(){
  const ma=$("#mpAll");ma&&ma.addEventListener("click",async()=>{ma.disabled=true;ma.textContent=t("Revisando…");
    try{const r=await API.mp("revisar");S.allTr=await API.allTrainers();try{S.trainers=await API.loadTrainers()}catch(e){}saveCache();render();
      const b=$("#mpAll");b&&flash(b,t("{n} pagos nuevos",{n:r&&r.nuevos||0}))}
    catch(e){ma.disabled=false;ma.textContent=t("Revisar pagos de Mercado Pago");flash(ma,t("No se pudo revisar"))}});
  const upd=async(b,id,patch)=>{try{const n=await API.adminTrainer(id,patch);S.allTr=S.allTr.map(x=>x.id===id?n:x);try{S.trainers=await API.loadTrainers()}catch(e){}saveCache();render()}catch(e){flash(b,t("No se pudo guardar"))}};
  panel.querySelectorAll("[data-trmes]").forEach(b=>b.addEventListener("click",()=>{const x=S.allTr.find(y=>y.id===b.dataset.trmes);if(x)upd(b,x.id,{estado:"aprobado",pagadoHasta:sumarMes(x.pagadoHasta)})}));
  panel.querySelectorAll("[data-trok]").forEach(b=>b.addEventListener("click",()=>upd(b,b.dataset.trok,{estado:"aprobado"})));
  panel.querySelectorAll("[data-trpausa]").forEach(b=>b.addEventListener("click",()=>upd(b,b.dataset.trpausa,{estado:"pausado"})));
  panel.querySelectorAll("[data-trdel]").forEach(b=>b.addEventListener("click",async()=>{
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=t("¿Seguro? Pulsa otra vez");return}
    const x=S.allTr.find(y=>y.id===b.dataset.trdel);
    try{await API.deleteTrainer(x);S.allTr=S.allTr.filter(y=>y.id!==x.id);S.trainers=S.trainers.filter(y=>y.id!==x.id);saveCache();render()}catch(e){flash(b,t("No se pudo borrar"))}
  }));
}

/* =====================================================================
   Comunidad: apodo, check-ins y rachas, juntadas, retos con video,
   insignias por subir parques, parque cerca de mí y tienda
   ===================================================================== */
const RETOS=[["dominadas","Dominadas","Máximo de dominadas seguidas","reps"],["fondos","Fondos","Máximo de fondos en paralelas","reps"],
  ["flexiones","Flexiones","Máximo de flexiones seguidas","reps"],["muscleups","Muscle-ups","Máximo de muscle-ups seguidos","reps"],
  ["lsit","L-sit","L-sit más largo","seg"],["pino","Parada de manos","Parada de manos más larga","seg"]];
const RETO_L=Object.fromEntries(RETOS.map(r=>[r[0],r]));
const fmtVal=(reto,v)=>RETO_L[reto]&&RETO_L[reto][3]==="seg"?t("{n} s",{n:v}):t(v===1?"{n} repetición":"{n} repeticiones",{n:v});
const VIDEO_RE=/^https:\/\/([a-z0-9-]+\.)*(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\/\S+$/i;
const NIVELES=[[1,"🧭","Explorador","Subió su primer parque"],[5,"🗺️","Cartógrafo","Subió 5 parques"],[15,"🏛️","Leyenda del mapa","Subió 15 parques"]];
const RACHAS=[[7,"🔥","Semana de fuego","7 días seguidos entrenando"],[30,"⚡","Mes de hierro","30 días seguidos entrenando"]];
const CK_RADIO=0.5; // km: hay que estar a menos de esto del parque para el check-in (más el margen del GPS, hasta 1 km)
const notReady=e=>/does not exist|schema cache|could not find|relation/i.test(String(e&&e.message||""));
const comOn=()=>API.demo||!S.comOff;
const shopItems=()=>((CFG.tienda||{}).productos||[]).filter(x=>x&&x.nombre&&/^https:\/\//.test(x.url||""));

/* Apodos */
const apodoOf=u=>S.atletas.get(u)||"";
const myApodo=()=>API.me?apodoOf(API.me):"";
const whoName=u=>u&&u===API.me?(apodoOf(u)||t("Tú")):(apodoOf(u)||t("Atleta anónimo"));
function apodoForm(label){
  return `<form class="apodo" id="apForm"><label class="f" for="apIn">${esc(label||t("¿Cómo te llamamos en los rankings?"))} <span class="hint">${t("Un apodo, sin datos personales.")}</span></label>
    <div class="search"><input type="text" id="apIn" maxlength="24" value="${esc(myApodo())}" placeholder="${esc(t("Ej.: Tito Barras"))}" autocomplete="nickname"><button class="btn primary" type="submit">${t("Guardar")}</button></div>
    <div class="note err" id="apErr" hidden></div></form>`;
}
function bindApodo(after){
  const f=$("#apForm");if(!f)return;
  f.addEventListener("submit",async e=>{
    e.preventDefault();const v=$("#apIn").value.trim().replace(/\s+/g," "),er=$("#apErr");
    const show=m=>{er.hidden=false;er.textContent=m};
    if(v.length<2)return show(t("Escribe al menos 2 letras."));
    try{const me=await API.saveApodo(v);S.atletas.set(me,v);after?after():render()}
    catch(x){show(notReady(x)?t("Esta función aún no está activada en la base de datos."):/duplicate|unique/i.test(x&&x.message||"")?t("Ese apodo ya lo usa otra persona. Prueba con otro."):t("No se pudo guardar. Revisa la conexión."))}
  });
}

/* Insignias por subir parques (solo cuentan los aprobados) */
function aportes(cc){
  const m=new Map();
  for(const p of S.parks.values())if(p.estado!=="pendiente"&&p.creadoPor&&(!cc||parkCountry(p)===cc))m.set(p.creadoPor,(m.get(p.creadoPor)||0)+1);
  return m;
}
function nivel(n){let b=null;for(const x of NIVELES)if(n>=x[0])b=x;return b}
function badgeFor(u,ag){const n=ag.get(u)||0,b=nivel(n);return b?` <span class="badge" title="${esc(t(b[2])+" · "+nParks(n))}">${b[1]}</span>`:""}

/* Países: el nombre que se guardó con cada parque (en cualquier idioma) se pasa a un código ISO para poder agrupar. */
let REV=null;const ccMemo=new Map();
function countryCode(name){
  const n=normal(name).trim();if(!n)return "";
  if(!REV){REV=new Map();const A="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const dns=["es","en","pt"].map(l=>{try{return new Intl.DisplayNames([l],{type:"region"})}catch(e){return null}}).filter(Boolean);
    for(const a of A)for(const b of A){const c=a+b;for(const d of dns){let x;try{x=d.of(c)}catch(e){continue}if(x&&x!==c&&!REV.has(normal(x)))REV.set(normal(x),c)}}}
  return REV.get(n)||"~"+n;
}
const parkCountry=p=>{const k=p.pais||"";if(!ccMemo.has(k))ccMemo.set(k,countryCode(k));return ccMemo.get(k)};
function ctryName(c){
  if(!c)return "";
  if(c[0]==="~"){for(const p of S.parks.values())if(parkCountry(p)===c)return p.pais;return c.slice(1)}
  try{return new Intl.DisplayNames([lang],{type:"region"}).of(c)}catch(e){return c}
}
function regionCode(){for(const l of (navigator.languages||[navigator.language||""])){const m=/-([A-Za-z]{2})$/.exec(l);if(m)return m[1].toUpperCase()}return ""}
// El país de la persona: el del parque más cercano a ella (si está a menos de 150 km) o, si no, el de la configuración del teléfono.
function myCountry(){
  if(S.myPos){let best=null,bd=150;for(const p of S.parks.values()){if(!p.pais)continue;const d=km(S.myPos,p);if(d<bd){bd=d;best=p}}if(best)return parkCountry(best)}
  return regionCode();
}

/* Parque cerca de mí */
function nearest(n){
  if(!S.myPos)return [];
  return [...S.parks.entries()].filter(([,p])=>p.estado!=="pendiente").map(([id,p])=>({id,p,d:km(S.myPos,p)})).sort((a,b)=>a.d-b.d).slice(0,n);
}
function fitNear(){
  if(!S.myPos)return;const arr=nearest(3);
  if(!arr.length||arr[0].d>200){map.flyTo({center:[S.myPos.lng,S.myPos.lat],zoom:13});return}
  const b=new maplibregl.LngLatBounds([S.myPos.lng,S.myPos.lat],[S.myPos.lng,S.myPos.lat]);arr.forEach(x=>b.extend([x.p.lng,x.p.lat]));
  const pd=mapPad();for(const k in pd)pd[k]+=50;
  map.fitBounds(b,{padding:pd,maxZoom:15});
}
// Si la persona ya dio permiso de ubicación antes, al abrir la web se muestran sus 3 parques más cercanos sin pedir nada.
async function autoLocate(fit){
  try{if(!navigator.geolocation||!navigator.permissions)return;const st=await navigator.permissions.query({name:"geolocation"});if(st.state!=="granted")return}catch(e){return}
  navigator.geolocation.getCurrentPosition(pos=>{
    const first=!S.myPos;S.myPos={lat:pos.coords.latitude,lng:pos.coords.longitude};
    if(first&&fit&&S.view==="lista"){S.sort="cerca";fitNear()}
    if(S.view==="lista")renderList();
  },()=>{},{enableHighAccuracy:false,timeout:15000,maximumAge:300000});
}
// Aviso para entrenadores: arriba de la lista para que se vea sin hacer scroll.
const coachCta=()=>`<div class="coach-cta"><div><b>${t("¿Eres entrenador?")}</b><br><span class="note">${t("Aparece en los parques donde das clases y recibe alumnos por WhatsApp o Instagram.")} <b>${t("Agrega un parque nuevo y te regalamos 1 mes.")}</b></span></div><button class="btn" type="button" id="trLink">${t("Publicar mi perfil")}</button></div>`;
function nearCard(){
  if(!S.loaded||!S.parks.size)return "";
  if(!S.myPos)return `<div class="nearcard"><div><b>${t("¿Cuál es el parque más cercano?")}</b><br><span class="note">${t("Comparte tu ubicación y te mostramos los 3 más cercanos con la ruta para llegar.")}</span></div><button class="btn primary" type="button" id="near3">${svgI("locate",16)} ${t("Ver los más cercanos")}</button></div>`;
  const arr=nearest(3);if(!arr.length)return "";
  return `<div class="nearcard col"><h3>${t("Los 3 parques más cercanos")}</h3><ol class="near3">${arr.map(x=>`<li>
    <button type="button" class="linkish" data-id3="${esc(x.id)}"><b>${esc(x.p.nombre)}</b><br><span class="note">${fmtKm(x.d)}${x.p.ciudad?" · "+esc(x.p.ciudad):""}</span></button>
    <a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${x.p.lat},${x.p.lng}" target="_blank" rel="noopener">${svgI("nav",16)} ${t("Ruta")}</a></li>`).join("")}</ol></div>`;
}

/* Invitar a subir parques: contador por país */
function countryCta(){
  if(!S.loaded)return "";
  const c=myCountry();if(!c)return "";
  const name=ctryName(c);if(!name)return "";
  const n=[...S.parks.values()].filter(p=>p.estado!=="pendiente"&&parkCountry(p)===c).length;
  const ag=aportes(c);let top=null;for(const [u,k] of ag)if(!top||k>top[1])top=[u,k];
  return `<div class="ctry"><div class="cnum">${n}</div><div><b>${esc(n?t(n===1?"{c} tiene {n} parque en el mapa.":"{c} tiene {n} parques en el mapa.",{c:name,n}):t("Todavía no hay parques de {c} en el mapa.",{c:name}))}</b>
    <br><span class="note">${n?t("¿Falta el tuyo? Agrégalo y gana insignias de explorador."):t("Sé la primera persona en agregar uno y gana la insignia de explorador.")}
    ${top&&apodoOf(top[0])?" "+esc(t("Quien más ha subido: {a} ({n}).",{a:apodoOf(top[0]),n:top[1]})):""}</span>
    <div class="row" style="margin-top:8px"><button class="btn primary" type="button" id="ctryAdd">${t("+ Agregar un parque")}</button>${comOn()?`<button class="btn" type="button" id="ctryRank">${t("Ver ranking")}</button>`:""}</div></div></div>`;
}

/* Check-ins y rachas */
const prevDay=iso=>{const [y,m,d]=iso.split("-").map(Number);return isoDate(new Date(y,m-1,d-1))};
function streak(){
  const days=[...new Set(S.myCk.map(c=>c.dia))].sort();
  if(!days.length)return{cur:0,best:0,total:0,parks:0};
  const set=new Set(days);let best=1,run=1;
  for(let i=1;i<days.length;i++){run=prevDay(days[i])===days[i-1]?run+1:1;if(run>best)best=run}
  let cur=0,d=hoyISO();if(!set.has(d))d=prevDay(d);
  while(set.has(d)){cur++;d=prevDay(d)}
  return{cur,best,total:days.length,parks:new Set(S.myCk.map(c=>c.parque)).size};
}
function checkinBox(id,p){
  if(!comOn()||p.estado==="pendiente")return "";
  const done=S.myCk.some(c=>c.parque===id&&c.dia===hoyISO()),st=streak();
  return `<div class="checkin">${done?`<div class="ckdone">✓ ${t("Hoy entrenaste aquí")}</div>`:`<button class="btn big ck" type="button" id="ckBtn">💪 ${t("Entrené aquí hoy")}</button>`}
    <div class="note" id="ckMsg">${st.cur?"🔥 "+esc(t(st.cur===1?"Racha: {n} día":"Racha: {n} días",{n:st.cur}))+(st.best>st.cur?" · "+esc(t("Tu mejor racha: {n}",{n:st.best})):""):t("Marca cada día que entrenes para sumar días a tu racha y salir en el ranking del parque.")}</div>
    ${done&&!myApodo()&&S.tab!=="juntadas"?apodoForm(t("Ponte un apodo para salir en el ranking de este parque")):""}</div>`;
}
function doCheckin(id){
  const p=S.parks.get(id),btn=$("#ckBtn"),msg=$("#ckMsg");if(!p||!btn)return;
  const label=btn.innerHTML;
  const fail=m=>{btn.disabled=false;btn.innerHTML=label;msg.className="note err";msg.textContent=m};
  if(!navigator.geolocation)return fail(t("Este navegador no permite compartir la ubicación."));
  btn.disabled=true;btn.textContent=t("Comprobando que estás en el parque…");
  navigator.geolocation.getCurrentPosition(async pos=>{
    const c={lat:pos.coords.latitude,lng:pos.coords.longitude};S.myPos=c;
    const d=km(c,p),lim=Math.min(1,CK_RADIO+Math.min(pos.coords.accuracy||0,500)/1000);
    if(d>lim)return fail(t("Estás a {d} del parque. Para marcar el check-in tienes que estar en el parque.",{d:fmtKm(d)}));
    try{
      await API.checkin(id,hoyISO(),c.lat,c.lng);
      S.myCk.push({parque:id,dia:hoyISO()});delete S.parkCk[id];
      if(S.view==="detalle"&&S.sel===id){renderDetail();if(S.tab==="ranking")loadParkCk(id)}
    }catch(e){const m=String(e&&e.message||"");
      fail(notReady(e)?t("Los check-ins aún no están activados en la base de datos."):/lejos/i.test(m)?t("Estás demasiado lejos del parque."):/límite/i.test(m)?t("Ya marcaste muchos check-ins hoy."):t("No se pudo guardar. Revisa la conexión."))}
  },err=>fail(err&&err.code===1?t("Para el check-in necesitamos tu ubicación (así sabemos que estás en el parque). Actívala en los ajustes del navegador para esta web."):t("No se pudo obtener tu ubicación.")),
  {enableHighAccuracy:true,timeout:20000,maximumAge:60000});
}
const hace30=()=>{const d=new Date();d.setDate(d.getDate()-30);return isoDate(d)};
async function loadParkCk(id){
  try{S.parkCk[id]=await API.parkCheckins(id,hace30())}catch(e){S.parkCk[id]=null}
  if(S.view==="detalle"&&S.sel===id&&S.tab==="ranking")renderDetail();
}
let marcasLoading=false;
async function ensureMarcas(){
  if(S.marcas!==null||marcasLoading)return;marcasLoading=true;
  try{S.marcas=await API.loadMarcas();S.marcasErr=false}catch(e){S.marcas=[];S.marcasErr=true}
  marcasLoading=false;
  if(["detalle","retos","perfil"].includes(S.view))render();
}
function bestPerUser(list){
  const seen=new Set();
  return list.slice().sort((a,b)=>b.valor-a.valor||a.creado-b.creado).filter(m=>{if(seen.has(m.usuario))return false;seen.add(m.usuario);return true});
}
// rows: {u, v (texto), sub?, video?, del? (id de marca)}
function rankList(rows,ag){
  return `<ol class="rank">${rows.map((r,i)=>`<li class="${r.u===API.me?"me":""}"><span class="pos">${i+1}</span>
    <span class="who"><span>${esc(whoName(r.u))}${badgeFor(r.u,ag)}</span>${r.sub?`<span class="note">${esc(r.sub)}</span>`:""}</span>
    <span class="val">${esc(r.v)}</span>
    ${r.video?`<a class="vid" href="${esc(r.video)}" target="_blank" rel="noopener nofollow ugc">▶ ${t("Video")}</a>`:""}
    ${r.del?`<button type="button" class="chipx" data-delm="${esc(r.del)}" aria-label="${esc(t("Borrar"))}">×</button>`:""}</li>`).join("")}</ol>`;
}
const canDelMarca=m=>API.admin||m.usuario===API.me;
function bindDelMarcas(){
  panel.querySelectorAll("[data-delm]").forEach(b=>b.addEventListener("click",async()=>{
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=t("¿Borrar?");return}
    try{await API.deleteMarca(b.dataset.delm);S.marcas=(S.marcas||[]).filter(m=>m.id!==b.dataset.delm);render()}catch(e){flash(b,"!")}
  }));
}
function rankingTab(id){
  const ck=S.parkCk[id],ag=aportes();let rows;
  if(ck===undefined)rows=`<p class="muted">${t("Cargando…")}</p>`;
  else if(ck===null)rows=`<p class="muted">${t("No se pudo cargar el ranking.")}</p>`;
  else{
    const m=new Map();ck.forEach(c=>{if(!m.has(c.usuario))m.set(c.usuario,new Set());m.get(c.usuario).add(c.dia)});
    const arr=[...m.entries()].map(([u,s])=>({u,n:s.size})).sort((a,b)=>b.n-a.n).slice(0,10);
    const hoy=ck.filter(c=>c.dia===hoyISO()).length;
    rows=`<p class="note" style="margin:4px 0 0">${hoy?esc(t(hoy===1?"Hoy entrenó aquí {n} persona.":"Hoy entrenaron aquí {n} personas.",{n:hoy})):t("Nadie ha marcado check-in hoy todavía.")}</p>`
      +(arr.length?rankList(arr.map(x=>({u:x.u,v:t(x.n===1?"{n} día":"{n} días",{n:x.n})})),ag):`<p class="muted">${t("Sé la primera persona del ranking: marca tu check-in cuando entrenes aquí.")}</p>`);
  }
  let rec;
  if(S.marcas===null)rec=`<p class="muted">${t("Cargando…")}</p>`;
  else{
    rec=RETOS.map(([k,short])=>{const top=bestPerUser(S.marcas.filter(m=>m.parque===id&&m.reto===k)).slice(0,3);
      return top.length?`<div class="rec"><b>${esc(t(short))}</b>${rankList(top.map(m=>({u:m.usuario,v:fmtVal(k,m.valor),video:m.video,del:canDelMarca(m)?m.id:""})),ag)}</div>`:""}).join("")
      ||`<p class="muted">${t("Este parque aún no tiene récords. ¡Pon el primero!")}</p>`;
  }
  return `<div><h3>${t("Los más constantes (últimos 30 días)")}</h3>${rows}</div>
    <div><h3>${t("Récords del parque")}</h3>${rec}<button class="btn primary" type="button" id="retoHere" style="margin-top:10px">🏆 ${t("Subir mi marca en este parque")}</button></div>`;
}

/* Juntadas */
const fmtWhen=ms=>{const d=new Date(ms);return d.toLocaleDateString(lang,{weekday:"long",day:"numeric",month:"long"})+" · "+d.toLocaleTimeString(lang,{hour:"2-digit",minute:"2-digit"})};
function juntadaCard(j,inList){
  const p=S.parks.get(j.parque),going=j.asistentes.includes(API.me),n=j.asistentes.length,can=API.admin||j.usuario===API.me;
  const names=j.asistentes.slice(0,8).map(whoName).join(", ")+(n>8?"…":"");
  return `<div class="junta"${inList?` data-jopen="${esc(j.parque)}" role="button" tabindex="0"`:""}><div class="jwhen">${esc(fmtWhen(j.cuando))}</div><b class="jtitle">${esc(j.titulo)}</b>
    ${inList&&p?`<span class="note">${svgI("pin",13)} ${esc(p.nombre)}${S.myPos?" · "+fmtKm(km(S.myPos,p)):""}</span>`:""}
    ${!inList&&j.nota?`<p class="note" style="margin:0;white-space:pre-line">${esc(j.nota)}</p>`:""}
    <span class="note">${esc(t("Organiza {a}",{a:whoName(j.usuario)}))} · ${esc(t(n===1?"{n} va":"{n} van",{n}))}${!inList&&n?": "+esc(names):""}</span>
    ${inList?"":`<div class="row"><button class="btn${going?"":" primary"}" type="button" data-jgo="${esc(j.id)}">${going?t("Ya no voy"):"✋ "+t("Voy")}</button>
      <button class="btn" type="button" data-jshare="${esc(j.id)}">${svgI("share",16)} ${t("Invitar")}</button>
      ${can?`<button class="btn danger ghost" type="button" data-jdel="${esc(j.id)}">${t("Borrar")}</button>`:""}</div>`}</div>`;
}
function juntadasTab(id){
  const list=S.juntadas.filter(j=>j.parque===id).sort((a,b)=>a.cuando-b.cuando);
  const hoy=hoyISO();
  return `${S.apodoAsk?apodoForm(t("Ponte un apodo para anotarte (así el grupo sabe quién va)")):""}
    ${list.length?`<div class="juntadas">${list.map(j=>juntadaCard(j,false)).join("")}</div>`:`<p class="muted" style="margin:0">${t("No hay juntas programadas en este parque. ¡Arma la primera!")}</p>`}
    <form class="jform" id="jForm" novalidate><h3>${t("Crear una junta")}</h3>
      <label class="f" for="jTit">${t("¿Qué van a entrenar?")}<input type="text" id="jTit" maxlength="80" placeholder="${esc(t("Ej.: Dominadas y fondos, todos los niveles"))}"></label>
      <div class="row" style="flex-wrap:nowrap"><label class="f" for="jDia" style="flex:1;min-width:0">${t("Día")}<input type="date" id="jDia" min="${hoy}" value="${hoy}"></label>
        <label class="f" for="jHora" style="flex:1;min-width:0">${t("Hora")}<input type="time" id="jHora" value="10:00"></label></div>
      <label class="f" for="jNota">${t("Detalles")} <span class="hint">${t("Opcional: nivel, qué traer, cómo reconocer al grupo…")}</span><textarea id="jNota" maxlength="300"></textarea></label>
      ${myApodo()?"":`<label class="f" for="jApodo">${t("Tu apodo")} <span class="hint">${t("Así te verá el grupo. Sin datos personales.")}</span><input type="text" id="jApodo" maxlength="24" autocomplete="nickname"></label>`}
      <div class="err" id="jErr" hidden></div>
      <button class="btn primary" type="submit" id="jSave">${t("Publicar junta")}</button></form>`;
}
async function ensureApodoFrom(input){
  if(myApodo())return true;
  const v=(input&&input.value||"").trim().replace(/\s+/g," ");
  if(v.length<2)throw Object.assign(new Error("apodo"),{code:"apodo"});
  const me=await API.saveApodo(v);S.atletas.set(me,v);return true;
}
function bindJuntadas(id){
  bindApodo(async()=>{const jid=S.apodoAsk;S.apodoAsk=null;if(jid)await toggleJunta(jid);else renderDetail()});
  panel.querySelectorAll("[data-jgo]").forEach(b=>b.addEventListener("click",()=>toggleJunta(b.dataset.jgo,b)));
  panel.querySelectorAll("[data-jshare]").forEach(b=>b.addEventListener("click",()=>shareJunta(b.dataset.jshare,b)));
  panel.querySelectorAll("[data-jdel]").forEach(b=>b.addEventListener("click",async()=>{
    if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=t("¿Seguro? Pulsa otra vez");return}
    try{await API.deleteJuntada(b.dataset.jdel);S.juntadas=S.juntadas.filter(j=>j.id!==b.dataset.jdel);renderDetail()}catch(e){flash(b,t("No se pudo borrar"))}
  }));
  const f=$("#jForm");if(!f)return;
  f.addEventListener("submit",async e=>{
    e.preventDefault();
    const er=$("#jErr"),btn=$("#jSave");const fail=m=>{er.hidden=false;er.textContent=m;btn.disabled=false};
    er.hidden=true;
    const titulo=$("#jTit").value.trim(),dia=$("#jDia").value,hora=$("#jHora").value||"10:00",nota=$("#jNota").value.trim();
    if(titulo.length<2)return fail(t("Escribe qué van a entrenar."));
    const [y,mo,d]=String(dia).split("-").map(Number),[hh,mm]=hora.split(":").map(Number);
    const cuando=new Date(y,mo-1,d,hh,mm).getTime();
    if(!dia||isNaN(cuando))return fail(t("Elige el día y la hora."));
    if(cuando<Date.now()-5*60e3)return fail(t("La fecha ya pasó. Elige un día y hora que vengan."));
    if(cuando>Date.now()+89*86400e3)return fail(t("Solo se pueden crear juntas para los próximos 3 meses."));
    btn.disabled=true;
    try{
      await ensureApodoFrom($("#jApodo"));
      const j=await API.addJuntada({parque:id,titulo,cuando,nota});
      S.juntadas.push(j);renderDetail();
    }catch(x){const m=String(x&&x.message||"");
      fail(x&&x.code==="apodo"?t("Escribe tu apodo (al menos 2 letras)."):/duplicate|unique/i.test(m)?t("Ese apodo ya lo usa otra persona. Prueba con otro."):notReady(x)?t("Las juntas aún no están activadas en la base de datos."):/row-level/i.test(m)?t("Has creado muchas juntas hoy. Inténtalo mañana."):t("No se pudo guardar. Revisa la conexión."))}
  });
}
async function toggleJunta(jid,btn){
  const j=S.juntadas.find(x=>x.id===jid);if(!j)return;
  const going=j.asistentes.includes(API.me);
  if(!going&&!myApodo()){S.apodoAsk=jid;renderDetail();const i=$("#apIn");if(i)i.focus();return}
  try{
    if(going){await API.leaveJuntada(jid);j.asistentes=j.asistentes.filter(u=>u!==API.me)}
    else{await API.joinJuntada(jid);j.asistentes.push(API.me)}
    renderDetail();
  }catch(e){if(btn)flash(btn,t("No se pudo guardar"));else renderDetail()}
}
async function shareJunta(jid,btn){
  const j=S.juntadas.find(x=>x.id===jid),p=j&&S.parks.get(j.parque);if(!j||!p)return;
  const url=parkUrl(j.parque)+"/juntas";
  const text=t("Junta de calistenia: {t}. {w} en {p}. ¿Vienes?",{t:j.titulo,w:fmtWhen(j.cuando),p:p.nombre});
  if(navigator.share){try{await navigator.share({title:j.titulo+" · Mapa Calistenia",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  copy(text+" "+url,btn,t("Enlace copiado"));
}
function juntadasCerca(){
  if(!comOn())return "";
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  const arr=S.juntadas.filter(j=>j.cuando>Date.now()-3600e3&&S.parks.has(j.parque)&&km(ref,S.parks.get(j.parque))<60).sort((a,b)=>a.cuando-b.cuando).slice(0,3);
  if(!arr.length)return "";
  return `<div class="jnear"><h3>${t("Próximas juntas cerca")}</h3>${arr.map(j=>juntadaCard(j,true)).join("")}</div>`;
}

/* Retos y rankings */
function openRetos(reto,parkId){
  S.view="retos";S.sel=null;clearDraft();S.retoOk=null;
  if(reto)S.reto=reto;
  if(parkId){S.retoPark=parkId;S.retoScope="p:"+parkId}
  else if(!S.retoScope||S.retoScope.startsWith("p:")){const c=myCountry();S.retoScope=c&&[...S.parks.values()].some(p=>parkCountry(p)===c)?"c:"+c:"mundo"}
  setSheet("full");render();panel.scrollTop=0;ensureMarcas();
}
function retoParkOptions(){
  const ref=S.myPos||(()=>{const c=map.getCenter();return{lat:c.lat,lng:c.lng}})();
  const arr=[...S.parks.entries()].filter(([,p])=>p.estado!=="pendiente").map(([id,p])=>({id,p,d:km(ref,p)})).sort((a,b)=>a.d-b.d).slice(0,60);
  if(S.retoPark&&!arr.some(x=>x.id===S.retoPark)&&S.parks.has(S.retoPark))arr.unshift({id:S.retoPark,p:S.parks.get(S.retoPark),d:km(ref,S.parks.get(S.retoPark))});
  return arr.map(x=>`<option value="${esc(x.id)}"${x.id===S.retoPark?" selected":""}>${esc(x.p.nombre)}${x.p.ciudad?" · "+esc(x.p.ciudad):""} (${fmtKm(x.d)})</option>`).join("");
}
function renderRetos(){
  setHash("#retos");
  const ag=aportes();
  const counts=new Map();for(const p of S.parks.values())if(p.estado!=="pendiente"){const c=parkCountry(p);if(c)counts.set(c,(counts.get(c)||0)+1)}
  const ctries=[...counts.entries()].sort((a,b)=>b[1]-a[1]||ctryName(a[0]).localeCompare(ctryName(b[0])));
  const rp=S.retoPark&&S.parks.get(S.retoPark);
  if(S.retoScope.startsWith("p:")&&!rp)S.retoScope="mundo";
  const inScope=(id,p)=>!p?false:S.retoScope==="mundo"?true:S.retoScope.startsWith("c:")?parkCountry(p)===S.retoScope.slice(2):id===S.retoScope.slice(2);
  const isParks=S.reto==="parques";
  let body;
  if(isParks){
    const cc=S.retoScope.startsWith("c:")?S.retoScope.slice(2):null;
    const rows=[...aportes(cc).entries()].sort((a,b)=>b[1]-a[1]).slice(0,30);
    body=`<p class="note" style="margin:0">${t("Quienes más parques han agregado al mapa. Solo cuentan los parques aprobados.")}</p>
      ${rows.length?rankList(rows.map(([u,n])=>({u,v:nParks(n)})),ag):`<p class="muted">${t("Todavía nadie ha subido parques aquí.")}</p>`}
      <div class="ins">${NIVELES.map(x=>`<div><span class="badge big">${x[1]}</span><b>${esc(t(x[2]))}</b><span class="note">${esc(t(x[3]))}</span></div>`).join("")}</div>
      <button class="btn primary" type="button" id="rkAdd">${t("+ Agregar un parque")}</button>`;
  }else if(S.marcas===null){body=`<p class="muted">${t("Cargando…")}</p>`}
  else{
    const list=bestPerUser(S.marcas.filter(m=>m.reto===S.reto&&inScope(m.parque,S.parks.get(m.parque)))).slice(0,50);
    body=`${S.marcasErr?`<div class="banner">${t("Los retos aún no están activados en la base de datos.")}</div>`:""}
      ${list.length?rankList(list.map(m=>({u:m.usuario,v:fmtVal(m.reto,m.valor),sub:S.parks.get(m.parque).nombre,video:m.video,del:canDelMarca(m)?m.id:""})),ag)
      :`<p class="muted">${t("Nadie ha subido una marca aquí todavía. ¡La primera es tuya!")}</p>`}`;
  }
  const ok=S.retoOk;
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Volver")}</button>
    <div><div class="eyebrow">🏆 ${t("Retos y rankings")}</div><h2>${isParks?t("Parques subidos"):esc(t(RETO_L[S.reto][2]))}</h2></div>
    <div class="chips scrollx">${RETOS.map(([k,short])=>`<button type="button" class="chip" data-reto="${k}" aria-pressed="${S.reto===k}">${esc(t(short))}</button>`).join("")}<button type="button" class="chip" data-reto="parques" aria-pressed="${isParks}">🗺️ ${t("Parques subidos")}</button></div>
    <label class="sortrow">${t("Ranking de:")} <select id="scope"><option value="mundo"${S.retoScope==="mundo"?" selected":""}>🌎 ${t("Todo el mundo")}</option>
      ${ctries.map(([c,n])=>`<option value="c:${esc(c)}"${S.retoScope==="c:"+c?" selected":""}>${esc(ctryName(c))} (${n})</option>`).join("")}
      ${rp&&!isParks?`<option value="p:${esc(S.retoPark)}"${S.retoScope==="p:"+S.retoPark?" selected":""}>📍 ${esc(rp.nombre)}</option>`:""}</select></label>
    ${ok?`<div class="banner ok">✓ ${t("¡Marca publicada!")} ${t("Compártela y reta a tus amigos a superarte.")} <button class="btn primary" type="button" id="mShare">${svgI("share",16)} ${t("Compartir mi marca")}</button></div>`:""}
    ${body}
    ${isParks?"":`<form class="jform" id="mForm" novalidate><h3>${t("Sube tu marca")}</h3>
      <ol class="steps note"><li>${t("Grábate haciendo el reto completo, que se vea bien el conteo.")}</li><li>${t("Súbelo a Instagram, TikTok o YouTube (puedes etiquetar #MapaCalistenia).")}</li><li>${t("Pega aquí el enlace del video.")}</li></ol>
      <label class="f" for="mReto">${t("Reto")}<select id="mReto">${RETOS.map(([k,,long])=>`<option value="${k}"${S.reto===k?" selected":""}>${esc(t(long))}</option>`).join("")}</select></label>
      <label class="f" for="mPark">${t("Parque donde lo hiciste")}<select id="mPark">${retoParkOptions()}</select></label>
      <label class="f" for="mVal"><span id="mUnit">${RETO_L[S.reto][3]==="seg"?t("Segundos"):t("Repeticiones")}</span><input type="number" id="mVal" min="1" max="3600" inputmode="numeric"></label>
      <label class="f" for="mVid">${t("Enlace del video")}<input type="url" id="mVid" maxlength="300" placeholder="https://www.instagram.com/reel/…" autocapitalize="off"></label>
      ${myApodo()?"":`<label class="f" for="mApodo">${t("Tu apodo")} <span class="hint">${t("Es lo que sale en el ranking. Sin datos personales.")}</span><input type="text" id="mApodo" maxlength="24" autocomplete="nickname"></label>`}
      <div class="err" id="mErr" hidden></div>
      <button class="btn primary" type="submit" id="mSave">${t("Publicar marca")}</button>
      <p class="note" style="margin:0">${t("Las marcas sin video válido o falsas se borran.")}</p></form>`}
  </div>`;
  $("#back").addEventListener("click",()=>{if(S.retoScope.startsWith("p:")&&rp){openPark(S.retoPark);S.tab="ranking";renderDetail()}else backToList()});
  panel.querySelectorAll("[data-reto]").forEach(b=>b.addEventListener("click",()=>{S.reto=b.dataset.reto;S.retoOk=null;renderRetos()}));
  $("#scope").addEventListener("change",e=>{S.retoScope=e.target.value;renderRetos()});
  const ra=$("#rkAdd");ra&&ra.addEventListener("click",startNew);
  const ms=$("#mShare");ms&&ms.addEventListener("click",()=>shareMarca(ok,ms));
  const mr=$("#mReto");mr&&mr.addEventListener("change",()=>{$("#mUnit").textContent=RETO_L[mr.value][3]==="seg"?t("Segundos"):t("Repeticiones")});
  const mp=$("#mPark");mp&&mp.addEventListener("change",()=>{S.retoPark=mp.value});
  bindDelMarcas();
  const f=$("#mForm");
  f&&f.addEventListener("submit",async e=>{
    e.preventDefault();
    const er=$("#mErr"),btn=$("#mSave");const fail=m=>{er.hidden=false;er.textContent=m;btn.disabled=false};er.hidden=true;
    const d={reto:$("#mReto").value,parque:$("#mPark").value,valor:Math.round(+$("#mVal").value),video:$("#mVid").value.trim()};
    if(!d.parque)return fail(t("Elige el parque."));
    if(!(d.valor>=1&&d.valor<=3600))return fail(t("Escribe tu marca (un número)."));
    if(!VIDEO_RE.test(d.video))return fail(t("Pega el enlace completo del video de Instagram, TikTok o YouTube (empieza con https://)."));
    btn.disabled=true;
    try{
      await ensureApodoFrom($("#mApodo"));
      const m=await API.addMarca(d);(S.marcas=S.marcas||[]).push(m);S.reto=d.reto;S.retoPark=d.parque;S.retoOk=m;
      renderRetos();panel.scrollTop=0;
    }catch(x){const msg=String(x&&x.message||"");
      fail(x&&x.code==="apodo"?t("Escribe tu apodo (al menos 2 letras)."):/duplicate|unique/i.test(msg)?t("Ese apodo ya lo usa otra persona. Prueba con otro."):notReady(x)?t("Los retos aún no están activados en la base de datos."):/row-level/i.test(msg)?t("Has subido muchas marcas hoy. Inténtalo mañana."):t("No se pudo guardar. Revisa la conexión."))}
  });
}
async function shareMarca(m,btn){
  const p=S.parks.get(m.parque);
  const url=location.origin+location.pathname+"#retos";
  const text=t("Hice {v} en el reto “{r}” en {p}. ¿Me superas? 💪",{v:fmtVal(m.reto,m.valor),r:t(RETO_L[m.reto][1]),p:p?p.nombre:""});
  if(navigator.share){try{await navigator.share({title:"Mapa Calistenia",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  copy(text+" "+url+" "+m.video,btn,t("Texto copiado"));
}

/* Tu perfil: apodo, rachas, insignias, tus marcas */
function openPerfil(){S.view="perfil";S.sel=null;clearDraft();setSheet("full");render();panel.scrollTop=0;ensureMarcas()}
function renderPerfil(){
  setHash("#perfil");
  const st=streak(),ag=aportes(),mine=ag.get(API.me)||0;
  const pend=[...S.parks.values()].filter(p=>p.estado==="pendiente"&&p.creadoPor===API.me).length;
  const myM=(S.marcas||[]).filter(m=>m.usuario===API.me).sort((a,b)=>b.creado-a.creado);
  const insig=NIVELES.map(x=>({e:x[1],n:x[2],d:x[3],ok:mine>=x[0],prog:t("{a} de {b} parques",{a:Math.min(mine,x[0]),b:x[0]})}))
    .concat(RACHAS.map(x=>({e:x[1],n:x[2],d:x[3],ok:st.best>=x[0],prog:t("{a} de {b} días",{a:Math.min(st.best,x[0]),b:x[0]})})));
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Volver")}</button>
    <div><div class="eyebrow">${t("Tu perfil")}</div><h2>${esc(myApodo()||t("Sin apodo todavía"))}${badgeFor(API.me,ag)}</h2></div>
    ${apodoForm(myApodo()?t("Tu apodo"):null)}
    <div class="stats"><div><b>🔥 ${st.cur}</b><span>${t("racha actual")}</span></div><div><b>${st.best}</b><span>${t("mejor racha")}</span></div>
      <div><b>${st.total}</b><span>${t("días entrenados")}</span></div><div><b>${mine}</b><span>${t("parques subidos")}</span></div></div>
    ${st.total?"":`<p class="note" style="margin:0">${t("Abre un parque cuando estés entrenando y pulsa “Entrené aquí hoy”. Cada día seguido suma a tu racha.")}</p>`}
    ${pend?`<p class="note" style="margin:0">${esc(t(pend===1?"Tienes {n} parque esperando revisión.":"Tienes {n} parques esperando revisión.",{n:pend}))}</p>`:""}
    <div><h3>${t("Insignias")}</h3><div class="ins">${insig.map(x=>`<div class="${x.ok?"":"off"}"><span class="badge big">${x.e}</span><b>${esc(t(x.n))}</b><span class="note">${esc(t(x.d))}${x.ok?"":" · "+esc(x.prog)}</span></div>`).join("")}</div></div>
    <div class="row"><button class="btn primary" type="button" id="pfAdd">${t("+ Agregar un parque")}</button><button class="btn" type="button" id="pfRetos">🏆 ${t("Retos")}</button></div>
    <div><h3>${t("Tus marcas")}</h3>${S.marcas===null?`<p class="muted">${t("Cargando…")}</p>`:myM.length?rankList(myM.map(m=>({u:API.me,v:fmtVal(m.reto,m.valor),sub:t(RETO_L[m.reto][1])+" · "+(S.parks.get(m.parque)?.nombre||""),video:m.video,del:m.id})),ag):`<p class="muted">${t("Aún no has subido marcas.")}</p>`}</div>
    <p class="note" style="margin:0">${API.demo?t("Modo demostración: todo se guarda solo en este navegador."):t("Tu perfil queda guardado en este teléfono o navegador, sin registrarte.")}</p>
  </div>`;
  $("#back").addEventListener("click",backToList);
  $("#pfAdd").addEventListener("click",startNew);
  $("#pfRetos").addEventListener("click",()=>openRetos());
  bindApodo(()=>renderPerfil());bindDelMarcas();
}

/* Tienda de afiliados */
function openTienda(){S.view="tienda";S.sel=null;clearDraft();setSheet("full");render();panel.scrollTop=0}
function renderTienda(){
  setHash("#tienda");
  const items=shopItems();
  panel.innerHTML=`<div class="view">
    <button class="back" type="button" id="back">← ${t("Volver")}</button>
    <div><div class="eyebrow">🛒 ${t("Tienda")}</div><h2>${t("Equípate para entrenar")}</h2></div>
    <p class="note" style="margin:0">${t("Lo básico para entrenar en casa o llevar al parque. Te llevamos a la tienda para ver precios y comprar.")}</p>
    ${items.length?`<div class="shop">${items.map(x=>`<a class="prod" href="${esc(x.url)}" target="_blank" rel="sponsored noopener"><span class="picon">${svgI(ICONS[x.icono]?x.icono:"barras",26)}</span>
      <span class="pbody"><b>${esc(t(x.nombre))}</b>${x.nota?`<span class="note">${esc(t(x.nota))}</span>`:""}</span><span class="pgo">${t("Ver")} ›</span></a>`).join("")}</div>`:`<p class="muted">${t("Pronto.")}</p>`}
    <p class="note" style="margin:0">${t("Algunos enlaces son de afiliado: si compras, Mapa Calistenia recibe una pequeña comisión sin costo extra para ti. Así mantenemos el mapa gratis.")}</p>
  </div>`;
  $("#back").addEventListener("click",backToList);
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
    ${adminPhotos()}
    <h3>${t("Avisos abiertos")} (${reps.length})</h3>
    ${reps.length?`<div class="list">${reps.map(c=>{const p=S.parks.get(c.parque);return `<div class="modrow"><button type="button" class="linkish" data-open="${esc(c.parque)}"><b>⚠ ${esc(t(TIPOS[c.tipo]))}</b> · ${esc(p?p.nombre:t("Parque borrado"))}<br><span class="note">${fmtDate(c.creado)}${c.texto?" · “"+esc(c.texto)+"”":""}</span></button>
      <div class="row"><button class="btn" type="button" data-res="${esc(c.id)}">${t("Marcar resuelto")}</button></div></div>`}).join("")}</div>`:`<p class="muted">${t("No hay avisos abiertos.")}</p>`}
    ${S.comOff?`<div class="banner warn">${t("Falta activar la comunidad (check-ins, juntas y retos): ejecuta supabase/comunidad.sql en Supabase.")}</div>`:""}
    ${adminWeb()}
    ${adminViews()}
    ${adminTrainers()}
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
  bindAdminPhotos();
  bindAdminTrainers();
  panel.querySelectorAll("[data-webdias]").forEach(b=>b.addEventListener("click",()=>{S.web={dias:+b.dataset.webdias,data:undefined};renderAdmin()}));
  $("#logout").addEventListener("click",async()=>{await API.logout();S.view="lista";S.allTr=[];S.vistas=undefined;S.web=undefined;S.pendAll=undefined;S.pendPh={};await load()});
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
/* Volver al inicio: el logo lleva a la lista de parques (arriba del todo) y el botón ↑ aparece al bajar en el panel. */
function goHome(){
  hoverPop.remove();
  if(S.view!=="lista")backToList();else setSheet("mid");
  S.q="";S.geoMsg="";renderList();panel.scrollTo({top:0,behavior:"smooth"});
  if(S.myPos)fitNear();
}
$("#home").setAttribute("aria-label",t("Ir al inicio"));
$("#home").addEventListener("click",e=>{e.preventDefault();goHome()});
const topBtn=document.createElement("button");topBtn.type="button";topBtn.className="totop";topBtn.hidden=true;topBtn.textContent="↑";
topBtn.setAttribute("aria-label",t("Volver arriba"));topBtn.title=t("Volver arriba");
sheet.appendChild(topBtn);
topBtn.addEventListener("click",()=>panel.scrollTo({top:0,behavior:"smooth"}));
panel.addEventListener("scroll",()=>{topBtn.hidden=panel.scrollTop<400},{passive:true});

/* =====================================================================
   App instalable (PWA) y uso sin conexión
   ===================================================================== */
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){
  // Cuando se publica una versión nueva, la página se recarga sola una vez para usarla.
  const hadSW=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadSW&&!reloaded&&S.view!=="nuevo"){reloaded=true;location.reload()}});
  navigator.serviceWorker.register(I18N.root+"sw.js",{scope:I18N.root}).then(r=>r.update()).catch(()=>{});
}
let installEvt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;$("#installBtn").hidden=false});
$("#installBtn").addEventListener("click",async()=>{if(!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;$("#installBtn").hidden=true});
window.addEventListener("appinstalled",()=>{$("#installBtn").hidden=true});
window.addEventListener("online",()=>{if(S.offline)load()});
function saveCache(){
  if(API.demo)return;
  try{localStorage.setItem(CACHE_KEY,JSON.stringify({t:Date.now(),parks:[...S.parks.entries()].filter(([,p])=>p.estado!=="pendiente"),ratings:S.ratings,reports:S.reports,trainers:S.trainers}))}catch(e){}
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
    const [parks,ratings,reports,trainers,allTr,atl,junt,myCk]=await Promise.all([API.loadParks(),API.loadRatings(),API.loadReports().catch(()=>[]),
      API.loadTrainers().catch(()=>[]),API.admin?API.allTrainers().catch(()=>[]):[],
      API.loadAtletas().catch(()=>null),API.loadJuntadas().catch(()=>[]),API.myCheckins().catch(()=>[])]);
    S.parks=parks;S.ratings=ratings;S.reports=reports;S.trainers=trainers;S.allTr=allTr;S.loaded=true;S.offline=false;
    S.comOff=atl===null;S.atletas=new Map((atl||[]).map(a=>[a.usuario,a.apodo]));S.juntadas=junt;S.myCk=myCk;S.parkCk={};S.marcas=null;saveCache();
  }catch(e){
    const c=readCache();
    if(c){S.parks=new Map(c.parks);S.ratings=c.ratings||[];S.reports=c.reports||[];S.trainers=c.trainers||[];S.loaded=true;S.offline=true}
    else S.error=t("Revisa tu conexión e inténtalo de nuevo.");
  }
  if(firstLoad&&S.loaded){
    firstLoad=false;
    if(routeFromHash()){autoLocate(false);return}
    autoLocate(true);
    if(S.parks.size){
      const b=new maplibregl.LngLatBounds();S.parks.forEach(p=>b.extend([p.lng,p.lat]));
      if(S.parks.size===1)map.jumpTo({center:b.getCenter(),zoom:14});else map.fitBounds(b,{padding:40,maxZoom:14,duration:0});
    }
  }
  if(S.view!=="nuevo"&&S.view!=="entrenador")render();else{$("#count").textContent=nParks(S.parks.size);syncMap()}
}
function routeFromHash(){
  const h=location.hash||"";
  const m=h.match(/^#p-([A-Za-z0-9-]+)(?:\/(juntas|juntadas|ranking|rutinas|comentarios))?$/);
  if(m&&S.parks.has(m[1])){openPark(m[1]);if(m[2]){S.tab=m[2]==="juntas"?"juntadas":m[2];renderDetail()}return true}
  if(h==="#retos"){openRetos();return true}
  if(h==="#perfil"){openPerfil();return true}
  if(h==="#tienda"&&shopItems().length){openTienda();return true}
  if(h==="#admin"){openAdmin();return true}
  if(h==="#entrenador"){openTrainer();return true}
  return false;
}
window.addEventListener("hashchange",()=>{if(S.loaded)routeFromHash()});
// Estadísticas de visitas con Cloudflare Web Analytics (gratis, sin cookies). Se activa poniendo el token en config.js.
if(CFG.cloudflareAnalytics&&!/^(localhost|127\.|192\.168\.)/.test(location.hostname)){const s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.dataset.cfBeacon=JSON.stringify({token:CFG.cloudflareAnalytics,spa:true});document.head.appendChild(s)}
load();
})();
