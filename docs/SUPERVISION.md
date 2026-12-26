# Supervisión de cuentas (solo lectura)

Fecha: 26 de diciembre de 2026

## Qué es

En iPatrimonio cada cuenta es un espacio cerrado: su administrador solo ve los datos de esa cuenta. Un **supervisor** es un usuario que puede **mirar todas las cuentas**, sin poder cambiar nada. Sirve para revisar los ejemplos cargados o el trabajo de otros usuarios.

## Cómo se habilita

1. La persona crea su cuenta normal en la app con su correo (por ejemplo, ximeteybol@gmail.com).
2. En Render: **Environment** → agregar la variable `SUPERVISORES` con ese correo. Varios correos van separados por coma.
3. Guardar. Render reinicia la app sola.
4. La persona cierra sesión y vuelve a entrar. En el menú, dentro de «Apoyo», aparece **Supervisión de cuentas**.

El orden importa: primero la cuenta y después la variable. Así nadie más puede registrarse antes con ese correo.

Para quitar el permiso, se borra el correo de la variable.

## Cómo se usa

- **Supervisión de cuentas** muestra una tabla con todas las cuentas: nombre, administrador, patrimonios y fecha del último cambio.
- **Ver** abre esa cuenta. Arriba aparece la franja «Supervisión · solo lectura».
- Se recorren todos los módulos como siempre.
- **Ver otra cuenta** cambia de cuenta. **Volver a mi cuenta** regresa a los datos propios.

## Qué garantiza

- **No se puede cambiar nada.** El supervisor solo lee: el servidor no tiene ninguna ruta para que escriba en una cuenta ajena. La app, además, bloquea todo guardado mientras se mira otra cuenta.
- **Queda constancia.** Cada vez que el supervisor abre una cuenta, el historial de esa cuenta registra «Consultó la cuenta en modo supervisión (solo lectura)».
- **Datos propios a salvo.** Antes de mirar otra cuenta, la app termina de guardar lo que el supervisor tenía pendiente en la suya.

## Aviso de privacidad

El supervisor ve **todas** las cuentas, incluidas las de personas reales si las hay. Si la app tiene usuarios reales, conviene avisarles. Las cuentas ajenas usan los tipos de cambio de la cuenta del supervisor.

## Archivos

- `src/app.js`: variable `supervisores` y las rutas `GET /api/supervision/cuentas` y `GET /api/supervision/cuentas/:id`.
- `server.js`: lee `SUPERVISORES`.
- `public/index.html`: menú, lista de cuentas y modo de solo lectura (`openSup`, `enterSup`).
- Pruebas: `test/supervision.test.js` (servidor, dentro de `npm test`) y `test/e2e_supervision.py respaldo.txt` (navegador).
