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
