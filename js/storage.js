// Capa de almacenamiento y sesión.
// Si FIREBASE_CONFIG está lleno, usa Firestore + Authentication (compartido y en vivo).
// Si no, usa localStorage (solo este navegador, para pruebas).
const Storage=(()=>{
  // localStorage puede fallar (Safari en modo privado, cookies bloqueadas): se usa memoria como respaldo
  const mem={};
  const ls={
    get(k){try{return localStorage.getItem(k)}catch(e){return mem[k]===undefined?null:mem[k]}},
    set(k,v){try{localStorage.setItem(k,v)}catch(e){mem[k]=v}}
  };
  const uid=()=>{let u=ls.get('tecreporta_uid');if(!u){u='u'+Math.random().toString(36).slice(2,10);ls.set('tecreporta_uid',u)}return u};
  const cloud=typeof firebase!=='undefined'&&typeof FIREBASE_CONFIG!=='undefined'&&FIREBASE_CONFIG.apiKey&&!FIREBASE_CONFIG.apiKey.startsWith('PEGA');

  if(cloud){
    // Correo de los estudiantes: número de control (8 dígitos) + este dominio.
    const DOMINIO='itoaxaca.edu.mx';
    // Docentes: correo completo en el mismo dominio; entran igual que un estudiante.
    const DOMINIO_PERSONAL=DOMINIO;
    const esNumero=s=>/^\d{8}$/.test(s);
    const esPersonal=s=>/^[a-z0-9._-]+$/.test(s.split('@')[0]||'')&&s.split('@')[1]===DOMINIO_PERSONAL&&s.split('@').length===2;
    const esCuenta=s=>esNumero((s||'').trim())||esPersonal((s||'').trim().toLowerCase());
    const aCorreo=s=>{s=(s||'').trim().toLowerCase();return esNumero(s)?s+'@'+DOMINIO:s};

    firebase.initializeApp(FIREBASE_CONFIG);
    const db=firebase.firestore();
    const col=db.collection('reportes');
    const au=typeof firebase.auth==='function'?firebase.auth():null;
    if(au)au.languageCode='es'; // correos de verificación y de contraseña en español
    let user=null,unsub=null,emitir=()=>{};

    const fail=e=>{
      console.error(e);const b=document.getElementById('ban');
      if(b){
        b.textContent=(e&&e.code==='permission-denied')?'Firebase no permitió esta acción. Verifica que tu cuenta tenga permiso para hacerlo.':'Error con Firebase: revisa tu conexión y las reglas de Firestore.';
        b.style.display='block';setTimeout(()=>{b.style.display='none'},8000);
      }
    };

    // Rol de la cuenta: admin, lector (revisión), estudiante, o sin acceso / sin verificar.
    async function rol(u){
      const mail=(u.email||'').toLowerCase();
      try{if((await db.collection('admins').doc(mail).get()).exists)return'admin'}catch(e){}
      try{if((await db.collection('lectores').doc(mail).get()).exists)return'lector'}catch(e){}
      if(!u.emailVerified)return'sinverificar';
      if((mail.endsWith('@'+DOMINIO)&&esNumero(mail.split('@')[0]))||esPersonal(mail))return'estudiante';
      return'sinacceso';
    }
    const info=async u=>({email:u.email,uid:u.uid,rol:await rol(u)});

    return{
      mode:'nube',
      dominio:DOMINIO,dominioPersonal:DOMINIO_PERSONAL,
      userId:()=>user?user.uid:uid(),
      auth:{
        available:!!au,
        esNumero,esCuenta,
        onChange(f){
          emitir=f;
          au.onAuthStateChanged(async u=>{user=u;f(u?await info(u):null)});
        },
        async signUp(nc,pass){
          nc=(nc||'').trim().toLowerCase();
          if(!esCuenta(nc))throw{code:'app/numero-invalido'};
          const cred=await au.createUserWithEmailAndPassword(aCorreo(nc),pass);
          await cred.user.sendEmailVerification();
        },
        login(id,pass){return au.signInWithEmailAndPassword(aCorreo(id),pass)},
        async resend(){if(user)await user.sendEmailVerification()},
        // Después de abrir el enlace del correo: actualiza la sesión con la verificación
        async refresh(){
          if(!user)return;
          await user.reload();await user.getIdToken(true);
          user=au.currentUser||user;emitir(user?await info(user):null);
        },
        reset(id){return au.sendPasswordResetEmail(aCorreo(id))},
        logout(){return au.signOut()}
      },
      subscribe(f){
        if(unsub)unsub();
        unsub=col.onSnapshot(s=>f(s.docs.map(d=>({id:d.id,...d.data()}))),fail);
      },
      stop(){if(unsub){unsub();unsub=null}},
      // Crea el reporte y, junto con él, el registro de quién lo hizo (solo lo leen los administradores)
      async add(r){
        try{
          const ref=col.doc(),b=db.batch();
          b.set(ref,r);
          if(user)b.set(db.collection('autores').doc(ref.id),{nc:(user.email||'').split('@')[0],uid:user.uid,ts:Date.now()});
          await b.commit();
        }catch(e){fail(e)}
      },
      async autor(id){
        try{const d=await db.collection('autores').doc(id).get();return d.exists?d.data().nc:null}catch(e){return null}
      },
      async update(id,data){
        try{
          const F=firebase.firestore.FieldValue;
          if(data.voters)data={...data,voters:F.arrayUnion(...data.voters)};
          if(data.unvoters){data={voters:F.arrayRemove(...data.unvoters)}}
          await col.doc(id).update(data);
        }catch(e){fail(e)}
      },
      async remove(id){
        try{const b=db.batch();b.delete(col.doc(id));b.delete(db.collection('autores').doc(id));await b.commit()}catch(e){fail(e)}
      }
    };
  }

  const KEY='tecreporta_ito_reportes';
  const read=()=>{try{return JSON.parse(ls.get(KEY))||[]}catch(e){return[]}};
  const write=l=>ls.set(KEY,JSON.stringify(l));
  const subs=[];
  const notify=()=>subs.forEach(f=>f(read()));
  window.addEventListener('storage',e=>{if(e.key===KEY)notify()});
  return{
    mode:'local',
    userId:uid,
    auth:{available:false},
    subscribe(f){subs.push(f);f(read())},
    stop(){},
    async autor(){return null},
    async add(r){const l=read();r.id='r'+Date.now()+Math.random().toString(36).slice(2,6);l.push(r);write(l);notify()},
    async update(id,data){
      const l=read();const r=l.find(x=>x.id===id);
      if(r){
        if(data.voters){r.voters=[...new Set([...(r.voters||[]),...data.voters])];delete data.voters}
        if(data.unvoters){r.voters=(r.voters||[]).filter(v=>!data.unvoters.includes(v));delete data.unvoters}
        Object.assign(r,data);
      }
      write(l);notify()
    },
    async remove(id){write(read().filter(r=>r.id!==id));notify()}
  };
})();
