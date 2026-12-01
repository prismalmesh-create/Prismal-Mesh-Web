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

- Textos, categorías y correo de contacto: `src/app/page.tsx` (`CONTACT_EMAIL`, `categories`, `reasons`).
- Colores: `tailwind.config.ts`.
- Malla del hero: `src/components/PrismMesh.tsx`.

## Pagos (carrito + Mercado Pago Checkout Pro)

El carrito vive en el navegador. Al pagar, el sitio llama a una función de Supabase que guarda el pedido y crea la preferencia de pago en Mercado Pago; el cliente paga en la página de Mercado Pago y vuelve al sitio. Un segundo aviso (webhook) marca el pedido como pagado. Los precios los toma el servidor, no el navegador.

Mientras `NEXT_PUBLIC_CHECKOUT_URL` no exista, el carrito funciona pero no aparece el formulario ni el botón de pago.

1. **Catálogo:** edita `src/lib/products.ts` y `supabase/functions/create-checkout/index.ts` con los mismos ids y precios (en pesos).
2. **Mercado Pago:** crea tu cuenta de vendedor, entra a https://www.mercadopago.com.mx/developers, crea una aplicación de Checkout Pro y copia el **Access Token de prueba**. Mercado Pago puede pedirte validar tu identidad antes de cobrar en producción.
3. **Base de datos:** en Supabase, abre el editor SQL y ejecuta `supabase/migrations/0001_orders.sql`. Ahí se guardan los pedidos con los datos de envío; solo se ven desde tu panel de Supabase.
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

Los pedidos quedan en la tabla `orders` (estado `pending`, `paid`, `failed`, `refunded` o `review`). Nunca pongas claves secretas en el código ni en el repositorio.
