# Auditoría técnica de iPatrimonio y correcciones

Fecha: 7 de diciembre de 2026 · Versión auditada: prototipo publicado (index.html, 2.347 líneas) · Versión corregida: 2.0.0

## 1. Arquitectura encontrada

| Capa | Estado encontrado |
|---|---|
| Frontend | Un solo `index.html` con todo el JavaScript (aplicación de una página). Diseño completo, 5 módulos, informes, roles. |
| Backend | **No existía.** Ninguna llamada a un servidor (`fetch`: 0, `XMLHttpRequest`: 0). |
| Base de datos | **No existía.** Ninguna referencia a MySQL ni a una API. |
| Almacenamiento | `localStorage` del navegador: claves `ipatrimonio.users`, `ipatrimonio.session`, `ipatrimonio.data`, `ipatrimonio.prefs`. |
| Autenticación | Cuentas creadas y verificadas **dentro del navegador** (SHA-256 iterado en JavaScript). Sin Google. |

## 2. Por qué fallaba la autenticación

1. **No había inicio de sesión con Google.** Escribir un correo de Gmail solo creaba una cuenta local en ese navegador; ningún servicio verificaba la identidad.
2. **La identidad vivía en el navegador.** Lista de usuarios, contraseñas (hash) y sesión estaban en `localStorage`: cualquier persona con acceso al equipo podía leerlas o modificarlas desde la consola, y en otro navegador o equipo la cuenta no existía.
3. **La "sesión" era solo un id guardado en el navegador**, sin vencimiento ni validación en un servidor. El cierre de sesión solo borraba esa clave local.

## 3. Por qué se perdían los datos

Todo se guardaba en `localStorage`, que pertenece a **un navegador y una dirección**. Los datos "desaparecían" en estos casos:

- Dentro del visor de Claude: el almacenamiento del visor es temporal y puede volver vacío.
- Modo incógnito, otro navegador, otro equipo o el celular.
- Cambio de dirección (archivo local → Netlify → otro dominio): cada dirección tiene su propio almacenamiento.
- Limpieza de datos de navegación.

No había ninguna copia en un servidor desde donde recuperarlos.

## 4. Conexión frontend – backend – MySQL

No existía ninguna de las dos conexiones. Se construyeron completas (sección 5) y se probaron (sección 6).

## 5. Correcciones implementadas

### Servidor (nuevo) — `server.js`, `src/app.js`, `src/db.js`
- Node.js 22, sin frameworks; única dependencia `mysql2`. Sirve la misma app y una API JSON.
- **MySQL** con 7 tablas (`database/schema.mysql.sql`): `organizaciones`, `usuarios`, `sesiones`, `oauth_estados`, `patrimonios`, `historial`, `preferencias`. Se crean solas al arrancar. Claves foráneas con borrado en cascada, utf8mb4.

### Autenticación real
- **Google OAuth 2.0 / OpenID Connect** del lado del servidor: flujo de código con `state`, **PKCE (S256)** y `nonce`; se validan emisor, audiencia, vencimiento, nonce y correo verificado. El secreto de cliente nunca llega al navegador.
- Primer ingreso con Google: se crea la cuenta con el nombre y correo de Google. Ingresos siguientes: se reconoce por el identificador de Google (`sub`), sin duplicar. Si ya existía una cuenta con ese correo, se vincula.
- **Correo y contraseña** verificados en el servidor con **scrypt** (sal aleatoria por usuario).
- **Sesión**: token aleatorio de 256 bits en cookie `HttpOnly`, `SameSite=Lax` y `Secure` con HTTPS. En la base solo se guarda su hash.
  - "Mantener la sesión iniciada": 30 días, se renueva al usar la app; sobrevive a cerrar el navegador y a reiniciar el servidor.
  - Sin esa opción: la cookie se borra al cerrar el navegador (máximo 12 h).
- **Cierre de sesión**: borra la sesión en la base y la cookie; la cookie anterior deja de servir aunque alguien la haya copiado. Antes de salir se envían los cambios pendientes.
- Límite de 5 intentos fallidos por correo cada 15 minutos. Protección CSRF (encabezado propio + mismo origen). Encabezados de seguridad (CSP, HSTS con HTTPS, X-Frame-Options).
- El correo de la cuenta se muestra en la barra lateral y en el avatar.

### Persistencia
- Cada alta, edición y baja se envía al servidor en menos de medio segundo y se guarda en MySQL. Solo se envía lo que cambió.
- **Control de versiones**: si dos personas editan el mismo patrimonio, la segunda recibe un aviso y la versión más reciente (no se pisan datos en silencio).
- **Cada cuenta nueva tiene su propio espacio** (organización). Nadie ve datos de otro espacio. Los usuarios que agrega un administrador comparten su espacio con el rol asignado.
- Los roles se aplican en el servidor: Lector y Auditor no pueden modificar; solo el Administrador gestiona usuarios y "Borrar todo".
- Historial de cambios y preferencias (país, moneda, modo) también en MySQL.
- Si se corta la conexión, los cambios quedan pendientes, se reintentan solos y el navegador avisa antes de cerrar con cambios sin guardar.
- El service worker ya no guarda en caché `/api` ni `/auth` (antes habría podido guardar datos personales en el teléfono).

### Lo que no cambió
Diseño, pantallas, módulos, informes, exportación, respaldo y restauración siguen iguales; no se agregaron clases CSS nuevas. Se ajustaron solo los textos que decían "se guarda en este navegador". No se usan datos ficticios.

## 6. Pruebas realizadas

**Automáticas de la API (`npm test`) — 17/17 correctas:** registro, hash scrypt, duplicados, crear/editar/eliminar en la base, conflicto de versión, cierre de sesión que invalida la cookie, límite de intentos, CSRF, Google (alta, reingreso sin duplicar, vinculación, rechazo de nonce/audiencia/vencimiento/correo no verificado/estado falso), aislamiento entre cuentas, roles, último administrador, **persistencia tras reiniciar el servidor**.

**En navegador real (Chrome, `test/e2e_navegador.py`) — 20/20 correctas:** registro → crear patrimonio y activo desde la interfaz → editar → eliminar (verificado en la base cada vez) → cerrar y reabrir el navegador (sigue la sesión y los datos) → reiniciar el servidor (siguen los datos) → cerrar sesión (no queda nada en pantalla, la sesión se borra) → volver a entrar (recupera los registros) → ingreso con Google en otro navegador (espacio propio, sesión mantenida, cierre de sesión). Sin errores de consola.

### Límites de esta verificación (importante)
- Las pruebas se ejecutaron con **SQLite usando el mismo esquema y las mismas consultas** que MySQL, porque en el entorno de desarrollo no había servidor MySQL ni acceso para instalar `mysql2`. La conexión con **MySQL real** se verifica en su equipo con `npm run verificar-mysql` (escribe, reconecta, lee, edita y borra un registro de prueba).
- Google se probó con un **Google simulado** que reproduce el protocolo. El ingreso con la cuenta real de Google requiere crear el cliente OAuth (ver `docs/GOOGLE-OAUTH.md`) y probarlo en su dirección.

## 7. Recomendaciones pendientes
- Respaldo automático diario de MySQL (`mysqldump`) fuera del servidor.
- Doble factor para administradores; revisión de seguridad externa antes de cargar datos reales de clientes.
- Publicar con HTTPS (obligatorio para Google fuera de `localhost` y para instalar la app en el celular).
