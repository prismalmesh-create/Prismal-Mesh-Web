# Prismal Mesh Web

Sitio web de Prismal Mesh, tienda en línea de tecnología, belleza y estilo de vida. Hecho con Next.js 14, React 18 y Tailwind CSS, exportado como sitio estático.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # genera la carpeta out/
```

## Despliegue en GitHub Pages

1. En el repositorio, ve a Settings → Pages y en Source elige **GitHub Actions**.
2. Haz push a `main`. El workflow `.github/workflows/deploy.yml` compila y publica el sitio.
3. Queda en `https://prismalmesh-create.github.io/Prismal-Mesh-Web/`.

Si usas un dominio propio, quita `NEXT_PUBLIC_BASE_PATH` del workflow.

## Dónde editar

- Textos, categorías y correo de contacto: `src/app/page.tsx` (`CONTACT_EMAIL`, `categories`, `reasons`).
- Colores: `tailwind.config.ts`.
- Malla del hero: `src/components/PrismMesh.tsx`.

## Pagos (carrito + Stripe Checkout)

El carrito vive en el navegador y el cobro lo hace Stripe. Como el sitio es estático, una función de Supabase crea la sesión de pago; el navegador solo envía ids y cantidades, y los precios los toma la función.

Mientras `NEXT_PUBLIC_CHECKOUT_URL` no exista, el carrito funciona pero el botón "Pagar" no aparece.

1. **Catálogo:** edita `src/lib/products.ts` y `supabase/functions/create-checkout/index.ts` con los mismos ids y precios (en el servidor van en centavos).
2. **Stripe:** crea tu cuenta en https://dashboard.stripe.com, activa los métodos de pago (tarjeta, OXXO) en Settings → Payment methods y copia tu clave secreta de prueba (`sk_test_...`).
3. **Función:**
   ```bash
   npm i -g supabase
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... SITE_URL=https://prismalmesh-create.github.io/Prismal-Mesh-Web
   supabase functions deploy create-checkout --no-verify-jwt
   ```
4. **Sitio:** en GitHub, Settings → Secrets and variables → Actions → pestaña *Variables*, crea `CHECKOUT_URL` con `https://TU_PROJECT_REF.supabase.co/functions/v1/create-checkout`. Haz push o relanza el workflow.
5. **Prueba** con la tarjeta `4242 4242 4242 4242` (modo de prueba) y, cuando todo funcione, cambia a la clave `sk_live_...`.

Nunca pongas claves secretas en el código ni en el repositorio.
