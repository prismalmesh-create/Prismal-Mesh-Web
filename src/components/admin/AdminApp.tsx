"use client";

// Panel de administración de la tienda (/admin).
// Inicia sesión con Supabase Auth y edita la tabla "products" y el bucket "product-images".
// Solo los usuarios que están en la tabla "admins" pueden guardar cambios: lo exige la base
// de datos (RLS), no esta pantalla. Ver README, sección "Panel de administración".

import { useCallback, useEffect, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { CATEGORY_LABEL, formatMXN, type Category } from "@/lib/products";
import OrdersPanel from "./OrdersPanel";
import SalesPanel from "./SalesPanel";
import PriceCalc from "./PriceCalc";

const BUCKET = "product-images";

type Row = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  images: string[];
  stock: number;
  active: boolean;
  sort_order: number;
};

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}

const field = "mt-1 w-full border border-brand-black/30 bg-white px-3 py-2 text-base";
const btn = "rounded-sm px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50";
const btnDark = `${btn} bg-brand-black text-brand-ivory hover:bg-brand-goldDark`;
const btnLine = `${btn} border border-brand-black/30 hover:border-brand-black`;

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const toRow = (r: Record<string, unknown>): Row => ({
  id: String(r.id),
  name: String(r.name),
  description: String(r.description ?? ""),
  price: Number(r.price),
  category: String(r.category),
  images: Array.isArray(r.images) ? r.images.map(String) : [],
  stock: Number(r.stock),
  active: Boolean(r.active),
  sort_order: Number(r.sort_order),
});

// Reduce la foto (máx. 1400 px, JPG) para que suba rápido y quepa en el límite de 5 MB.
async function resizeImage(file: File, max = 1400): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85)
  );
}

const storagePath = (url: string) => url.split(`/object/public/${BUCKET}/`)[1];

export default function AdminApp() {
  const sb = getClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"pedidos" | "ventas" | "productos" | "precios">("pedidos");
  const [pendientes, setPendientes] = useState<number | null>(null);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) {
      setIsAdmin(null);
      setRows(null);
      return;
    }
    sb.rpc("is_admin").then(({ data, error }) => {
      if (error) console.error("is_admin", error);
      setIsAdmin(data === true);
    });
  }, [sb, uid]);

  const load = useCallback(async () => {
    const { data, error } = await sb.from("products").select("*").order("sort_order").order("name");
    if (error) {
      setMsg("No se pudieron cargar los productos.");
      console.error(error);
      return;
    }
    setRows((data ?? []).map(toRow));
  }, [sb]);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const shell = (children: React.ReactNode) => (
    <main className="min-h-screen bg-brand-ivory text-brand-black">
      <div className="mx-auto max-w-3xl px-4 py-6">{children}</div>
    </main>
  );

  if (session === undefined) return shell(<p className="text-brand-gray">Cargando…</p>);
  if (!session) return shell(<Login sb={sb} />);

  const header = (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-brand-black/15 pb-4">
      <div>
        <h1 className="font-display text-2xl">Administración</h1>
        <p className="text-sm text-brand-gray">{session.user.email}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" className={btnLine} onClick={() => setShowPw((v) => !v)}>
          Contraseña
        </button>
        <button type="button" className={btnLine} onClick={() => sb.auth.signOut()}>
          Salir
        </button>
      </div>
    </div>
  );

  if (isAdmin === null) return shell(<>{header}<p className="text-brand-gray">Verificando permisos…</p></>);
  if (!isAdmin) {
    return shell(
      <>
        {header}
        <p role="alert" className="bg-red-50 p-4 text-red-800">
          Esta cuenta no tiene permisos de administrador.
        </p>
      </>
    );
  }

  async function move(index: number, dir: -1 | 1) {
    if (!rows) return;
    const j = index + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[index], next[j]] = [next[j], next[index]];
    const changed = next.map((r, k) => ({ r, order: k + 1 })).filter(({ r, order }) => r.sort_order !== order);
    setRows(next.map((r, k) => ({ ...r, sort_order: k + 1 })));
    const results = await Promise.all(
      changed.map(({ r, order }) => sb.from("products").update({ sort_order: order }).eq("id", r.id))
    );
    if (results.some((x) => x.error)) {
      setMsg("No se pudo cambiar el orden.");
      void load();
    }
  }

  return shell(
    <>
      {header}
      {showPw && <PasswordForm sb={sb} onDone={() => setShowPw(false)} />}
      {msg && (
        <p role="alert" className="mb-4 bg-red-50 p-3 text-sm text-red-800">
          {msg}
        </p>
      )}
      <div className="mb-6 grid grid-cols-4 gap-1 rounded-full bg-brand-black/5 p-1" role="tablist" aria-label="Secciones">
        {(["pedidos", "ventas", "productos", "precios"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setEditing(null);
            }}
            className={`h-11 rounded-full text-xs font-semibold sm:text-sm transition-colors ${tab === t ? "bg-brand-black text-brand-ivory" : "text-brand-black/70"}`}
          >
            {t === "pedidos" ? "Pedidos" : t === "ventas" ? "Ventas" : t === "productos" ? "Productos" : "Precios"}
            {t === "pedidos" && pendientes ? (
              <span className="ml-2 rounded-full bg-brand-gold px-2 py-0.5 text-xs text-brand-black">{pendientes}</span>
            ) : null}
          </button>
        ))}
      </div>
      {/* Pedidos se mantiene montado (oculto) para que el contador se actualice solo. */}
      <div hidden={tab !== "pedidos"}>
        <OrdersPanel sb={sb} onCount={setPendientes} />
      </div>
      {tab === "ventas" && <SalesPanel sb={sb} />}
      {tab === "precios" && <PriceCalc />}
      {tab !== "productos" ? null : editing ? (
        <ProductForm
          sb={sb}
          initial={editing === "new" ? null : editing}
          nextOrder={Math.max(0, ...(rows ?? []).map((r) => r.sort_order)) + 1}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl">Productos {rows ? `(${rows.length})` : ""}</h2>
            <button type="button" className={btnDark} onClick={() => setEditing("new")}>
              + Nuevo producto
            </button>
          </div>
          {rows === null ? (
            <p className="text-brand-gray">Cargando productos…</p>
          ) : rows.length === 0 ? (
            <p className="text-brand-gray">Todavía no hay productos. Toca “Nuevo producto”.</p>
          ) : (
            <ul className="space-y-3">
              {rows.map((r, i) => (
                <ProductRow
                  key={r.id}
                  sb={sb}
                  row={r}
                  first={i === 0}
                  last={i === rows.length - 1}
                  onMove={(d) => move(i, d)}
                  onEdit={() => {
                    setMsg("");
                    setEditing(r);
                  }}
                  onChanged={load}
                  onError={setMsg}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function Login({ sb }: { sb: SupabaseClient }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      console.error("login", error);
      setError("Correo o contraseña incorrectos.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="font-display text-2xl">Administración</h1>
      <p className="text-sm text-brand-gray">Inicia sesión para administrar los productos de la tienda.</p>
      <label className="block text-sm">
        <span className="text-brand-gray">Correo electrónico</span>
        <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        <span className="text-brand-gray">Contraseña</span>
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <button type="submit" disabled={busy} className={`${btnDark} w-full py-3`}>
        {busy ? "Entrando…" : "Entrar"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}

function PasswordForm({ sb, onDone }: { sb: SupabaseClient; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError("Usa al menos 8 caracteres.");
    if (pw !== pw2) return setError("Las contraseñas no coinciden.");
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      console.error("updateUser", error);
      return setError("No se pudo cambiar la contraseña. Cierra sesión, vuelve a entrar e inténtalo de nuevo.");
    }
    setOk(true);
    setPw("");
    setPw2("");
  }

  return (
    <form onSubmit={submit} className="mb-6 space-y-3 border border-brand-black/15 bg-white p-4">
      <h2 className="font-display text-lg">Cambiar contraseña</h2>
      <input type="password" autoComplete="new-password" placeholder="Nueva contraseña (mínimo 8)" value={pw} onChange={(e) => setPw(e.target.value)} className={field} />
      <input type="password" autoComplete="new-password" placeholder="Repite la nueva contraseña" value={pw2} onChange={(e) => setPw2(e.target.value)} className={field} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnDark}>
          {busy ? "Guardando…" : "Guardar contraseña"}
        </button>
        <button type="button" className={btnLine} onClick={onDone}>
          Cerrar
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {ok && <p className="text-sm text-green-800">Contraseña actualizada.</p>}
    </form>
  );
}

function ProductRow({
  sb,
  row,
  first,
  last,
  onMove,
  onEdit,
  onChanged,
  onError,
}: {
  sb: SupabaseClient;
  row: Row;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onEdit: () => void;
  onChanged: () => Promise<void>;
  onError: (m: string) => void;
}) {
  const [price, setPrice] = useState(String(row.price));
  const [stock, setStock] = useState(String(row.stock));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPrice(String(row.price));
    setStock(String(row.stock));
  }, [row.price, row.stock]);

  const dirty = Number(price) !== row.price || Number(stock) !== row.stock;

  async function saveQuick() {
    const p = Number(price);
    const s = Number(stock);
    if (!Number.isFinite(p) || p < 0 || !Number.isInteger(s) || s < 0) {
      return onError("El precio debe ser un número y el stock un número entero, ambos desde 0.");
    }
    setBusy(true);
    onError("");
    const { error } = await sb.from("products").update({ price: p, stock: s }).eq("id", row.id);
    setBusy(false);
    if (error) {
      console.error(error);
      return onError("No se pudo guardar el cambio.");
    }
    await onChanged();
  }

  async function toggle() {
    setBusy(true);
    onError("");
    const { error } = await sb.from("products").update({ active: !row.active }).eq("id", row.id);
    setBusy(false);
    if (error) {
      console.error(error);
      return onError("No se pudo cambiar la visibilidad.");
    }
    await onChanged();
  }

  async function remove() {
    if (!window.confirm(`¿Borrar “${row.name}”? Esta acción no se puede deshacer.`)) return;
    setBusy(true);
    onError("");
    const paths = row.images.map(storagePath).filter(Boolean);
    const { error } = await sb.from("products").delete().eq("id", row.id);
    if (error) {
      console.error(error);
      setBusy(false);
      return onError("No se pudo borrar el producto.");
    }
    if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    setBusy(false);
    await onChanged();
  }

  return (
    <li className={`border border-brand-black/15 bg-white p-3 ${row.active ? "" : "opacity-70"}`}>
      <div className="flex gap-3">
        {row.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.images[0]} alt="" className="h-16 w-16 shrink-0 bg-brand-black/5 object-cover" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center bg-brand-black/5 text-xs text-brand-gray">Sin foto</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{row.name}</p>
          <p className="text-sm text-brand-gray">
            {CATEGORY_LABEL[row.category as Category] ?? row.category} · {formatMXN(row.price)}
            {!row.active && " · Oculto"}
            {row.stock === 0 && " · Agotado"}
          </p>
        </div>
        <div className="flex flex-col">
          <button type="button" aria-label="Subir" disabled={first} onClick={() => onMove(-1)} className="px-2 disabled:opacity-30">▲</button>
          <button type="button" aria-label="Bajar" disabled={last} onClick={() => onMove(1)} className="px-2 disabled:opacity-30">▼</button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="text-brand-gray">Precio (MXN)</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
        </label>
        <label className="text-sm">
          <span className="text-brand-gray">Stock</span>
          <input type="number" inputMode="numeric" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className={field} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!dirty || busy} onClick={saveQuick} className={btnDark}>
          Guardar precio y stock
        </button>
        <button type="button" disabled={busy} onClick={onEdit} className={btnLine}>
          Editar
        </button>
        <button type="button" disabled={busy} onClick={toggle} className={btnLine}>
          {row.active ? "Ocultar" : "Mostrar"}
        </button>
        <button type="button" disabled={busy} onClick={remove} className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}>
          Borrar
        </button>
      </div>
    </li>
  );
}

function ProductForm({
  sb,
  initial,
  nextOrder,
  onClose,
  onSaved,
}: {
  sb: SupabaseClient;
  initial: Row | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState<string>(initial?.category ?? "tecnologia");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [stock, setStock] = useState(initial ? String(initial.stock) : "1");
  const [active, setActive] = useState(initial?.active ?? true);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        let blob: Blob;
        try {
          blob = await resizeImage(file);
        } catch {
          throw new Error("No se pudo leer una de las imágenes. Usa fotos JPG, PNG o WebP.");
        }
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw new Error("No se pudo subir la foto. Inténtalo de nuevo.");
        urls.push(sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
      }
      setImages((cur) => [...cur, ...urls]);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se pudo subir la foto.");
    } finally {
      setUploading(false);
    }
  }

  function makeMain(i: number) {
    setImages((cur) => [cur[i], ...cur.filter((_, k) => k !== i)]);
  }

  function removePhoto(i: number) {
    setImages((cur) => cur.filter((_, k) => k !== i));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const p = Number(price);
    const s = Number(stock);
    if (!name.trim()) return setError("Escribe el nombre del producto.");
    if (!price.trim() || !Number.isFinite(p) || p < 0) return setError("El precio debe ser un número desde 0.");
    if (!Number.isInteger(s) || s < 0) return setError("El stock debe ser un número entero desde 0.");

    const payload = { name: name.trim(), description: description.trim(), category, price: p, stock: s, active, images };
    setBusy(true);
    if (initial) {
      const { error } = await sb.from("products").update(payload).eq("id", initial.id);
      if (error) {
        console.error(error);
        setBusy(false);
        return setError("No se pudo guardar. Revisa los datos e inténtalo de nuevo.");
      }
      // Fotos que se quitaron del producto: se borran también del almacenamiento.
      const gone = initial.images.filter((u) => !images.includes(u)).map(storagePath).filter(Boolean);
      if (gone.length) await sb.storage.from(BUCKET).remove(gone);
    } else {
      const id = slugify(name);
      if (!id) {
        setBusy(false);
        return setError("El nombre debe tener letras o números.");
      }
      const { error } = await sb.from("products").insert({ id, ...payload, sort_order: nextOrder });
      if (error) {
        console.error(error);
        setBusy(false);
        return setError(
          error.code === "23505"
            ? "Ya existe un producto con un nombre igual o muy parecido. Cambia el nombre."
            : "No se pudo crear el producto. Revisa los datos e inténtalo de nuevo."
        );
      }
    }
    setBusy(false);
    onSaved();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl">{initial ? "Editar producto" : "Nuevo producto"}</h2>
        <button type="button" className={btnLine} onClick={onClose}>
          Cancelar
        </button>
      </div>

      <label className="block text-sm">
        <span className="text-brand-gray">Nombre</span>
        <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        <span className="text-brand-gray">Descripción</span>
        <textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} className={field} />
      </label>
      <label className="block text-sm">
        <span className="text-brand-gray">Categoría</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="text-brand-gray">Precio (MXN)</span>
          <input required type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
        </label>
        <label className="block text-sm">
          <span className="text-brand-gray">Stock (piezas)</span>
          <input required type="number" inputMode="numeric" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className={field} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5" />
        Visible en la tienda
      </label>

      <div>
        <p className="text-sm text-brand-gray">Fotos (la primera es la principal)</p>
        {images.length > 0 && (
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {images.map((u, i) => (
              <li key={u} className="border border-brand-black/15 bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="aspect-square w-full object-cover" />
                <div className="mt-1 flex flex-col gap-1 text-xs">
                  {i === 0 ? (
                    <span className="text-center font-medium text-brand-goldDark">Principal</span>
                  ) : (
                    <button type="button" className="underline" onClick={() => makeMain(i)}>Hacer principal</button>
                  )}
                  <button type="button" className="text-red-700 underline" onClick={() => removePhoto(i)}>Quitar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className={`${btnLine} mt-2 inline-block cursor-pointer ${uploading ? "opacity-50" : ""}`}>
          {uploading ? "Subiendo…" : "+ Agregar fotos"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} className="hidden" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy || uploading} className={`${btnDark} w-full py-3`}>
        {busy ? "Guardando…" : initial ? "Guardar cambios" : "Crear producto"}
      </button>
    </form>
  );
}
