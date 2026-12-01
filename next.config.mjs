// En GitHub Pages el sitio vive en /Prismal-Mesh-Web; el workflow define esta variable.
// En local (npm run dev) queda vacía y todo funciona en la raíz.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
