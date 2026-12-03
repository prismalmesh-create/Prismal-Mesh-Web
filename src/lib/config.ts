// Conexión pública a Supabase (proyecto prismal-mesh-store).
// Estos dos valores son PÚBLICOS por diseño: van en el navegador de cualquier visitante.
// La seguridad la dan las políticas de la base de datos (RLS), no el secreto de estas claves.
// NUNCA pongas aquí la clave "service_role" ni el Access Token de Mercado Pago.
// Se pueden cambiar sin tocar el código con las variables NEXT_PUBLIC_SUPABASE_URL y
// NEXT_PUBLIC_SUPABASE_KEY en la compilación de Cloudflare.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://crmytelmpleisfdfrxzu.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_GK6AA1jhoddsP5pBI7dVmQ_i3fQYU6U";
