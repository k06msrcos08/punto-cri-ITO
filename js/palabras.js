// Lista de palabras no permitidas en los reportes.
// Edítala con libertad: escribe en minúsculas y SIN acentos.
//  - PALABRAS: se bloquean solo como palabra completa (y su plural con s/es).
//  - RAICES: se bloquea cualquier palabra que EMPIECE con ese texto.
// Si una palabra normal se bloquea por error, quítala de aquí.
const PALABRAS = [
  'puta','puto','putita','putito','putamadre','hijoputa','hijueputa','putear',
  'verga','vergon','culo','culero','culera','coño','cojones','puñeta','puneta',
  'maricon','marica','joto','zorra','mamada','mamadas',
  'joder','jodido','jodida','jodete','cagada','cagado','mierda',
  'imbecil','idiota','estupido','estupida','retrasado','retrasada',
  'hdp','ptm','ctm','csm','vrg',
  'fuck','fucking','shit','bitch','asshole','dick','cunt','pussy','nigga','nigger',
  // caca y similares
  'caca','kaka','cacas','popo','pedorro','pedorra',
  // insultos y términos sexuales
  'prosti','prostis','prostituta','prostituto','prostitucion','piruja','pirujo','pirujas','ramera','golfa','guarra','furcia',
  'pene','vagina','tetas','nalgas','chichis','sexo','porno','pornografia',
  'pito','pitito','chupa','chupar','chupando','chupame','mamando','masturbar','masturbacion','cogiendo','cogieron','culiar','culiando','semen','orgasmo','eyacular'
];
const RAICES = [
  'pendej','chinga','chingon','cabron','mierd','fuck','shit','bitch','asshole','pelotud','chupap','masturb'
];

// Palabras de violencia sexual. Se bloquean con un mensaje distinto: este mapa es público
// y no es el lugar para esos casos. (Misma regla: minúsculas y sin acentos.)
const SENSIBLES = [
  'violar','violaron','violo','violacion','violaciones','violador','violadores','violada','violado','violan',
  'abusaron','abusar','abuso','acoso','acosar','acosaron','acosador','manosear','manosearon','toquetear'
];
