# Punto Cri-ITO

Mapa colaborativo de incidencias ambientales del Instituto Tecnológico de Oaxaca (proyecto integrador de Desarrollo Sustentable).

## Cómo abrirlo
1. Abre la carpeta en Visual Studio Code.
2. Instala la extensión Live Server y pulsa "Go Live" sobre index.html (o abre index.html en el navegador).

## Estructura
- index.html: estructura de la página
- css/styles.css: estilos
- js/data.js: categorías, estados, zonas del croquis, perímetro y PIN de administrador
- js/firebase-config.js: datos de tu proyecto Firebase
- js/storage.js: guardado de reportes (Firebase o localStorage)
- js/app.js: mapa, formulario, lista y estadísticas
- img/favicon.svg, favicon-32.png, icon-180.png: icono de la pestaña y de la pantalla de inicio
- docs/reglas_firestore.rules: reglas de seguridad para pegar en Firebase
- img/croquis.jpg: croquis del ITO en alta definición (3456 px de ancho)
- docs/Documentacion_Punto_Cri-ITO.docx: documentación del proyecto

## Administrador
Con Firebase configurado, el botón "Admin" pide correo y contraseña (Firebase Authentication). Las cuentas se crean en la consola de Firebase (Authentication > Users) y solo los correos incluidos en las reglas de Firestore (docs/reglas_firestore.rules) pueden cambiar el estado de los reportes y eliminarlos.
Sin Firebase (modo local) se usa el PIN de js/data.js (constante ADMIN_PIN), solo para pruebas.

## Datos y privacidad
La plataforma no pide nombre, correo ni teléfono. Cada dispositivo genera un identificador aleatorio solo para evitar votos repetidos.

## Importante
Con localStorage los reportes se guardan solo en el navegador de cada persona. Con Firebase configurado, todos ven los mismos reportes en tiempo real.
Las reglas de Firestore y el PIN son suficientes para una demostración; para uso institucional se recomienda autenticación con cuentas institucionales.
