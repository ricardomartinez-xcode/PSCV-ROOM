# PSCV Room en teléfonos: verificación de la interfaz

El teléfono usa una barra para Calendario, Tareas, Materiales y Más. Más mantiene
Horario, Asistencia, Lista de grupo, Configuración y Cuenta según el rol. La vista
de escritorio conserva la barra lateral; la tableta conserva su vista intermedia.
No se cambian permisos, autenticación ni rutas de archivos.

1. En 320, 390 y 412 px abre Calendario. Verifica que Agenda sea la vista inicial;
   abre una actividad y vuelve. Cambia a Mes y toca una fecha. En una cuenta con
   permisos crea una actividad en un ambiente de prueba; en Alumno no debe
   aparecer esa acción. Prueba también en horizontal.
2. En Más, visita Horario: los cursos se listan por día y muestran el intervalo
   y el salón, sin una tabla que se deba arrastrar. Repite en tableta y escritorio:
   la tabla sigue disponible en esas vistas.
3. En Materiales, prueba un título largo, abre Filtros y orden, selecciona
   PDF y vuelve a cerrar el panel. Las acciones Vista previa y Descargar deben
   conservar sus etiquetas y medir al menos 44 px de alto. Comprueba que
   ninguna tarjeta ni el campo de búsqueda se corten al borde.
4. En Más → Configuración, verifica que puedas cambiar de módulo y editar
   formularios con una cuenta autorizada. Revisa el teclado y VoiceOver/TalkBack:
   al cerrar el menú vuelve el foco al control que lo abrió.

Las pruebas locales usan navegador con tamaños de pantalla emulados y respuestas
sintéticas. No prueban el visor nativo de Safari ni los archivos de producción.
La integridad y transferencia de materiales grandes se verifican por separado, en
el cambio dedicado a descarga y vistas previas.
