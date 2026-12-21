# Guía para poner en marcha la app Gastos

Haz los pasos A, B y C en un computador, con Chrome o Edge. El paso D se hace en cada celular. Todo es gratuito y no te pedirá tarjeta.

Los nombres de los botones pueden variar un poco si Google o GitHub cambian sus pantallas.

**Dos datos que no debes publicar ni subir a GitHub:** la URL de la aplicación web y el token secreto. Quien tenga ambos puede ver y cambiar los gastos.

---

## A. Crear la hoja y pegar el script

### A1. Crear la hoja
1. Entra a <https://sheets.google.com> con tu cuenta personal de Google.
2. Haz clic en **Hoja de cálculo en blanco**.
3. Haz clic en el título "Hoja de cálculo sin título", arriba a la izquierda, y escribe `Gastos`.

### A2. Pegar el código
1. En el menú de la hoja, haz clic en **Extensiones** y luego en **Apps Script**. Se abre otra pestaña.
2. Haz clic en "Proyecto sin título", arriba, escribe `Gastos` y haz clic en **Cambiar nombre**.
3. En tu computador, abre la carpeta `apps-script`. Haz clic derecho en `Code.gs`, luego en **Abrir con** y elige **Bloc de notas**.
4. En el Bloc de notas, haz clic en **Editar** y en **Seleccionar todo**. Después haz clic otra vez en **Editar** y en **Copiar**.
5. Vuelve a Apps Script. Selecciona con el mouse las líneas que trae el editor (`function myFunction() …`), arrastrando desde la primera hasta la última.
6. Haz clic derecho sobre la selección y luego en **Pegar**. Si el navegador pide permiso para usar el portapapeles, haz clic en **Permitir**.
7. Haz clic en el ícono del disquete, **Guardar proyecto**.

### A3. Crear las pestañas y el token
1. En la barra superior del editor hay una lista con nombres de funciones. Haz clic en ella y elige **configurar**.
2. Haz clic en **Ejecutar**.
3. Aparece "Se necesita autorización". Haz clic en **Revisar permisos** y elige tu cuenta.
4. Google avisará que no verificó la aplicación. Es normal, porque el script es tuyo. Haz clic en **Configuración avanzada** y luego en **Ir a Gastos (no seguro)**.
5. Marca los permisos si aparecen casillas y haz clic en **Permitir** o **Continuar**.
6. Abajo, en el **Registro de ejecución**, verás "Listo. Tu token secreto es: …". Selecciona el token con el mouse, haz clic derecho y luego en **Copiar**. Guárdalo en un lugar privado.

**Comprueba:** en la hoja deben aparecer las pestañas `Gastos`, `Ingresos`, `Deudas`, `Borrados`, `Categorias` y `CategoriasIngreso`.

Si pierdes el token: en Apps Script haz clic en el engranaje **Configuración del proyecto**, a la izquierda, y baja hasta **Propiedades de la secuencia de comandos**. Está en la fila `TOKEN`.

---

## B. Publicar el script y copiar la URL

1. En Apps Script, haz clic en **Implementar**, arriba a la derecha, y luego en **Nueva implementación**.
2. Junto a "Seleccionar tipo", haz clic en el engranaje y elige **Aplicación web**.
3. Completa:
   - **Descripción:** `Gastos`
   - **Ejecutar como:** **Yo**
   - **Quién tiene acceso:** **Cualquier persona** (en algunas cuentas dice **Cualquier usuario**). No elijas la opción "con una cuenta de Google", porque la app no podría conectarse.
4. Haz clic en **Implementar**. Si aparece **Autorizar acceso**, haz clic ahí y acepta los permisos como en el paso A3.
5. En **Aplicación web**, debajo de la URL, haz clic en **Copiar**. Debe terminar en `/exec`. Guárdala junto al token.
6. Haz clic en **Listo**.

**Comprueba:** abre una pestaña nueva, pega la URL en la barra de direcciones y ábrela. Debe decir "El servicio de Gastos está activo."

---

## C. Subir la app a GitHub Pages

### C1. Crear la cuenta
1. Entra a <https://github.com> y haz clic en **Sign up**.
2. Completa el correo, la contraseña y el nombre de usuario. **El nombre de usuario es público** y formará parte de la dirección de la app: evita usar tu nombre completo.
3. Confirma el código que llega a tu correo. Si te muestra planes, elige **Free**.
4. Oculta tu correo: haz clic en tu foto, arriba a la derecha, luego en **Settings** y en **Emails**. Activa **Keep my email addresses private**.

### C2. Crear el repositorio
1. Haz clic en el botón **+**, arriba a la derecha, y luego en **New repository**.
2. En **Repository name** escribe `gastos`.
3. Elige **Public**. GitHub Pages gratuito lo exige. Tus gastos, la URL y el token no están en estos archivos.
4. Haz clic en **Create repository**.

### C3. Subir los archivos
1. En la página del repositorio, haz clic en el enlace **uploading an existing file**.
2. Abre en tu computador la carpeta `gastos`. Arrastra con el mouse `docs`, `apps-script` y `GUIA.md` hasta el recuadro de GitHub. Arrastra las carpetas completas, no los archivos sueltos. La carpeta `pruebas` no hace falta.
3. Espera a que termine la carga y haz clic en **Commit changes**.

**Comprueba:** en el repositorio debes ver la carpeta `docs` y, dentro de ella, `index.html`.

### C4. Publicar
1. Haz clic en **Settings**, en la barra del repositorio.
2. En el menú de la izquierda, haz clic en **Pages**.
3. En **Source**, deja **Deploy from a branch**.
4. En **Branch**, elige **main**. En la lista de al lado cambia **/ (root)** por **/docs**. Haz clic en **Save**.
5. Espera unos minutos y recarga la página. Arriba aparecerá la dirección, parecida a `https://tu-usuario.github.io/gastos/`.
6. Haz clic en **Visit site**. Debe abrirse la app en la pantalla Ajustes.

---

## D. Instalar la app en los celulares

Primero envíate la dirección de la app, la URL `/exec` y el token por un medio privado. Cuando termines de configurar ambos celulares, borra ese mensaje.

### D1. Android
1. Abre la dirección de la app en **Chrome**.
2. Toca los tres puntos, arriba a la derecha.
3. Toca **Agregar a la pantalla principal** o **Instalar app**, y luego **Instalar**.

### D2. iPhone
1. Abre la dirección de la app en **Safari**.
2. Toca **Compartir**, el cuadrado con una flecha hacia arriba. En algunas versiones está dentro del botón de los tres puntos.
3. Baja y toca **Agregar a pantalla de inicio**. Si aparece **Abrir como app web**, déjalo activado.
4. Toca **Agregar**.

### D3. Configurar (una vez en cada celular)
1. Abre **Gastos desde el ícono**, no desde el navegador. En iPhone, lo que configures en Safari no pasa a la app instalada.
2. En **Ajustes**, pega la URL que termina en `/exec`.
3. Pega el token.
4. Escribe un alias corto, distinto en cada celular, por ejemplo `A` y `B`.
5. Toca **Guardar y conectar**. Debe aparecer "Conectado con la hoja."

La otra persona no necesita acceso a tu hoja de Google.

### D4. Prueba final
1. Registra un gasto de prueba y confirma que aparece en la pestaña `Gastos` de la hoja.
2. Activa el modo avión, cierra la app y ábrela desde el ícono. Registra otro gasto: arriba dirá "1 pendiente".
3. Desactiva el modo avión con la app abierta. Debe cambiar a "Sincronizado" y el gasto debe aparecer en la hoja.
4. Abre la app en el otro celular y confirma que ve los dos gastos.
5. Borra los gastos de prueba desde la app. En el historial quedará escrito quién los borró.

---

## Uso diario

- **Sincronización:** ocurre al abrir la app, al guardar y al volver la conexión con la app abierta. Con la app cerrada no se envía nada. También puedes tocar el botón de estado, arriba a la derecha.
- **No borres los datos del navegador ni desinstales la app si hay gastos pendientes:** todavía no están en la hoja.
- **Borrar:** cualquiera de los dos puede borrar. El movimiento sale de los totales, pero en **Historial** queda "A borró un gasto" con sus datos, y en la hoja queda en la pestaña `Borrados`. Desde la app no se puede quitar ese registro.
- **Editar no deja registro:** solo se guardan los borrados.
- **Si borras una fila directamente en la hoja,** no queda registro.
- **Números largos:** la app rechaza textos con 8 o más dígitos seguidos, aunque tengan espacios o guiones. Protege tarjetas, cuentas, celulares y documentos. También rechaza una fecha escrita como `21-12-2026`.
- **Lo que no detecta:** nombres o los últimos 4 dígitos de una tarjeta. No los escribas.
- **Columna `Tipo`:** la app ya no la usa. Queda vacía en los gastos nuevos. No la borres, porque movería las demás columnas.
- **En la hoja:** no cambies los nombres de las pestañas, el orden de las columnas ni los valores de `ID`.

## Ingresos y deudas

- **Ingreso:** en **Registrar**, toca **Ingreso**, escribe el monto y elige Salario o Pago variable.
- **Nueva deuda:** toca **Deudas** y luego **Agregar deuda**. Escribe el saldo que debes en la fecha de inicio, el interés % E.A. y los meses que faltan. Usa un nombre como "Tarjeta 1", sin números.
- **Compra con tarjeta de crédito:** al elegir ese medio de pago, la app pregunta con cuál tarjeta y sube su saldo. Si no quieres sumarla, elige **No sumar a ninguna deuda**.
- **Abono:** en **Registrar**, toca **Abono a deuda**. La app estima cuánto es interés; corrígelo con tu extracto. Solo el resto baja el saldo. Si no te cobraron interés, escribe 0. El medio de pago puede ser Tarjeta crédito o Nequi. Cuenta como gasto en la categoría **Deudas**. Pagar un abono con Tarjeta crédito no sube el saldo de esa tarjeta.
- **Total de gastos:** incluye los abonos. Si compras con tarjeta y luego abonas, se suman la compra y el abono.
- **Saldo actual** = saldo inicial + compras − (abonos − intereses).
- **Disponible del mes** = ingresos − abonos − gastos que no pagaste con tarjeta de crédito.
- **Gráficos:** en **Resumen**, la dona muestra cómo se reparten los gastos del mes. Las líneas comparan 6 meses: los gastos, con los abonos incluidos, y lo que debes. En **Qué quieres ver** marcas una o varias casillas: todos los gastos, todas las deudas, cada categoría o cada deuda. Los gastos van en línea continua y las deudas en línea punteada.
- La cuota y los intereses son estimaciones. No incluyen seguros, cuota de manejo ni mora. Si el banco te cobra algo de eso, súmalo al interés del abono.

## Conectar con Power BI
1. En Power BI Desktop, haz clic en **Obtener datos** y luego en **Más…**.
2. Busca **Hojas de cálculo de Google** (Google Sheets), selecciónalo y haz clic en **Conectar**.
3. Pega la dirección de tu hoja, no la URL `/exec`. Haz clic en **Aceptar** e inicia sesión con Google.
4. Marca las tablas `Gastos`, `Ingresos` y `Deudas`, y haz clic en **Transformar datos**.
5. Confirma los tipos: `FechaRegistro` como fecha y hora; `FechaGasto`, `FechaIngreso` y `FechaInicio` como fecha; `Monto`, `Interes`, `SaldoInicial` y `PlazoMeses` como número entero; `TasaEA` como número decimal. Las demás son texto.
6. Relaciona `Gastos[DeudaID]` con `Deudas[ID]`.
7. `Gastos` incluye los abonos, con `Movimiento = Abono` y `Categoria = Deudas`. Si quieres un total que no cuente dos veces las compras con tarjeta, filtra `Movimiento = Gasto`.
8. La tabla `Borrados` es opcional: sirve para revisar qué se borró, quién lo hizo y cuándo. No la sumes con `Gastos`.

## Problemas frecuentes

| Qué ves | Qué hacer |
|---|---|
| "El token no es correcto" | Copia de nuevo el token, sin espacios, y pégalo en Ajustes. |
| "Falta ejecutar la función configurar" | Repite el paso A3. |
| "No se pudo conectar con la hoja" | Abre la URL `/exec` en el navegador. Si pide iniciar sesión, el acceso no quedó en "Cualquier persona": revisa el paso B. |
| GitHub muestra "404" | Espera unos minutos. Si sigue, revisa que en Pages esté elegida la carpeta `/docs`. |

## Si se pierde un celular o se filtra el token
1. En Apps Script, elige la función **cambiarToken** en la lista superior y haz clic en **Ejecutar**.
2. Copia el token nuevo del registro y pégalo en Ajustes en los celulares que sigan en uso. El token anterior deja de funcionar de inmediato.

## Si más adelante cambias el código
- **Code.gs:** guarda, haz clic en **Implementar** y en **Gestionar implementaciones**. Haz clic en el lápiz, en **Versión** elige **Nueva versión** y haz clic en **Implementar**. Así la URL no cambia.
- **La app:** sube el número de `VERSION` en `docs/sw.js`, por ejemplo de `gastos-v6` a `gastos-v7`, y sube los archivos otra vez. Los celulares toman la versión nueva después de abrir la app una o dos veces con internet.
