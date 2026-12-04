// Lógica de la interfaz
let openId=null,showRes=false,reports=[],uid='local',admin=false,adminEmail=null,tab='map',view={z:1,x:0,y:0,set:false},draft=null,cat=null,lf='activos',lc='todas';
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
  const paintAdm=()=>{const b=$('#adm');b.textContent=admin?'🔓 Admin':'🔒 Admin';b.classList.toggle('p',admin);b.title=admin&&adminEmail?'Sesión: '+adminEmail+' (clic para salir)':'Iniciar sesión como administrador'};
  const refresh=()=>{paintAdm();draw();if(openId&&$('#sheet').classList.contains('show'))detail(openId)};
  if(A.available){
    // Administración con cuentas de Firebase (correo y contraseña)
    A.onChange(email=>{admin=!!email;adminEmail=email;refresh()});
    $('#adm').onclick=()=>{if(admin){A.logout()}else loginForm()};
  }else{
    // Sin Firebase (modo local): se usa el PIN de data.js
    $('#adm').onclick=()=>{
      if(admin){admin=false}else{const p=prompt('PIN de administrador:');if(p===ADMIN_PIN)admin=true;else if(p!==null)alert('PIN incorrecto')}
      refresh();
    };
  }
  $('#scrim').onclick=close;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sheet').classList.contains('show'))close()});
  Storage.subscribe(l=>{reports=l;draw();if(openId&&$('#sheet').classList.contains('show'))detail(openId)});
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
      <div id="scroll"><div id="stage"><img src="img/croquis.jpg" alt="Croquis del Instituto Tecnológico de Oaxaca" draggable="false"><svg viewBox="0 0 1 1" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><polygon points="${POLY.map(p=>p.join(',')).join(' ')}" fill="rgba(27,107,71,.05)" stroke="#1b6b47" stroke-width=".004" stroke-dasharray=".01 .008" vector-effect="non-scaling-stroke"/></svg>${pins()}</div></div>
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
  const s=$('#sheet');s.classList.add('show');
  s.innerHTML=`<h2>Nuevo reporte</h2><label>¿Qué pasa?</label><div class="cats">${Object.entries(CATS).map(([k,v])=>`<button data-c="${k}"><span>${v[0]}</span>${v[1]}</button>`).join('')}</div>
  <div class="zone">📍 <span>Zona detectada: <b>${esc(draft.place)}</b></span></div>
  <label for="ds">Descripción breve</label><textarea id="ds" rows="3" maxlength="300" placeholder="Ej. No hay agua en los baños (planta alta)"></textarea>
  <small class="mut" style="display:block;margin-top:6px">🔒 Reporte anónimo: no escribas nombres ni datos personales. Se guarda solo la ubicación, la categoría y tu descripción.</small>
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
  const s=$('#sheet');s.classList.add('show');draft=null;
  const voted=(r.voters||[]).includes(uid),nv=(r.voters||[]).length;
  s.innerHTML=`<div class="sh-head"><div class="av" style="background:${CATCOL[r.cat]||'#888'}22">${CATS[r.cat][0]}</div><div><h2>${CATS[r.cat][1]}</h2>${stag(r.status)}</div></div>
  <p style="margin:6px 0">${esc(r.desc)}</p><small class="mut">📍 ${esc(r.place)} · ${new Date(r.ts).toLocaleString('es-MX')}</small>
  <div class="sh-actions"><button class="btn p big" id="vt">${voted?'✅ Ya lo viste ('+nv+') · quitar':'👍 Yo también lo vi ('+nv+')'}</button><button class="btn big" id="cl">Cerrar</button></div>
  ${admin?`<label>Estado (solo administrador)</label><div class="sh-actions" style="margin-top:0">${Object.entries(ST).map(([k,v])=>`<button class="btn ${r.status===k?'p':''}" data-s="${k}">${v[0]}</button>`).join('')}<button class="btn danger" id="dl">🗑️ Eliminar</button></div>`:''}`;
  $('#cl').onclick=close;
  $('#vt').onclick=()=>patch(id,voted?{unvoters:[uid]}:{voters:[uid]});
  const dl=$('#dl');if(dl)dl.onclick=async()=>{if(!confirm('¿Eliminar este reporte definitivamente?'))return;await remove(id);close()};
  s.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{await patch(id,{status:b.dataset.s,doneTs:b.dataset.s==='resuelto'?Date.now():null});close()});
}
function loginForm(){
  const s=$('#sheet');openId=null;draft=null;s.classList.add('show');
  s.innerHTML=`<h2>Acceso de administradores</h2><small class="mut">Solo para el equipo autorizado. Con tu cuenta puedes cambiar el estado de los reportes y eliminarlos.</small>
  <form id="lf" autocomplete="on"><label for="em">Correo</label><input id="em" type="email" autocomplete="username" required placeholder="correo@ejemplo.com">
  <label for="pw">Contraseña</label><input id="pw" type="password" autocomplete="current-password" required>
  <small id="er" role="alert"></small>
  <div class="sh-actions"><button class="btn p big" id="go" type="submit">Entrar</button><button class="btn big" id="no" type="button">Cancelar</button></div></form>`;
  $('#no').onclick=close;$('#em').focus();
  $('#lf').onsubmit=async e=>{
    e.preventDefault();const go=$('#go');go.disabled=true;go.textContent='Entrando…';$('#er').textContent='';
    try{await Storage.auth.login($('#em').value.trim(),$('#pw').value);close()}
    catch(err){
      const c=err&&err.code||'';
      $('#er').textContent=/too-many/.test(c)?'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.':/network/.test(c)?'No hay conexión. Revisa tu internet.':'Correo o contraseña incorrectos.';
      go.disabled=false;go.textContent='Entrar';
    }
  };
}
function close(){openId=null;draft=null;$('#sheet').classList.remove('show');draw()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;close()});
init();
