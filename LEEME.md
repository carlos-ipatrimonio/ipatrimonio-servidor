# iPatrimonio 2.0 · servidor con MySQL e inicio de sesión con Google

La misma app (mismo diseño y funciones), ahora con servidor: los datos se guardan en MySQL,
cada cuenta tiene su propio espacio y se puede entrar con Google o con correo y contraseña.
Qué se corrigió y por qué: `docs/AUDITORIA.md`.

## Requisitos
- **Node.js 22 o superior** (nodejs.org, versión LTS).
- **MySQL 8** (o MariaDB 10.6+). En Windows: MySQL Installer o XAMPP.

## Instalación en Windows (resumen)
1. Descomprima esta carpeta, por ejemplo en `C:\iPatrimonio`.
2. Cree la base y el usuario de MySQL (una sola vez). Abra `database\crear-base.sql`, cambie `CAMBIE_ESTA_CLAVE` por una contraseña y ejecútelo:
   `mysql -u root -p < database\crear-base.sql`
   (o péguelo en MySQL Workbench / phpMyAdmin).
3. Doble clic en **`instalar.bat`**. Instala dependencias, crea `.env` (complete `DB_PASSWORD` con la clave del paso 2) y verifica MySQL.
4. Inicie la app: en una terminal dentro de la carpeta, `npm start`. Abra **http://localhost:3000**.

Instalación manual (cualquier sistema): `npm install` → copiar `.env.example` a `.env` y completarlo → `npm run verificar-mysql` → `npm start`.

## Google
Siga `docs/GOOGLE-OAUTH.md` y complete `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env`.
Sin eso, la app funciona igual con correo y contraseña (el botón de Google no aparece).

## Agentes (Director, Brick y Legacy)
Para conectarlos hace falta una clave de inteligencia artificial: siga `docs/AGENTES.md`.
Sin la clave, la app funciona igual y avisa que los agentes todavía no están conectados.

## Comprobar que todo funciona
- `npm run verificar-mysql` → conecta a MySQL, escribe, reconecta, lee, edita y borra un registro de prueba.
- `npm test` → 17 pruebas de la API (inicio y cierre de sesión, Google, guardado, aislamiento, roles, reinicio).
- Prueba manual: cree un patrimonio, cierre el navegador, ábralo de nuevo; cierre sesión y vuelva a entrar; detenga el servidor (Ctrl+C), `npm start` otra vez y recargue. Los datos tienen que seguir ahí.

## Publicar en internet
Necesita un servidor que ejecute Node (VPS o servidor de la empresa) con MySQL y **HTTPS**
(requerido por Google y para instalar la app en el celular). Con un dominio, Caddy da HTTPS automático:
```
ipatrimonio.suempresa.com {
    reverse_proxy localhost:3000
}
```
y en `.env`: `PUBLIC_URL=https://ipatrimonio.suempresa.com`.
Netlify y similares sirven solo archivos estáticos: **no** sirven para esta versión.

## Módulos y enlaces de descarga

Las cuentas nuevas empiezan sin módulos y los suman de a uno, en orden. Cada módulo tiene su enlace:
`/instalar/1` a `/instalar/5`. El servidor rechaza un módulo si falta el anterior.
Las cuentas que ya existían conservan los cinco módulos. La tabla `org_modulos` se crea sola al arrancar.

## Estructura
```
server.js              arranque (lee .env)
src/app.js             API, sesiones, Google OAuth, archivos estáticos
src/db.js              conexión MySQL (y SQLite solo para pruebas)
public/                la app (index.html, íconos, manifest, service worker)
database/              esquema MySQL y script para crear la base
scripts/verificar-mysql.js
test/                  pruebas de API y de navegador
docs/                  auditoría y guía de Google
```

## Respaldo de la base
`mysqldump -u ipatrimonio -p ipatrimonio > respaldo-AAAA-MM-DD.sql` (programe uno diario y guárdelo fuera del servidor).
