# Configurar "Continuar con Google"

Se hace una sola vez y lleva unos 10 minutos. Necesita una cuenta de Google (puede ser la de Multicont).

## 1. Crear el proyecto y la pantalla de consentimiento
1. Entre a **console.cloud.google.com** y cree un proyecto (por ejemplo "iPatrimonio").
2. Abra **Google Auth Platform** (menú ☰ → APIs y servicios → Google Auth Platform). Si le pide configurarla, complete:
   - Nombre de la app: iPatrimonio · Correo de asistencia: el suyo.
   - Público: **Externo** (para cualquier cuenta de Gmail) o **Interno** (solo cuentas de la organización de Google Workspace).
   - Datos de contacto y aceptar.
3. Mientras la app esté "en prueba", agregue en **Público → Usuarios de prueba** los correos que van a entrar. Para abrirla a todos, publique la app.

## 2. Crear el cliente OAuth
1. En Google Auth Platform → **Clientes** → **Crear cliente**.
2. Tipo de aplicación: **Aplicación web**.
3. **URI de redireccionamiento autorizados** → agregue exactamente:
   - En su PC: `http://localhost:3000/auth/google/callback`
   - En producción: `https://SU-DOMINIO/auth/google/callback`
   (debe coincidir letra por letra con `PUBLIC_URL` + `/auth/google/callback`; si no, Google muestra `redirect_uri_mismatch`).
4. Cree el cliente y copie el **ID de cliente** y el **secreto**. El secreto se muestra una sola vez: guárdelo.

## 3. Ponerlo en la app
En el archivo `.env`:
```
PUBLIC_URL=http://localhost:3000
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxx
```
Reinicie el servidor (`npm start`). En la pantalla de inicio aparece **Continuar con Google**.

## Notas
- Fuera de `localhost`, Google exige **HTTPS**.
- El secreto nunca se envía al navegador y no debe subirse a GitHub ni compartirse por chat.
- Para que solo entren correos de ciertos dominios: `DOMINIOS_PERMITIDOS=multicont.com.py`. Para que solo entren usuarios agregados por un administrador: `PERMITIR_REGISTRO=no`.
