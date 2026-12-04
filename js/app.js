// Lógica de la interfaz
let openId=null,showRes=false,reports=[],uid='local',admin=false,role=null,adminEmail=null,tab='map',view={z:1,x:0,y:0,set:false},draft=null,cat=null,lf='activos',lc='todas';
const $=s=>document.querySelector(s);
const esc=s=>{const d=document.createElement('div');d.textContent=s==null?'':s;return d.innerHTML};
const ban=t=>{const b=$('#ban');b.textContent=t;b.style.display='block'};
const HINT='Toca dentro del campus para marcar un problema';
const CATCOL={basura:'#8a7650',agua:'#2b7bb9',luz:'#d9951a',clima:'#3aa0c4',mob:'#8a6bb0',seg:'#d64545'};
const ago=t=>{if(!t)return'';const m=Math.round((Date.now()-t)/6e4);if(m<1)return'hace un momento';if(m<60)return`hace ${m} min`;const h=Math.round(m/60);if(h<24)return`hace ${h} h`;const d=Math.round(h/24);return`hace ${d} ${d===1?'día':'días'}`};
const cnt=s=>reports.filter(r=>r.status===s).length;
const stag=s=>ST[s]?`<span class="tag" style="background:${ST[s][1]}">${ST[s][0]}</span>`:'';

function init(){
  uid=Storage.userId();
  const lv=$('#live');lv.textContent=Storage.mode==='nube'?'En vivo':'Solo en este equipo';if(Storage.mode!=='nube')lv.classList.add('off');
  const A=Storage.auth;
  const paintAdm=()=>{
    const b=$('#adm');
    if(A.available){b.style.display=role?'':'none';b.textContent=admin?'🔓 Admin · Salir':'Salir';b.classList.toggle('p',admin);b.title=adminEmail?'Sesión: '+adminEmail:''}
    else{b.textContent=admin?'🔓 Admin':'🔒 Admin';b.classList.toggle('p',admin);b.title='Acceso de administrador (modo local)'}
  };
  const refresh=()=>{paintAdm();draw();if(openId&&$('#sheet').classList.contains('show'))detail(openId)};
  const nuevos=l=>{reports=l;draw();if(openId&&$('#sheet').classList.contains('show'))detail(openId)};
  $('#scrim').onclick=close;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sheet').classList.contains('show'))close()});
  if(A.available){
    // Con Firebase: todos inician sesión. El rol (administrador, revisión o estudiante) lo decide la cuenta.
    gate('wait');
    A.onChange(i=>{
      if(!i){role=null;admin=false;adminEmail=null;uid=Storage.userId();Storage.stop();reports=[];close();paintAdm();gate('login');return}
      adminEmail=i.email;
      if(i.rol==='admin'||i.rol==='lector'||i.rol==='estudiante'){
        role=i.rol;admin=role==='admin';uid=i.uid;gate(null);paintAdm();Storage.subscribe(nuevos);draw();
      }else{
        role=null;admin=false;Storage.stop();reports=[];paintAdm();gate(i.rol==='sinverificar'?'verify':'noaccess',i);
      }
    });
    $('#adm').onclick=()=>A.logout();
  }else{
    // Sin Firebase (modo local): se usa el PIN de data.js, solo para pruebas
    $('#adm').onclick=()=>{
      if(admin){admin=false}else{const p=prompt('PIN de administrador:');if(p===ADMIN_PIN)admin=true;else if(p!==null)alert('PIN incorrecto')}
      refresh();
    };
    Storage.subscribe(nuevos);
  }
}
const save=r=>Storage.add(r);
const patch=(id,d)=>Storage.update(id,d);
const remove=id=>Storage.remove(id);

function pins(){
  return reports.filter(r=>showRes||r.status!=='resuelto').map(r=>{
    const v=(r.voters||[]).length;
    return `<div class="pin s-${esc(r.status)}" data-id="${esc(r.id)}" style="left:${r.x*100}%;top:${r.y*100}%;--sc:${ST[r.status]?ST[r.status][1]:'#888'}" title="${esc(CATS[r.cat]?CATS[r.cat][1]:'')} · ${esc(r.place)}"><b>${CATS[r.cat]?CATS[r.cat][0]:'📍'}</b>${v>1?`<em>${v}</em>`:''}</div>`;
  }).join('')+(draft?`<div class="pin draft" style="left:${draft.x*100}%;top:${draft.y*100}%"><b>📌</b></div>`:'');
}

function draw(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  const m=$('#main');m.className=tab;
  if(tab==='map'){
    const nres=cnt('resuelto');
    m.innerHTML=`<div id="mapwrap">
      <div id="scroll"><div id="stage"><img src="img/croquis.jpg" alt="Croquis del Instituto Tecnológico de Oaxaca" draggable="false"><svg viewBox="0 0 1 1" preserveAspectRatio="none" style="position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;pointer-events:none"><polygon points="${POLY.map(p=>p.join(',')).join(' ')}" fill="rgba(27,107,71,.05)" stroke="#1b6b47" stroke-width=".004" stroke-dasharray=".01 .008" vector-effect="non-scaling-stroke"/></svg>${pins()}</div></div>
      <div class="float legend"><span><i style="background:${ST.pendiente[1]}"></i>${cnt('pendiente')} pendientes</span><span><i style="background:${ST.atencion[1]}"></i>${cnt('atencion')} en atención</span></div>
      <div class="float zoomc"><button id="zi" aria-label="Acercar" title="Acercar">＋</button><button id="zo" aria-label="Alejar" title="Alejar">－</button><button id="zr" aria-label="Ver todo el campus" title="Ver todo el campus">⤢</button></div>
      <button class="float ${showRes?'on':''}" id="tr">${showRes?'Ocultar':'Ver'} resueltos (${nres})</button>
      <div class="float" id="hint">${HINT}</div></div>`;
    $('#tr').onclick=()=>{showRes=!showRes;draw()};
    mapView();
    }else if(tab==='list'){
    list(m);
  }else stats(m);
}

// ---- Zoom y desplazamiento del mapa (rueda, arrastre y pellizco) ----
function mapView(){
  const sc=$('#scroll'),st=$('#stage'),img=st.querySelector('img');
  const dims=()=>{const w=sc.clientWidth,h=sc.clientHeight,r=(img.naturalWidth?img.naturalHeight/img.naturalWidth:1.2447);return{w,h,sh:w*r}};
  const minZ=()=>{const d=dims();return Math.min(1,d.h/d.sh)};
  const clamp=()=>{
    const d=dims();
    if(!d.w||!d.h)return false; // mapa oculto o sin tamaño todavía
    if(![view.z,view.x,view.y].every(Number.isFinite)){view.z=1;view.x=0;view.y=0}
    view.z=Math.max(minZ(),Math.min(6,view.z));
    const W=d.w*view.z,H=d.sh*view.z;
    view.x=W<=d.w?(d.w-W)/2:Math.min(0,Math.max(d.w-W,view.x));
    view.y=H<=d.h?(d.h-H)/2:Math.min(0,Math.max(d.h-H,view.y));
    return true;
  };
  const apply=(anim,tries=0)=>{
    if(!clamp()){if(tries<20)requestAnimationFrame(()=>apply(anim,tries+1));return}
    st.classList.toggle('anim',!!anim);
    st.style.setProperty('--z',view.z);
    st.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;
  };
  // zoom manteniendo fijo el punto (cx,cy) en pantalla
  const zoomAt=(f,cx,cy,anim)=>{
    const z0=view.z,z1=Math.max(minZ(),Math.min(6,z0*f)),k=z1/z0;
    view.x=cx-(cx-view.x)*k;view.y=cy-(cy-view.y)*k;view.z=z1;apply(anim);
  };
  const center=()=>({x:sc.clientWidth/2,y:sc.clientHeight/2});
  if(!view.set){view.z=1;view.x=0;view.y=0;view.set=true}
  apply(false);
  if(!img.complete)img.addEventListener('load',()=>apply(false),{once:true});
  $('#zi').onclick=()=>{const c=center();zoomAt(1.5,c.x,c.y,true)};
  $('#zo').onclick=()=>{const c=center();zoomAt(1/1.5,c.x,c.y,true)};
  $('#zr').onclick=()=>{view.z=minZ();view.x=0;view.y=0;apply(true)};
  // rueda del ratón
  let wf=1,wx=0,wy=0,raf=0;
  sc.addEventListener('wheel',e=>{
    e.preventDefault();
    const r=sc.getBoundingClientRect();wx=e.clientX-r.left;wy=e.clientY-r.top;
    const dy=e.deltaMode===1?e.deltaY*33:e.deltaY;
    wf*=Math.exp(-dy*0.0016);
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;const f=wf;wf=1;zoomAt(f,wx,wy,false)});
  },{passive:false});
  sc.addEventListener('contextmenu',e=>e.preventDefault());
  // arrastre (clic derecho, central o izquierdo) y pellizco
  const ptr=new Map();let moved=false,startX=0,startY=0,pinch=null,btn=0;
  sc.addEventListener('pointerdown',e=>{
    ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});btn=e.button;
    if(ptr.size===1){moved=false;startX=e.clientX;startY=e.clientY}
    if(ptr.size===2){const [p,q]=[...ptr.values()];pinch={d:Math.hypot(p.x-q.x,p.y-q.y),cx:(p.x+q.x)/2,cy:(p.y+q.y)/2};moved=true}
    if(e.button===2||e.button===1){moved=true;sc.setPointerCapture(e.pointerId);sc.classList.add('drag');e.preventDefault()}
  });
  sc.addEventListener('pointermove',e=>{
    const p=ptr.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(ptr.size===2&&pinch){
      const [a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,r=sc.getBoundingClientRect();
      view.x+=cx-pinch.cx;view.y+=cy-pinch.cy;
      zoomAt(d/pinch.d,cx-r.left,cy-r.top,false);pinch.d=d;pinch.cx=cx;pinch.cy=cy;return;
    }
    if(!moved&&Math.hypot(e.clientX-startX,e.clientY-startY)>5){moved=true;try{sc.setPointerCapture(e.pointerId)}catch(_){}sc.classList.add('drag')}
    if(moved&&ptr.size===1){view.x+=dx;view.y+=dy;apply(false)}
  });
  const end=e=>{ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(!ptr.size){sc.classList.remove('drag');setTimeout(()=>{moved=false},0)}};
  sc.addEventListener('pointerup',end);sc.addEventListener('pointercancel',end);
  window.addEventListener('resize',()=>{if($('#scroll')===sc)apply(false)});
  // clic: abrir reporte o crear uno nuevo (solo si no fue un arrastre)
  st.onclick=e=>{
    if(moved||btn!==0)return;
    const p=e.target.closest('.pin');
    if(p&&p.dataset.id){detail(p.dataset.id);return}
    if(role==='lector'){const hn=$('#hint');hn.textContent='Tu cuenta es de solo lectura: no puede crear reportes.';hn.classList.add('warn');setTimeout(()=>{hn.textContent=HINT;hn.classList.remove('warn')},3000);return}
    const r=img.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    if(!inside(x,y)){const hn=$('#hint');hn.textContent='Marca dentro del perímetro punteado del campus';hn.classList.add('warn');setTimeout(()=>{hn.textContent=HINT;hn.classList.remove('warn')},3000);return}
    draft={x,y,place:zoneAt(x,y)};cat=null;form();draw();
  };
}

function list(m){
  const f=lf==='activos'?r=>r.status!=='resuelto':lf==='todos'?()=>true:r=>r.status===lf;
  const l=reports.filter(f).filter(r=>lc==='todas'||r.cat===lc).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const sc=[['activos','Activos'],['pendiente','Pendientes'],['atencion','En atención'],['resuelto','Resueltos'],['todos','Todos']];
  m.innerHTML=`<div class="page"><h2>Reportes</h2>
    <div class="chips" id="fs">${sc.map(([k,v])=>`<button class="chip ${lf===k?'on':''}" data-f="${k}">${v}</button>`).join('')}</div>
    <div class="chips" id="fc"><button class="chip ${lc==='todas'?'on':''}" data-c="todas">Todas</button>${Object.entries(CATS).map(([k,v])=>`<button class="chip ${lc===k?'on':''}" data-c="${k}">${v[0]} ${v[1]}</button>`).join('')}</div>`+
    (l.length?l.map(r=>`<div class="card item" data-id="${esc(r.id)}" tabindex="0" style="--ic:${CATCOL[r.cat]||'#888'}"><div class="av" style="background:${CATCOL[r.cat]||'#888'}22">${CATS[r.cat]?CATS[r.cat][0]:'📍'}</div><div><div class="top"><b>${CATS[r.cat]?esc(CATS[r.cat][1]):''}</b>${stag(r.status)}</div><p>${esc(r.desc)}</p><div class="meta"><span>📍 ${esc(r.place)}</span><span>👍 ${(r.voters||[]).length}</span><span>${ago(r.ts)}</span></div></div></div>`).join('')
    :`<div class="card empty"><div class="big">${reports.length?'Nada con este filtro':'Todavía no hay reportes'}</div>${reports.length?'Prueba con otro estado o tipo de problema.':'Abre el mapa, toca el lugar del problema y cuéntanos qué pasa.'}<br><button class="btn p" id="gomap">Ir al mapa</button></div>`)+`</div>`;
  m.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{lf=b.dataset.f;draw()});
  m.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{lc=b.dataset.c;draw()});
  m.querySelectorAll('.item').forEach(c=>{c.onclick=()=>detail(c.dataset.id);c.onkeydown=e=>{if(e.key==='Enter')detail(c.dataset.id)}});
  const g=$('#gomap');if(g)g.onclick=()=>{tab='map';draw()};
}

function stats(m){
  const n=reports.length,res=reports.filter(r=>r.status==='resuelto');
  const by=(f)=>{const o={};reports.forEach(r=>{const k=f(r);o[k]=(o[k]||0)+1});return Object.entries(o).sort((a,b)=>b[1]-a[1])};
  const bars=(arr,lab,col)=>{const mx=Math.max(1,...arr.map(a=>a[1]));return arr.map(a=>`<div class="row"><span>${esc(lab(a[0]))}</span><div class="track"><div class="bar" style="width:${a[1]/mx*100}%;${col?'background:'+(col(a[0])||''):''}"></div></div><b>${a[1]}</b></div>`).join('')||'<small class="mut">Sin datos todavía.</small>'};
  const hrs=res.filter(r=>r.doneTs&&r.ts).map(r=>(r.doneTs-r.ts)/36e5);
  const avg=hrs.length?(hrs.reduce((a,b)=>a+b,0)/hrs.length).toFixed(1)+' h':'—';
  const eco=reports.filter(r=>r.cat==='agua'||r.cat==='luz'||r.cat==='clima').length;
  const seg=Object.keys(ST).map(k=>[k,cnt(k)]);
  m.innerHTML=`<div class="page"><h2>Estadísticas</h2>
  <div class="kpis"><div class="kpi"><b>${n}</b><small>reportes</small></div><div class="kpi"><b>${n?Math.round(res.length/n*100):0}%</b><small>resueltos</small></div><div class="kpi"><b>${avg}</b><small>tiempo medio de solución</small></div></div>
  <div class="card"><h3>Estado de los reportes</h3>${n?`<div class="stack">${seg.map(([k,v])=>`<i style="width:${v/n*100}%;background:${ST[k][1]}"></i>`).join('')}</div>`:''}<div class="sleg">${seg.map(([k,v])=>`<span><i style="background:${ST[k][1]}"></i>${ST[k][0]}: <b>${v}</b></span>`).join('')}</div></div>
  <div class="card"><h3>Por tipo de problema</h3>${bars(by(r=>r.cat),k=>CATS[k]?CATS[k][0]+' '+CATS[k][1]:k,k=>CATCOL[k])}</div>
  <div class="card"><h3>Zonas con más reportes</h3>${bars(by(r=>r.place).slice(0,6),k=>k)}</div>
  <div class="card"><h3>Relación con los ODS</h3>${bars(by(r=>ODS[r.cat]||'—'),k=>k)}<small class="mut">${eco} de ${n} reportes son de desperdicio de agua o energía.</small></div></div>`;
}

function form(){
  const s=$('#sheet');s.classList.add('show');document.body.classList.add('sh-open');
  s.innerHTML=`<h2>Nuevo reporte</h2><label>¿Qué pasa?</label><div class="cats">${Object.entries(CATS).map(([k,v])=>`<button data-c="${k}"><span>${v[0]}</span>${v[1]}</button>`).join('')}</div>
  <div class="zone">📍 <span>Zona detectada: <b>${esc(draft.place)}</b></span></div>
  <label for="ds">Descripción breve</label><textarea id="ds" rows="3" maxlength="300" placeholder="Ej. No hay agua en los baños (planta alta)"></textarea>
  <small class="mut" style="display:block;margin-top:6px">${Storage.mode==='nube'?'🔒 Los administradores pueden ver quién hizo este reporte; los demás usuarios no. No escribas nombres ni datos personales.':'🔒 Reporte anónimo: no escribas nombres ni datos personales.'}</small>
  <div class="sh-actions"><button class="btn p big" id="ok">Enviar reporte</button><button class="btn big" id="no">Cancelar</button></div><small id="er"></small>`;
  s.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{cat=b.dataset.c;s.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x===b))});
  $('#no').onclick=close;
  $('#ok').onclick=async()=>{
    const ds=$('#ds').value.trim();
    if(!cat||!ds){$('#er').textContent='Elige un tipo de problema y escribe una descripción.';return}
    const rev=Moderacion.revisar(ds);
    if(rev){$('#er').textContent=rev;return}
    await save({cat,place:draft.place,desc:ds,x:draft.x,y:draft.y,status:'pendiente',voters:[uid],ts:Date.now()});
    close();
  };
}

function detail(id){
  openId=id;
  const r=reports.find(x=>x.id===id);if(!r)return;
  const s=$('#sheet');s.classList.add('show');document.body.classList.add('sh-open');draft=null;
  const voted=(r.voters||[]).includes(uid),nv=(r.voters||[]).length;
  s.innerHTML=`<div class="sh-head"><div class="av" style="background:${CATCOL[r.cat]||'#888'}22">${CATS[r.cat][0]}</div><div><h2>${CATS[r.cat][1]}</h2>${stag(r.status)}</div></div>
  <p style="margin:6px 0">${esc(r.desc)}</p><small class="mut">📍 ${esc(r.place)} · ${new Date(r.ts).toLocaleString('es-MX')}</small>
  ${admin?'<div id="au" class="zone" style="margin-top:10px">👤 <span>Reportó: cargando…</span></div>':''}
  <div class="sh-actions">${role==='lector'?`<small class="mut">👍 ${nv} personas lo vieron</small>`:`<button class="btn p big" id="vt">${voted?'✅ Ya lo viste ('+nv+') · quitar':'👍 Yo también lo vi ('+nv+')'}</button>`}<button class="btn big" id="cl">Cerrar</button></div>
  ${admin?`<label>Estado (solo administrador)</label><div class="sh-actions" style="margin-top:0">${Object.entries(ST).map(([k,v])=>`<button class="btn ${r.status===k?'p':''}" data-s="${k}">${v[0]}</button>`).join('')}<button class="btn danger" id="dl">🗑️ Eliminar</button></div>`:''}`;
  $('#cl').onclick=close;
  const vt=$('#vt');if(vt)vt.onclick=()=>patch(id,voted?{unvoters:[uid]}:{voters:[uid]});
  if(admin)Storage.autor(id).then(nc=>{const el=$('#au');if(el&&openId===id)el.lastElementChild.textContent=nc?('Reportó: '+nc):'Reportó: sin registro (reporte anterior al inicio de sesión)'});
  const dl=$('#dl');if(dl)dl.onclick=async()=>{if(!confirm('¿Eliminar este reporte definitivamente?'))return;await remove(id);close()};
  s.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{await patch(id,{status:b.dataset.s,doneTs:b.dataset.s==='resuelto'?Date.now():null});close()});
}
// ---- Pantalla de acceso (estudiantes, revisión y administradores) ----
const LOGO='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5c-5.8 0-10.5 4.5-10.5 10.2 0 7.3 8.2 14.2 9.9 15.6.4.3.9.3 1.3 0 1.7-1.4 9.8-8.3 9.8-15.6C26.5 7 21.8 2.5 16 2.5z" fill="currentColor"/><path d="M11.5 15.5c0-3.4 2.4-5.8 6.6-6.2.3 4.2-1.8 7-5.4 7.4M12.2 17.2c1.6-2.2 3.6-3.6 5.9-4.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
let gtab='in',gnote='';
const errAuth=e=>{
  const c=(e&&e.code)||'';
  if(c==='app/numero-invalido')return'Escribe tu número de control (8 dígitos) o tu correo @'+Storage.dominio+'.';
  if(/email-already-in-use/.test(c))return'Ese número de control ya tiene una cuenta. Entra con tu contraseña o usa "Olvidé mi contraseña".';
  if(/weak-password/.test(c))return'La contraseña es muy débil. Usa al menos 8 caracteres.';
  if(/too-many/.test(c))return'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  if(/network/.test(c))return'No hay conexión. Revisa tu internet.';
  if(/invalid-email/.test(c))return'Escribe tu número de control (8 dígitos) o un correo válido.';
  if(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c))return'Número de control o contraseña incorrectos.';
  return'No se pudo completar. Inténtalo de nuevo.';
};
function gate(mode,info){
  let g=$('#gate');
  if(!mode){if(g)g.remove();return}
  if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g)}
  const A=Storage.auth,msg=gnote;gnote='';
  const card=inner=>{g.innerHTML=`<div class="g-card"><div class="g-brand">${LOGO}<div><h1>Punto Cri-ITO</h1><small class="mut">Mapa colaborativo de incidencias</small></div></div>${inner}</div>`};
  const err=t=>{const e=$('#gerr');if(e)e.textContent=t||''};
  if(mode==='wait'){card('<p class="mut" style="margin:10px 0 0">Cargando…</p>');return}
  if(mode==='verify'){
    const [n,d]=(info.email||'').split('@'),m=n.length>4?n.slice(0,2)+'••••'+n.slice(-2):n;
    card(`<h2>Revisa tu correo</h2><p>Enviamos un enlace de verificación a <b>${esc(m+'@'+d)}</b>. Ábrelo y después pulsa el botón.</p>
    <small class="mut">Si no lo ves en unos minutos, revisa la carpeta de Spam o correo no deseado.</small>
    <small id="gerr" class="g-err" role="alert">${esc(msg)}</small>
    <div class="sh-actions"><button class="btn p big" id="g-ok">Ya lo verifiqué</button><button class="btn big" id="g-re">Reenviar enlace</button></div>
    <button class="g-link" id="g-out">Salir</button>`);
    $('#g-ok').onclick=async()=>{
      try{gnote='Todavía no aparece verificado. Abre el enlace del correo y vuelve a intentarlo.';await A.refresh()}catch(e){gnote='';err(errAuth(e))}
    };
    $('#g-re').onclick=async()=>{try{await A.resend();gnote='Enlace reenviado. Revisa también Spam.';gate('verify',info)}catch(e){gnote='';err(errAuth(e))}};
    $('#g-out').onclick=()=>A.logout();
    return;
  }
  if(mode==='noaccess'){
    card(`<h2>Esta cuenta no tiene acceso</h2><p>Punto Cri-ITO es para estudiantes (número de control) y docentes del ITO. Si crees que es un error, avisa a los administradores.</p>
    <div class="sh-actions"><button class="btn p big" id="g-out">Salir</button></div>`);
    $('#g-out').onclick=()=>A.logout();
    return;
  }
  // mode==='login'
  const up=gtab==='up';
  card(`<div class="g-tabs"><button data-g="in" class="${up?'':'on'}">Entrar</button><button data-g="up" class="${up?'on':''}">Crear cuenta</button></div>
  <form id="gf" autocomplete="on" novalidate>
    <label for="g-id">${up?'Número de control o correo institucional':'Número de control o correo'}</label>
    <input id="g-id" autocomplete="username"  autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="${up?'24160000 o nombre@'+Storage.dominio:'Número de control o correo'}">
    <label for="g-pw">Contraseña</label>
    <input id="g-pw" type="password" autocomplete="${up?'new-password':'current-password'}" ${up?'placeholder="Mínimo 8 caracteres"':''}>
    ${up?`<label for="g-pw2">Repite la contraseña</label><input id="g-pw2" type="password" autocomplete="new-password">
    <small class="g-note" style="display:block;margin-top:10px">Te enviaremos un enlace de verificación a tu correo institucional (número de control + @${esc(Storage.dominio)}, o tu correo completo si eres docente). Los administradores pueden ver quién hizo cada reporte; los demás usuarios no.</small>`:''}
    <small id="gerr" class="g-err" role="alert">${esc(msg)}</small>
    <div class="sh-actions"><button class="btn p big" id="g-go" type="submit" style="width:100%">${up?'Crear cuenta':'Entrar'}</button></div>
    ${up?'':'<button class="g-link" id="g-fp" type="button">Olvidé mi contraseña</button>'}
  </form>`);
  g.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{gtab=b.dataset.g;gate('login')});
  const fp=$('#g-fp');
  if(fp)fp.onclick=async()=>{
    const id=$('#g-id').value.trim();
    if(!id){err('Escribe primero tu número de control.');return}
    try{await A.reset(id)}catch(e){if(!/user-not-found|invalid-email/.test((e&&e.code)||'')){err(errAuth(e));return}}
    const e2=$('#gerr');e2.className='g-err g-ok';e2.textContent='Si la cuenta existe, te enviamos un enlace para cambiar la contraseña. Revisa tu correo (y Spam).';
  };
  $('#gf').onsubmit=async ev=>{
    ev.preventDefault();
    const id=$('#g-id').value.trim(),pw=$('#g-pw').value,btn=$('#g-go');
    if(!id||!pw){err('Escribe tu número de control y tu contraseña.');return}
    if(up){
      if(!A.esCuenta(id)){err(errAuth({code:'app/numero-invalido'}));return}
      if(pw.length<8){err('La contraseña debe tener al menos 8 caracteres.');return}
      if(pw!==$('#g-pw2').value){err('Las contraseñas no coinciden.');return}
    }
    btn.disabled=true;btn.textContent=up?'Creando cuenta…':'Entrando…';err('');
    try{await (up?A.signUp(id,pw):A.login(id,pw))}
    catch(e){err(errAuth(e));btn.disabled=false;btn.textContent=up?'Crear cuenta':'Entrar'}
  };
}
function close(){openId=null;draft=null;$('#sheet').classList.remove('show');document.body.classList.remove('sh-open');draw()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;close()});
init();
