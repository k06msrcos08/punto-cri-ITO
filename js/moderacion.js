// Revisión de las descripciones antes de enviarlas.
// Devuelve null si el texto está bien, o un mensaje explicando qué corregir.
const Moderacion=(()=>{
  const LEET={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s','!':'i'};
  // minúsculas, sin acentos (conserva la ñ) y con números/símbolos de "jerga" cambiados por letras
  const norm=t=>t.toLowerCase().replace(/ñ/g,'\u0001').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\u0001/g,'ñ')
    .replace(/[0134578@$!]/g,c=>LEET[c]);
  // reduce letras repetidas: "puuuuta" -> "puta"
  const colapsa=w=>w.replace(/(.)\1+/g,'$1');
  const limpia=w=>colapsa(w.replace(/ñ/g,'n').replace(/k/g,'c'));
  const exactas=new Set(PALABRAS.map(limpia));
  const raices=RAICES.map(limpia);
  const sensibles=new Set(SENSIBLES.map(limpia));
  const MSG_SENSIBLE='Este mapa es público y anónimo: no es el lugar para casos de violencia sexual, abuso o acoso. Si es una situación así, busca a una autoridad del instituto o llama al 911. Si hablas de otra cosa (por ejemplo, una cerradura forzada), usa otras palabras.';
  const prohibida=w=>{
    if(!w)return false;
    const c=limpia(w);
    if(exactas.has(c))return true;
    if(c.endsWith('es')&&exactas.has(c.slice(0,-2)))return true;
    if(c.endsWith('s')&&exactas.has(c.slice(0,-1)))return true;
    return raices.some(r=>c.startsWith(r));
  };

  function revisar(texto){
    const t=(texto||'').trim();
    if(t.length<8)return 'Escribe al menos 8 caracteres para que podamos entender el problema.';

    // 1) Datos personales y enlaces
    const sinFechas=t.replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g,' ');
    if(/(?:\d[\s.\-()]*){7,}/.test(sinFechas))return 'No escribas números de teléfono ni de cuenta. Los reportes son anónimos.';
    if(/[^\s@]+@[^\s@]+\.[^\s@]+/.test(t)||/(^|\s)@\w{3,}/.test(t)||/\barroba\b/i.test(norm(t)))return 'No escribas correos ni usuarios de redes sociales. Los reportes son anónimos.';
    if(/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|mx|net|org|edu|io|me|ly|gg|xyz|app)\b)/i.test(t))return 'No se permiten enlaces en los reportes.';

    // 2) Lenguaje ofensivo
    const n=norm(t);
    const tokens=n.split(/[^a-zñ]+/).filter(Boolean);
    for(const w of tokens)if(sensibles.has(limpia(w)))return MSG_SENSIBLE;
    for(const w of tokens)if(prohibida(w))return 'Tu descripción tiene lenguaje no permitido. Descríbelo sin groserías para que se pueda atender.';
    // letras separadas: "p u t a" o "p.u.t.a"
    let racha='';
    for(const w of [...n.split(/[^a-zñ]+/).filter(Boolean),'']){
      if(w.length===1)racha+=w;
      else{if(racha.length>=3&&prohibida(racha))return 'Tu descripción tiene lenguaje no permitido. Descríbelo sin groserías para que se pueda atender.';racha=''}
    }
    // palabra partida en dos: "pen dejo" no se detecta a propósito (evita bloquear frases normales)

    // 3) Texto sin sentido
    if(/(.)\1{5,}/.test(t))return 'Escribe una descripción real del problema (hay letras repetidas de más).';
    const letras=(n.match(/[a-zñ]/g)||[]).length;
    if(letras<5||letras<t.replace(/\s/g,'').length*0.5)return 'Describe el problema con palabras. Los números y símbolos solos no se entienden.';
    if(tokens.some(w=>w.length>=7&&!/[aeiou]/.test(w)))return 'Escribe una descripción real del problema.';
    if(tokens.some(w=>w.length>25))return 'Escribe una descripción real del problema.';
    return null;
  }
  return{revisar};
})();
if(typeof module!=='undefined')module.exports=Moderacion;
