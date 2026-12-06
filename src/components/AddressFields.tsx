"use client";

import { useEffect, useRef, useState } from "react";
import {
  ESTADO,
  MUNICIPIOS_ZONA,
  ZONA_TEXTO,
  enZona,
  getColonias,
  getMunicipios,
  lookupCP,
  norm,
  type Colonia,
  type Muni,
} from "@/lib/zona";

export type Address = { state: string; city: string; zip: string; neighborhood: string };

const input = "field mt-1";

export default function AddressFields({
  value,
  onChange,
}: {
  value: Address;
  onChange: (patch: Partial<Address>) => void;
}) {
  const [munis, setMunis] = useState<Muni[] | null>(null);
  const [apiOk, setApiOk] = useState(true);
  const [muniColonias, setMuniColonias] = useState<Colonia[]>([]);
  const [zipColonias, setZipColonias] = useState<Colonia[] | null>(null);
  const [zipMsg, setZipMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const zipRef = useRef<HTMLInputElement>(null);

  // 1) Municipios de la zona
  useEffect(() => {
    let alive = true;
    getMunicipios()
      .then((m) => alive && setMunis(m))
      .catch(() => alive && (setApiOk(false), setMunis([])));
    return () => {
      alive = false;
    };
  }, []);

  const lista: Muni[] =
    munis && munis.length > 0
      ? munis
      : MUNICIPIOS_ZONA.map((nombre) => ({ nombre, slug: "" }));

  // 2) Colonias del municipio elegido
  const slug = lista.find((m) => norm(m.nombre) === norm(value.city))?.slug ?? "";
  useEffect(() => {
    let alive = true;
    setMuniColonias([]);
    if (!slug) return;
    getColonias(slug)
      .then((c) => alive && setMuniColonias(c))
      .catch(() => alive && setApiOk(false));
    return () => {
      alive = false;
    };
  }, [slug]);

  // Un mensaje de zona o de código inválido bloquea el envío del formulario.
  useEffect(() => {
    zipRef.current?.setCustomValidity(zipMsg);
  }, [zipMsg]);

  async function onZip(raw: string) {
    const zip = raw.replace(/\D/g, "").slice(0, 5);
    onChange({ zip });
    setZipMsg("");
    setZipColonias(null);
    if (zip.length < 5) return;

    setBusy(true);
    try {
      const info = await lookupCP(zip);
      if (!info) {
        setZipMsg("No encontramos ese código postal. Revisa los números.");
        return;
      }
      if (norm(info.estado) !== norm(ESTADO) || !enZona(info.municipio)) {
        setZipMsg(`Por ahora solo entregamos en ${ZONA_TEXTO}, ${ESTADO}.`);
        return;
      }
      const muni = lista.find((m) => norm(m.nombre) === norm(info.municipio));
      setZipColonias(info.colonias);
      onChange({
        state: ESTADO,
        city: muni?.nombre ?? info.municipio,
        neighborhood: info.colonias.length === 1 ? info.colonias[0].nombre : "",
      });
    } catch {
      // Sin conexión con la API: se captura a mano.
      setApiOk(false);
    } finally {
      setBusy(false);
    }
  }

  function onMunicipio(city: string) {
    setZipMsg("");
    setZipColonias(null);
    onChange({ city, zip: "", neighborhood: "" });
  }

  function onColonia(key: string) {
    const [nombre, cp] = key.split("|");
    onChange({ neighborhood: nombre, ...(value.zip.length === 5 ? {} : { zip: cp }) });
  }

  const opciones = zipColonias ?? muniColonias;
  const filtradoPorCp = zipColonias !== null;
  // Captura manual si la API falló o si el municipio no tiene slug (nombre distinto al esperado).
  const manual = !apiOk || (value.city !== "" && slug === "");
  const actual = opciones.find(
    (c) => c.nombre === value.neighborhood && (filtradoPorCp || c.cp === value.zip)
  );
  const seleccion = actual ? `${actual.nombre}|${actual.cp}` : "";

  return (
    <>
      <label className="block text-sm">
        <span className="font-medium text-brand-black/80">Estado</span>
        <input type="text" value={ESTADO} readOnly className={`${input} bg-brand-black/5`} />
      </label>

      <label className="block text-sm">
        <span className="font-medium text-brand-black/80">Municipio</span>
        <select
          required
          value={value.city}
          onChange={(e) => onMunicipio(e.target.value)}
          className={input}
          autoComplete="address-level2"
        >
          <option value="">Selecciona</option>
          {lista.map((m) => (
            <option key={m.nombre} value={m.nombre}>
              {m.nombre}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        <span className="font-medium text-brand-black/80">Código postal</span>
        <input
          ref={zipRef}
          type="text"
          required
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="[0-9]{5}"
          maxLength={5}
          value={value.zip}
          onChange={(e) => onZip(e.target.value)}
          className={input}
        />
      </label>

      <label className="col-span-2 block text-sm">
        <span className="font-medium text-brand-black/80">
          Colonia o pueblo{busy ? " (buscando…)" : ""}
        </span>
        {manual ? (
          <input
            type="text"
            required
            autoComplete="address-line2"
            value={value.neighborhood}
            onChange={(e) => onChange({ neighborhood: e.target.value })}
            className={input}
          />
        ) : (
          <select
            required
            value={seleccion}
            onChange={(e) => onColonia(e.target.value)}
            disabled={opciones.length === 0}
            className={input}
          >
            <option value="">
              {opciones.length === 0 ? "Elige municipio o escribe tu código postal" : "Selecciona"}
            </option>
            {opciones.map((c) => (
              <option key={`${c.nombre}|${c.cp}`} value={`${c.nombre}|${c.cp}`}>
                {filtradoPorCp ? c.nombre : `${c.nombre} (${c.cp})`}
                {c.tipo ? ` · ${c.tipo}` : ""}
              </option>
            ))}
          </select>
        )}
      </label>

      {zipMsg && (
        <p role="alert" className="col-span-2 text-sm text-red-700">
          {zipMsg}
        </p>
      )}
      {!apiOk && (
        <p className="col-span-2 text-sm text-brand-gray">
          No pudimos consultar el catálogo de colonias. Escribe tu colonia a mano.
        </p>
      )}
    </>
  );
}
