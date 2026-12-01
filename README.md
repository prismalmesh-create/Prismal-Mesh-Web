# Prismal Mesh Web

Sitio web de Prismal Mesh, hecho con Next.js 14, React 18 y Tailwind CSS. Se exporta como sitio estático.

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

- Textos y secciones: `src/app/page.tsx` (el correo de contacto está en `CONTACT_EMAIL`).
- Colores: `tailwind.config.ts`.
- Malla del hero: `src/components/PrismMesh.tsx`.
