# Preinscripciones a talleres

## Actualización del 19 de diciembre de 2026

La administración separa las solicitudes pendientes de las ya atendidas. El historial conserva aprobadas, rechazadas, puestas en espera y canceladas; permite buscar por nombre, correo o taller. Desde el historial se puede reabrir una solicitud como pendiente.

Al aceptar, rechazar o cambiar la situación de una solicitud, la base de datos actualiza el estado y crea el aviso privado de la cuenta en la misma transacción. Si no se puede guardar el aviso, el cambio de estado tampoco se confirma. El solicitante verá la decisión y su fecha en «Mis preinscripciones»; no depende de un correo electrónico.

La migración `preinscription_inbox_notifications` añade el estado de rechazo y el registro privado de avisos. El historial de la administración solo muestra las solicitudes atendidas, por lo que las solicitudes nuevas dejan de ocupar la bandeja de pendientes al resolverse.

## Actualización del 10 de diciembre de 2026

La web se organiza en páginas independientes. `evento.html` presenta Pinceladas del Caos y enlaza a `cuenta.html#preinscripcion`. Los enlaces antiguos a secciones se conservan mediante `navigation.js`.

El formulario recoge nombre de contacto, correo de cuenta, teléfono, nombre y edad de cada participante, disponibilidad, acompañamiento y representación de menores y necesidades opcionales. Los totales se calculan a partir de los participantes; quienes solo acompañan no cuentan. La actividad es gratuita, para todas las edades y de hasta 30 plazas por taller, sin fecha confirmada. La asistencia de menores sin acompañante depende de contar con los monitores y el equipo organizador necesarios.

Los datos ampliados se guardan en la columna privada `seven_pre.requests.details`. El titular puede completar solicitudes anteriores y modificar sus datos; una solicitud confirmada no permite aumentar o reducir el total sin contactar con la organización. Las actualizaciones tienen control de concurrencia. La autorización explícita de necesidades se solicita por separado cuando se escribe texto. No se piden diagnósticos ni informes.

Administración → Preinscripciones muestra contacto, participantes, disponibilidad, acompañamiento, fecha y necesidades. Solo el permiso Talleres da acceso a esa consulta. No se han ampliado permisos directos sobre tablas. La cuenta no carga Google Analytics aunque exista consentimiento previo.

Validación: 41 pruebas DOM pasan y la compilación de producción termina correctamente en GitHub Actions. La comprobación estática revisa nueve páginas y enlaces. La migración `workshop_preinscription_details` se ha aplicado; una transacción revertida comprobó guardado, lectura del titular, bloqueo de actualización obsoleta, edad inválida, representación de menores, consentimiento de necesidades, rechazo del listado administrativo y del acceso directo a tablas para una cuenta normal. Tras revertir permanecen las tres solicitudes y tres participantes originales, sin datos ficticios.

Los avisos por correo y las copias en Enviados de OVH/Zimbra siguen pendientes de configurar una conexión privada al buzón. No se han habilitado servicios de pago. Las secciones que siguen documentan la versión anterior; prevalece esta actualización para los campos del formulario, edición y navegación.

La cuenta web no implica ser socio. Solo las cuentas con correo confirmado pueden enviar la solicitud. La persona adulta responsable indica el total de participantes que pintarán y cuántos son menores. No se piden nombres, edades exactas ni datos médicos de menores. Una cuenta gestiona una solicitud por taller; para ampliarla, cancela y vuelve a enviar el total, perdiendo cualquier confirmación anterior.

La preinscripción es una petición pendiente y no reserva aforo. Se aceptan solicitudes de interés por encima del aforo; solo las confirmadas consumen plazas. La solicitud completa se confirma o queda en espera; no hay confirmaciones parciales de grupos.

Mi cuenta → Mis preinscripciones permite consultar, actualizar el estado y cancelar. Las respuestas tras cerrar sesión se descartan. El registro y la recuperación mantienen la confirmación por correo existente. No se envían correos automáticos de recepción ni de cambios: la confirmación de recepción y el estado se muestran en la cuenta. El administrador puede contactar manualmente por correo; estos envíos requieren su decisión.

Mi cuenta → Administración → Preinscripciones permite consultar nombre y correo de la persona responsable, número de participantes, menores y estado. Solo quienes tienen permiso Talleres pueden gestionarlas. Las modificaciones incluyen un control para impedir sobrescribir datos recién cambiados en otra pestaña y quedan en el historial. En Talleres se abre o cierra la preinscripción de cada ficha. La disponibilidad pública se consulta al servidor; cerrar conserva las solicitudes.

Para confirmar plazas, configura primero una fecha y un aforo. El servidor bloquea el taller durante cada asignación, cuenta las personas de las solicitudes confirmadas y las inscripciones anteriores y rechaza superar el aforo. También impide bajar el aforo por debajo de las plazas confirmadas. Pendientes y lista de espera no reservan plaza. El taller del cartel tiene 30 plazas; fecha y hora siguen pendientes.

La imagen original se incluye sin editar. El QR del cartel lleva a WhatsApp; apuntarse requiere el formulario de la web. Comparte https://sietepinceles.es/#evento.

## Operación y recuperación

No hay costes de nuevos servicios ni nuevas dependencias. Se usan el alojamiento y Supabase existentes; siguen aplicándose sus límites.

Los datos están en el esquema privado seven_pre, con RLS y sin acceso directo a tablas desde el navegador. Las funciones públicas son envoltorios sin privilegios; la lógica privada comprueba identidad, propiedad y permisos actuales. La disponibilidad anónima solo expone identificador, apertura y fecha de talleres publicados. Las migraciones están registradas en Supabase; los SQL de implementación y verificación se conservan en la carpeta local superior, fuera del repositorio público.

Al cerrar una actividad, revisa las solicitudes y elimina los datos que ya no sean necesarios. No hay una tarea automática de borrado. Atiende solicitudes de supresión por el correo de privacidad. El historial conserva referencias y cambios de estado, sin textos de solicitudes ni datos de menores.

Antes de futuras migraciones con datos reales, exporta workshops y seven_pre.requests/events por una vía administrativa privada y guarda la copia con acceso restringido. No la subas al repositorio. Verifica restauraciones en un entorno separado. En esta entrega no se ha hecho una restauración de copias. Para retirar temporalmente la función, cierra la preinscripción desde Talleres; para revertir la interfaz, republica el commit anterior conservando las solicitudes en la base de datos.

## Validación y límites

Pruebas de interfaz automatizadas con datos simulados y comprobación SQL en una transacción revertida: cuenta no asociada, duplicados, lectura privada, rechazo administrativo, cantidades inválidas, fecha requerida, aforo, cancelación, actualización obsoleta y cierre. La transacción elimina todos sus datos de prueba al revertirse. El bloqueo por taller está implementado; no se ha realizado una carrera de dos confirmaciones simultáneas por HTTP.

La revisión automática rechazó crear cuentas y un taller persistentes de prueba en la base activa por riesgo de residuos. No se crearon. Queda pendiente un recorrido completo de envío autenticado desde el navegador con una cuenta autorizada, así como repetir la entrega de correo de alta. La vista pública y el acceso obligatorio se revisan en navegador, incluyendo vista móvil. No equivale a una prueba en todos los dispositivos físicos.

El asesor de seguridad mantiene el aviso previo de protección de contraseñas filtradas desactivada: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection. Las tablas privadas sin políticas de acceso directo se mantienen deliberadamente cerradas.

