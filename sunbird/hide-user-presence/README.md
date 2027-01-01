# Hide User Presence · Sunbird

Oculta en tu cliente la actividad en curso de las cuentas que elijas. Incluye juegos, música y estados personalizados. También puedes hacer que esas cuentas aparezcan desconectadas. Tu estado y lo que ven otras personas siguen igual.

## Instalar en Android

Necesitas [Sunbird](https://sunbird.tools/) con los plugins habilitados. Desactiva cualquier versión anterior de Hide User Presence para evitar que dos filtros modifiquen las mismas presencias.

1. Copia la [URL del plugin](https://raw.githubusercontent.com/Saicooh/gravecord/sunbird-hide-user-presence/sunbird/hide-user-presence/hide-user-presence.js).
2. En Discord, abre **Ajustes → Sunbird → Plugins**. Pega la URL en el campo de instalación y confirma. También puedes importar el archivo local `hide-user-presence.js`.
3. Activa el plugin. La lista empieza vacía.

## Elegir usuarios

**Desde un mensaje** mantén pulsado un mensaje y elige **Ocultar actividad del autor**. Para revertirlo, usa **Mostrar actividad del autor**.

**Por ID** abre el perfil de la persona y usa **Copiar ID de usuario**. Si falta la opción, activa el modo desarrollador de Discord. El canal de mensajes directos tiene otro ID.

1. Pega uno o varios IDs separados por comas en **IDs para añadir**. También se aceptan menciones de usuario.
2. Pulsa **Ir** o **Enter** en el teclado para que Sunbird guarde el texto y luego toca **Añadir IDs**.
3. Abre **Administrar usuarios** para verificar la lista o quitar una cuenta. El campo de entrada puede conservar el último texto. Solo se importa cuando pulsas el botón.

Si un ID es inválido, se rechaza todo el lote. No se consulta a Discord para verificar quién es el titular de un ID.

## Si todavía ves actividad

Con **Mostrar también como desconectados** activado, pulsa **Aplicar ahora** y vuelve a abrir el perfil. Se solicita una actualización local para cada cuenta filtrada. Puede afectar a todas las sesiones abiertas en la aplicación. Al desactivar este modo o quitar un usuario, espera su siguiente actualización o reinicia Discord.

**Comprobar filtro** distingue las solicitudes locales de las presencias recibidas. Una cuenta puede estar filtrada sin haber emitido una actualización desde que se activó el plugin. El historial de actividad, las invitaciones y los canales de voz quedan fuera del filtro.

## Privacidad y pruebas

El único permiso solicitado es `gateway`. La lista y el último texto introducido se guardan localmente en Sunbird. No se registran las actividades ni se envían datos a servicios externos. La lista es compartida por las cuentas que usan la misma instalación del plugin.

Ejecuta `node test.cjs` desde este directorio para probar con datos simulados, sin dependencias ni conexión a Discord. Para verificar en Android añade dos usuarios, comprueba que un tercero sigue visible, reinicia y quita uno de los dos. Confirma que el otro permanece filtrado.
