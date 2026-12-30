# Prismal Mesh Web

Sitio web de Prismal Mesh, tienda en línea de tecnología, belleza y estilo de vida. Hecho con Next.js 14, React 18 y Tailwind CSS, exportado como sitio estático.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # genera la carpeta out/
```

## Despliegue en Cloudflare (Workers)

El sitio se compila a archivos estáticos (`out/`) y `wrangler.jsonc` le dice a Cloudflare que los sirva.

1. En Cloudflare, abre el Worker `prismal-mesh-web` → Settings → Builds y conéctalo a este repositorio de GitHub (rama `main`).
2. Comando de compilación: `npm run build`. Comando de despliegue: `npx wrangler deploy`.
3. En Settings → Variables and Secrets (variables de compilación) agrega `NEXT_PUBLIC_CHECKOUT_URL` cuando tengas la función de pago (ver más abajo).
4. En Settings → Domains & Routes, agrega `prismalmesh.com` como dominio personalizado.

Cada push a `main` compila y publica de nuevo.

## Dónde editar

- **Productos, precios, stock y fotos:** desde el panel `/admin` (ver más abajo). Ya no se editan en el código.
- Textos, categorías y correo de contacto: `src/app/page.tsx` (`CONTACT_EMAIL`, `categories`, `reasons`).
- Colores: `tailwind.config.ts`.
- Malla del hero: `src/components/PrismMesh.tsx`.
- Zona de entrega (estado y municipios donde se vende): `src/lib/zona.ts` (`MUNICIPIOS_ZONA`) y la misma lista `ZONA` en `supabase/functions/create-checkout/index.ts`. Si cambias una, cambia la otra.

## Logotipo y marca

Correo oficial de la tienda: **prismalmesh@gmail.com** (se cambia en `src/lib/site.ts`, `CONTACT_EMAIL`; lo usan el pie de página, Contacto y Nosotros).

| Archivo | Para qué sirve |
|---|---|
| `public/brand/logo-mark-original.png` | Original del logo puro (sin modificar). Guárdalo como respaldo. |
| `public/brand/logo-full-original.png` | Original del logo con el nombre, texto negro (sin modificar). |
| `public/logo-mark.png` | Logo puro, dorado, fondo transparente. Se usa en encabezado, portada y fotos sin imagen. |
| `public/logo-full.png` | Logo con nombre para fondos **oscuros** (el texto negro pasó a marfil). Pie de página. |
| `public/logo-full-for-light.png` | Logo con nombre para fondos **claros**. Bloque de contacto del inicio. |
| `src/app/icon.png`, `src/app/apple-icon.png` | Ícono de la pestaña del navegador y del celular (Next.js los detecta solo). |
| `public/og.png` | Imagen que aparece al compartir el enlace en WhatsApp, Facebook, etc. (1200 × 630). |

El componente `src/components/Logo.tsx` muestra la marca (`Logo`) y el logo completo (`LogoFull`). Para cambiar el logo, reemplaza esos archivos conservando el nombre y vuelve a publicar.

## Costo de envío

- **Regla actual:** compras menores a **$199** pagan **$80** de envío; desde **$199** el envío es gratis. El envío se calcula sobre el subtotal de productos.
- El servidor es quien cobra: `supabase/functions/create-checkout/index.ts` (`SHIPPING_FEE`, `FREE_SHIPPING_FROM`) suma el envío al total del pedido y lo manda a Mercado Pago como un renglón "Envío".
- El carrito muestra lo mismo con `src/lib/products.ts`. **Si cambias el monto o el mínimo, cámbialo en los dos archivos** y vuelve a publicar la función en Supabase (`supabase functions deploy create-checkout --no-verify-jwt`); un push a `main` solo actualiza el sitio, no la función.
- Las entregas las hace un repartidor externo en auto. Los $80 son un monto provisional: ajústalo cuando se defina la tarifa real con el repartidor.
- Si el pedido se reembolsa, el envío también se reembolsa a mano desde Mercado Pago.

## Panel de administración (/admin)

Dirección: **https://prismalmesh.com/admin/**

### Cómo entrar

1. Abre la dirección de arriba (desde el celular o la computadora).
2. Escribe el correo `prismalmesh@gmail.com` y tu contraseña, y toca **Entrar**.
3. Para cambiar la contraseña: botón **Contraseña** (arriba), escribe la nueva dos veces y guarda. Mínimo 8 caracteres.
4. Para salir: botón **Salir**.

> La contraseña **nunca** se escribe en este repositorio (es público). La contraseña inicial fue temporal: cámbiala la primera vez que entres.
> Si la olvidas: Supabase → proyecto `prismal-mesh-store` → Authentication → Users → tu usuario → "Send password recovery", o ponle una nueva directamente desde ahí.

### Qué puedes hacer

- **Ver todos los productos**, también los ocultos, con su foto, categoría, precio y stock.
- **Cambiar precio y stock rápido:** edita los números en la tarjeta del producto y toca **Guardar precio y stock**.
- **Crear un producto:** **+ Nuevo producto** → nombre, descripción, categoría, precio, stock, visible o no, y fotos. El identificador interno se genera solo a partir del nombre.
- **Editar un producto:** botón **Editar** (cambia cualquier dato y las fotos).
- **Fotos:** **+ Agregar fotos** (JPG, PNG o WebP; se reducen solas a 1400 px para subir rápido). La primera foto es la principal; usa **Hacer principal** para cambiarla y **Quitar** para borrarla.
- **Ocultar / Mostrar:** un producto oculto no aparece en la tienda ni se puede comprar, pero no se pierde.
- **Ordenar:** flechas ▲ ▼ para cambiar el orden en que se ven en la tienda. Los productos nuevos se agregan al final.
- **Borrar:** botón **Borrar** (pide confirmación; borra también sus fotos). Los pedidos ya hechos no se afectan, porque guardan su propia copia del nombre y el precio.

Los cambios se ven en la tienda al recargar la página; no hay que volver a publicar el sitio.

### Stock

- La tienda no deja agregar más piezas de las que hay. Con stock 0 el producto muestra **Agotado**. Con 3 o menos muestra "Quedan solo N piezas".
- El stock se **descuenta cuando Mercado Pago confirma el pago** (no al abrir el pago), una sola vez por pedido.
- Si dos personas pagan lo último que quedaba, el segundo pedido queda con estado `review` en la tabla `orders` para resolverlo a mano (por ejemplo, reembolsar).
- Si se reembolsa un pedido, el stock **no** se devuelve solo: súbelo tú desde el panel.
- Al pagar, el servidor revisa de nuevo que el producto esté activo y que haya stock suficiente.

### Seguridad

- Solo pueden modificar la tienda los usuarios que están en la tabla `admins`. Lo exige la base de datos (RLS), no solo la pantalla: aunque alguien conozca la dirección `/admin`, sin ser administrador no puede cambiar nada.
- El público solo puede **leer** los productos activos. Los pedidos (con datos personales) solo los ven las funciones del servidor y tú desde Supabase.
- **Registro cerrado** (migración `0007_cerrar_registros.sql`): un trigger en `auth.users` rechaza cualquier cuenta nueva que no haya sido autorizada antes en la tabla `altas_permitidas`. Nadie puede crearse una cuenta solo, ni con la API pública. La función `crear-aliado` autoriza el correo del aliado justo antes de crearlo; la autorización dura 10 minutos y se borra al usarse.
- Opcional (doble candado): Supabase → Authentication → Sign In / Providers → **Allow new users to sign up** en apagado. Los aliados se siguen pudiendo crear desde el panel.
- Cambia la contraseña de administrador desde /admin → **Cambiar contraseña**. Nunca la compartas por chat.
- La clave pública de Supabase que está en `src/lib/config.ts` es pública por diseño (`sb_publishable_...`). **Nunca** pongas en el repositorio la clave `service_role` ni el Access Token de Mercado Pago.

### Agregar otro administrador

1. Como el registro está cerrado, primero autoriza el correo en el editor SQL (vale 10 minutos):

```sql
insert into public.altas_permitidas (email) values ('otra-persona@correo.com')
on conflict (email) do update set creado = now();
```

   Luego, en Supabase → Authentication → Users → Add user (con **Auto Confirm User** activado).
2. En el editor SQL ejecuta (cambia el correo):

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'otra-persona@correo.com';
```

Para quitarle el acceso: `delete from public.admins where user_id = (select id from auth.users where email = 'otra-persona@correo.com');`

## Base de datos (Supabase, proyecto `prismal-mesh-store`)

URL del proyecto: `https://crmytelmpleisfdfrxzu.supabase.co`. Los respaldos de todo lo que se creó están en `supabase/migrations/`:

| Tabla / objeto | Para qué sirve | Quién puede usarla |
|---|---|---|
| `products` | Catálogo: nombre, descripción, precio (MXN), categoría, fotos, stock, activo, orden | Lee el público (solo activos); escribe el admin |
| `orders` | Pedidos y datos de envío | Solo las funciones del servidor |
| `admins` | Usuarios con permiso de administrador | Nadie desde el navegador |
| `is_admin()` | Dice si quien consulta es administrador | Todos (devuelve falso si no lo es) |
| `descontar_stock(items)` | Resta stock de forma atómica (todo o nada) | Solo el servidor |
| bucket `product-images` | Fotos de productos (máx. 5 MB, JPG/PNG/WebP) | Lee el público; escribe el admin |

Migraciones: `0001` a `0003` (pedidos) y `0004_products_admin_storage.sql` (productos, admin, stock y fotos). Si algún día hay que recrear el proyecto, ejecútalas en orden en el editor SQL.

## Pagos (carrito + Mercado Pago Checkout Pro)

El carrito vive en el navegador. Al pagar, el sitio llama a una función de Supabase que guarda el pedido y crea la preferencia de pago en Mercado Pago; el cliente paga en la página de Mercado Pago y vuelve al sitio. Un segundo aviso (webhook) marca el pedido como pagado. Precio, nombre y stock los toma el servidor de la tabla `products`, no el navegador.

Mientras `NEXT_PUBLIC_CHECKOUT_URL` no exista, el carrito funciona pero no aparece el formulario ni el botón de pago.

1. **Catálogo:** se administra desde `/admin` (ver arriba). No hay que editar archivos para cambiar productos o precios.
2. **Mercado Pago:** crea tu cuenta de vendedor, entra a https://www.mercadopago.com.mx/developers, crea una aplicación de Checkout Pro y copia el **Access Token de prueba**. Mercado Pago puede pedirte validar tu identidad antes de cobrar en producción.
3. **Base de datos:** en Supabase, abre el editor SQL y ejecuta en orden los archivos de `supabase/migrations/` (`0001` a `0004`). Ahí se guardan los pedidos con los datos de envío; solo se ven desde tu panel de Supabase.
4. **Funciones:**
   ```bash
   npm i -g supabase
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase secrets set MP_ACCESS_TOKEN=TU_ACCESS_TOKEN SITE_URL=https://prismalmesh.com
   supabase functions deploy create-checkout --no-verify-jwt
   supabase functions deploy mp-webhook --no-verify-jwt
   ```
5. **Sitio:** en Cloudflare, en las variables de compilación del Worker, crea `NEXT_PUBLIC_CHECKOUT_URL` con `https://TU_PROJECT_REF.supabase.co/functions/v1/create-checkout` y vuelve a desplegar (un push a `main` basta).
6. **Prueba** con las credenciales y tarjetas de prueba de Mercado Pago. Cuando todo funcione, cambia el secreto `MP_ACCESS_TOKEN` por el de producción.

Cuando Mercado Pago confirma un pago, el webhook marca el pedido como `paid` y descuenta el stock. Los pedidos quedan en la tabla `orders` (estado `pending`, `paid`, `failed`, `refunded` o `review`). Nunca pongas claves secretas en el código ni en el repositorio.

## Experiencia de uso (celular y app)

Pensada para personas de 12 a 50+ años, sobre todo desde el celular y la app Android (que muestra este mismo sitio):

- **Barra inferior** en celular (Inicio, Tienda, Carrito, Nosotros, Contacto) al alcance del pulgar, con contador del carrito. Componente: `src/components/BottomNav.tsx`.
- **Botones y enlaces de al menos 44–48 px** de alto, texto base de 16 px y textos secundarios con más contraste.
- **Tienda en 2 columnas** en celular, **buscador** (ignora acentos y mayúsculas) y filtros de categoría en una fila deslizable. La lupa de la barra superior abre la tienda con el buscador activo (`/tienda/?buscar=1`).
- **Agregar al carrito no interrumpe**: aparece un aviso breve con "Ver" y cuánto falta para el envío gratis, en vez de abrir el carrito.
- **Página de producto** con barra fija abajo (precio + "Agregar al carrito") y datos de entrega y pago seguro.
- **Carrito en 2 pasos** (productos → datos de entrega), con foto, botones grandes de cantidad, barra de avance hacia el envío gratis y campos de formulario grandes con ayudas.
- Esqueletos de carga, estados vacíos con acción, animaciones cortas que se desactivan si el teléfono pide "reducir movimiento" y zoom con dos dedos permitido.

### Mejoras para computadora y tableta (mismo público, 12 a 50+ años)

- **Aviso superior** siempre visible: envío gratis desde $199, zona de entrega y formas de pago (se acorta en pantallas chicas).
- **Botón "Aa"** en la barra superior para **agrandar la letra** de todo el sitio (y de la app). Se recuerda en ese navegador. Componente: `src/components/TextSizeToggle.tsx`.
- **Buscador en la barra superior** en computadora (lleva a `/tienda/?q=...`).
- **Tienda**: 3 columnas en tableta y 4 en computadora, **ordenar por precio**, contador de productos por categoría y los agotados al final.
- **Producto**: la categoría es un enlace y abajo aparece **"También te puede gustar"** (misma categoría).
- **Preguntas frecuentes** en Contacto (`/contacto/#preguntas`) y las tres primeras en Inicio. El texto se edita en `faqs` dentro de `src/lib/site.ts`; revisa que coincida con cómo trabajas.

## Pedidos y entregas (logística)

En `/admin` hay dos pestañas: **Pedidos** (se abre primero) y **Productos**. La pestaña Pedidos muestra un contador con lo que falta por entregar.

**Flujo de cada pedido pagado:** Por preparar → Preparando → En camino → Entregado. Si el repartidor no encuentra al cliente se marca **No se entregó** y luego "Reintentar entrega". También se puede cambiar a cualquier estado con "Cambiar a" (por ejemplo, Cancelado).

En cada pedido:
- Dirección completa, referencias, botón **Mapa** (Google Maps), **llamar** y **correo**.
- Productos, envío y total.
- **Mandar al repartidor**: abre WhatsApp con todos los datos de entrega y si está pagado o hay que cobrar.
- **Avisar al cliente**: abre WhatsApp al número del cliente con un mensaje según el estado (preparando, en camino, entregado o no entregado). Se puede editar antes de enviar.
- **Notas internas** (no las ve el cliente).

Arriba: **Ruta del día por WhatsApp** / **Copiar ruta** junta todos los pedidos pendientes agrupados por municipio (Tepeaca, Tecamachalco, Acatzingo) para mandárselos al repartidor en un solo mensaje.

Filtros: Por entregar · Problemas (pago por revisar o no entregados) · Entregados · Sin pagar (el cliente abrió el pago y no lo terminó: **no entregar**) · Todos. La lista se actualiza sola cada minuto.

**Seguridad** (migración `supabase/migrations/0005_orders_delivery.sql`): solo los administradores pueden ver pedidos, y desde el panel solo se pueden cambiar `delivery_status`, `delivery_notes` y `delivered_at`. El estado del pago, el total, los productos y los datos del cliente solo los escriben las funciones del servidor.

## Recoger en mostrador

En el paso 2 del carrito el cliente elige **Envío a domicilio** o **Recoger en mostrador (gratis)**. Si recoge, solo pide nombre, correo y teléfono; no se cobra envío (lo valida también la función `create-checkout`, v5).

- Zona y horario del mostrador: `PICKUP` en `src/lib/site.ts`. Por privacidad solo se publica la zona (San Nicolás Zoyapetlayoca, Tepeaca); la ubicación exacta se manda por WhatsApp.
- En **/admin → Pedidos** esos pedidos llevan la etiqueta 🏪 Recoger, no entran en la ruta del repartidor y sus pasos son: Por preparar → Preparando → Listo para recoger → Ya lo recogió. "Avisar al cliente" manda el mensaje de "listo para recoger" (agrega la ubicación en WhatsApp).

## Aviso de privacidad

Página `/privacidad/` (enlazada en el pie de página y en el paso de pago). Es también la URL de política de privacidad para Google Play: `https://prismalmesh.com/privacidad/`. Los datos del responsable y la fecha están en `PRIVACY` (`src/lib/site.ts`). Basado en la LFPDPPP publicada en el DOF el 20-03-2025; conviene que lo revise un abogado o contador.

## Optimización de ventas

- **Completa tu envío gratis** (carrito): si el pedido no llega a $199, sugiere hasta 2 productos con stock; primero los que alcanzan el mínimo al menor precio.
- **Recuperar pagos sin terminar** (Pedidos → Sin pagar): botón de WhatsApp con un mensaje amable que ofrece ayuda, sin presionar.
- **Pestaña Ventas** en /admin: ingresos, pedidos, ticket promedio, piezas por pedido, % de pagos terminados, entrega (domicilio/recoger/envío gratis), productos estrella, productos que se compran juntos, ventas por día, hora y municipio, con un consejo en cada tarjeta. Periodos: 7, 30, 90 días o todo.

## Puntos de recogida (sin entrega a domicilio)

Desde el 13-12-2026 **no hay envío a domicilio**: el cliente compra en línea y recoge en un punto.

- Configuración: `PUNTOS` en `src/lib/puntos.ts` (nombre del negocio, dirección, horario, si cobra y si está activo) y su copia en `supabase/functions/create-checkout/index.ts` (id, activo, cobra). **Para activar Tepeaca o Tecamachalco**: llena sus datos, pon `activo: true` en los dos archivos y vuelve a desplegar la función.
- Costo: San Nicolás siempre gratis. Puntos asociados: `SHIPPING_FEE` ($30) si la compra es menor a `FREE_SHIPPING_FROM` ($199), en `src/lib/products.ts` y en la función.
- San Nicolás no publica la dirección (se manda por WhatsApp); los negocios asociados sí.
- /admin → Pedidos: cada pedido muestra su punto; "Lista para el repartidor" agrupa por punto los paquetes que hay que llevar a los negocios asociados; pasos: Preparando → Ya está en el punto / Listo para recoger → Ya lo recogió. "Avisar al cliente" manda la dirección y horario del punto.
- Función `create-checkout` v6: valida el punto y calcula el costo en el servidor.
- El componente `AddressFields` y `src/lib/zona.ts` quedan sin usar en el carrito (se conservan por si vuelve el envío a domicilio).

## Calculadora de precio (/admin → Precios)

Para productos en consignación de negocios asociados: con lo que se le paga al proveedor y la ganancia deseada, sugiere el precio de venta (terminado en 9) y desglosa IVA, ISR, comisión de Mercado Pago (3.19% + $4 + IVA, dinero en 7 días; el plazo se configura en la cuenta de Mercado Pago) y lo que queda. Considera si el proveedor factura (para acreditar IVA). Es una estimación; las tasas se pueden cambiar en "Impuestos y comisión".

## Aliados (consignación) — /proveedor

Negocios aliados publican sus productos desde **prismalmesh.com/proveedor** (celular, computadora o la app Android). Prismal Mesh cobra la venta y les paga el precio menos su comisión (consignación: el aliado no necesita facturar).

- **Alta**: /admin → Aliados → "Nuevo aliado" (nombre, correo, punto que atiende, comisión; 30% por defecto). Crea su acceso con la función `crear-aliado` y muestra una contraseña temporal una sola vez.
- **El aliado**: sube y edita sus productos (se publican al instante; él pone el precio final y ve cuánto recibe por pieza), ve sus piezas vendidas (sin datos de clientes, función `mis_ventas`) y los pagos recibidos.
- **Tú**: en Aliados ves vendido, tu comisión, su parte, lo pagado y lo que le debes; registras pagos y cambias comisión o desactivas.
- Cada pedido guarda `supplier_id` por producto vendido (`create-checkout` v7).
- Seguridad (migración `0006_suppliers.sql`): un aliado solo ve/edita sus productos, sus fotos van en `sup/<id>/`, no puede cambiar el orden de la tienda ni ver pedidos ni otros aliados.

## Filtro de foto de portada

Al subir fotos (admin y aliados) la primera foto (portada) se revisa en el navegador (`src/components/admin/fotos.ts`):
- **Obligatorio**: fondo blanco puro (≥97% del borde en blanco). Si no cumple, no deja guardar.
- **Avisos**: sombras grises, producto muy pequeño o tocando los bordes.
- **"Blanquear fondo automáticamente"** (activado por defecto): convierte en blanco puro el fondo casi blanco de fotos de celular sin tocar los colores del producto.

## Endurecimiento de producción y pagos con Openpay (migraciones `0008` y `0009`)

- **Migración `0008_hardening_payments_suppliers.sql`**: agrega `GRANT` faltantes a `service_role`, valida `price > 0`, categorías y URLs de fotos de aliados, oculta productos de aliados desactivados, liquida pagos de forma atómica (`procesar_pago_mp` con `FOR UPDATE` y `stock_deducted`), agrega rate limiting en `create-checkout` (`check_rate_limit`) y calcula saldos de aliados en SQL sin truncamiento (`resumen_aliados`, `mi_resumen_ventas`).
- **Migración `0009_openpay_support.sql`**: agrega la tabla `openpay_webhook_verifications` (para leer el código de verificación de Openpay) y el alias `procesar_pago`.
- **Configuración de Openpay México** (proyecto Supabase `crmytelmpleisfdfrxzu`):
  1. En **Openpay Dashboard → Credenciales de API**, copia tu `MERCHANT_ID` y tu llave privada (`sk_...`).
  2. Configura los secretos en Supabase (usa `OPENPAY_SANDBOX=true` para pruebas y `false` en producción):
     ```bash
     supabase secrets set \
       OPENPAY_MERCHANT_ID="<tu_merchant_id>" \
       OPENPAY_PRIVATE_KEY="<tu_llave_privada>" \
       OPENPAY_SANDBOX="true" \
       OPENPAY_WEBHOOK_USER="<usuario_basic>" \
       OPENPAY_WEBHOOK_PASS="<password_basic>" \
       SITE_URL="https://prismalmesh.com" \
       --project-ref crmytelmpleisfdfrxzu
     ```
  3. Despliega las funciones:
     `supabase functions deploy create-checkout --no-verify-jwt --project-ref crmytelmpleisfdfrxzu`
     `supabase functions deploy openpay-webhook --no-verify-jwt --project-ref crmytelmpleisfdfrxzu`
     `supabase functions deploy crear-aliado --project-ref crmytelmpleisfdfrxzu`
  4. En **Openpay Dashboard → Perfil → Webhooks → +Agregar Webhook**: registra `https://crmytelmpleisfdfrxzu.supabase.co/functions/v1/openpay-webhook` con tu usuario/contraseña HTTP Basic. Openpay enviará un código que quedará guardado en la tabla `openpay_webhook_verifications` (solo visible para admins) para pegarlo en **Verificar**.

## App de Android en Google Play

- Paquete: `com.prismalmesh.tienda` (no se puede cambiar). Nombre en Play: **Prismal Mesh**. El código y el único workflow de compilación están en el repo `prismalmesh-create/Prismal-Mesh-Android` (se eliminó el workflow duplicado que distribuía `app-debug.apk` públicamente).
- **Compilar:** en `Prismal-Mesh-Android` → **Actions → Android → Run workflow** se empaqueta el export estático de este repo, se corren pruebas unitarias/lint y se genera el AAB release minificado con R8 (`prismal-mesh-sin-firmar.aab`).
- **Firmar:** con la llave de subida `prismal-mesh-upload.jks` (alias `prismalmesh`), guardada en privado (nunca en GitHub):
  `jarsigner -keystore prismal-mesh-upload.jks -sigalg SHA256withRSA -digestalg SHA-256 prismal-mesh-sin-firmar.aab prismalmesh`
  `jarsigner -verify -strict prismal-mesh-sin-firmar.aab`
- **Android App Links:** `public/.well-known/assetlinks.json` permite que Openpay (Chrome Custom Tabs) regrese directo a la app. Recuerda agregar ahí la huella SHA-256 de *Play App Signing* desde Play Console → *Configuración → Firma de apps*.
- **Estado:** versión 1.0 publicada en **Prueba cerrada (Alpha)**, solo México, el 29/dic/2026. La siguiente compilación lleva `versionCode 2` (`1.1.0`). Imágenes y capturas de la ficha en `play-store/`.
