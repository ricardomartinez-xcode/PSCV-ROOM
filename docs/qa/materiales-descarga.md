# Prueba de aceptación: Materiales
Usar un entorno de prueba con rol de alumno, sin usar ni publicar archivos privados.
Probar en Chrome de escritorio, Chrome de Android, Safari de iPhone, Safari de iPad
y la app añadida a la pantalla de inicio de iOS. Revisar 390, 768 y 1366 px
(en vertical y horizontal para móvil/tableta).

1. Abrir Materiales, buscar y cambiar de tarjetas a lista. La página no debe
   desbordarse horizontalmente y los controles Abrir y Descargar deben seguir visibles.
2. Probar un PDF pequeño, uno superior a 30 MiB y uno de al menos 266 MiB,
   todos válidos, con varias páginas y tamaño y SHA-256 conocidos.
   Abrir y saltar a la última página; luego descargar y comparar tamaño y SHA-256
   con el original. Un evento de descarga no confirma que llegó el archivo completo.
3. En Safari de iPhone y iPad, una descarga grande conocida debe usar la descarga
   nativa. En la app instalada, comprobar la alternativa de descarga en el navegador.
   Para archivos pequeños probar Guardar en Archivos, cancelar y volver a intentar.
4. Probar un DOCX o XLSX: se debe poder descargar y abrir en una app compatible,
   sin esperar una vista previa en el portal. Los archivos protegidos deben rechazar
   la lectura con y sin Range si no existe una sesión válida.
