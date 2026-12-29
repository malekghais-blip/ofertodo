import { useState, useEffect, useRef, useCallback } from "react";
import { Camera, CheckCircle2, Clock, AlertTriangle, RefreshCw, LogOut, Truck, Image as ImageIcon } from "lucide-react";
import { BLACK, GRAY2, GRAY3, RED, S, SUPABASE_URL, WHITE, comprimirImagen, sb, useApp } from "./shared.jsx";

// Pantalla del MENSAJERO (delivery): solo toma fotos de las guías y las sube. No ve pedidos, clientes ni nada más.
// El sistema lee la guía, reconoce de qué cliente es y se la manda por WhatsApp (o la deja para que el equipo la revise).

const ESTADOS = {
  recibida: { txt: "Recibida", color: "#6b7280", Icon: Clock },
  por_revisar: { txt: "La revisa el equipo", color: "#b45309", Icon: Clock },
  asignada: { txt: "Reconocida", color: "#047857", Icon: CheckCircle2 },
  enviada: { txt: "Enviada al cliente", color: "#047857", Icon: CheckCircle2 },
  error_envio: { txt: "El equipo la enviará", color: "#b45309", Icon: AlertTriangle },
  descartada: { txt: "Descartada", color: "#6b7280", Icon: AlertTriangle },
};

function uidDeSesion() {
  try {
    const t = sb.session?.access_token || "";
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return p.sub || "";
  } catch { return ""; }
}

async function rpc(fn, args) {
  await sb.ensureFreshToken();
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: sb.dataHeaders(), body: JSON.stringify(args || {}) });
  const txt = await r.text();
  let d = null; try { d = JSON.parse(txt); } catch { /* texto plano */ }
  if (!r.ok) throw new Error((d && (d.message || d.error)) || txt || "Error");
  return d;
}

async function procesar(guiaId) {
  await sb.ensureFreshToken();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 60000);
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/procesar-guia`, { method: "POST", headers: sb.functionHeaders(), body: JSON.stringify({ guia_id: guiaId, accion: "procesar" }), signal: ctrl.signal });
    return await r.json().catch(() => ({}));
  } finally { clearTimeout(t); }
}

const nuevoId = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export default function MensajeroView() {
  const { user, setUser, setView, showToast } = useApp();
  const [nota, setNota] = useState("");
  const [cola, setCola] = useState({ total: 0, hechas: 0, fallidas: 0 });
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const inputRef = useRef(null);
  const galeriaRef = useRef(null);
  const ocupado = cola.total > 0 && cola.hechas + cola.fallidas < cola.total;

  const cargar = useCallback(async () => {
    try {
      const d = await rpc("guias_mias", { p_dias: 2 });
      setLista(Array.isArray(d) ? d : []);
    } catch { /* se queda con lo que hay */ }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(cargar, 20000);
    return () => clearInterval(t);
  }, [cargar]);

  const subir = async (archivos) => {
    const uid = uidDeSesion();
    if (!uid) { showToast("Tu sesión venció. Cierra sesión y vuelve a entrar.", "error"); return; }
    const notaUsar = nota.trim().slice(0, 120);
    setCola({ total: archivos.length, hechas: 0, fallidas: 0 });
    for (const f of archivos) {
      try {
        const img = await comprimirImagen(f, 1800, 0.85);
        const ext = (img.type === "image/png" ? "png" : "jpg");
        const path = `${uid}/${nuevoId()}.${ext}`;
        await sb.upload("guias-envio", path, img);
        const id = await rpc("guia_registrar", { p_path: path, p_nota: notaUsar || null });
        setCola((c) => ({ ...c, hechas: c.hechas + 1 }));
        // El reconocimiento corre en segundo plano: si tarda o falla, el equipo la ve igual en su lista.
        procesar(id).then(cargar).catch(cargar);
      } catch (e) {
        setCola((c) => ({ ...c, fallidas: c.fallidas + 1 }));
        showToast("No se pudo subir una foto: " + String(e?.message || e).slice(0, 80), "error");
      }
    }
    setNota("");
    cargar();
  };

  const onFiles = (e) => {
    const archivos = Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    e.target.value = "";
    if (archivos.length) subir(archivos);
  };

  const hora = (iso) => { try { return new Date(iso).toLocaleTimeString("es-PA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Panama" }); } catch { return ""; } };

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: "20px 16px 60px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Truck size={24} color={RED} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Entregas</div>
            <div style={{ fontSize: 12, color: GRAY3 }}>{user?.nombre || "Mensajero"}</div>
          </div>
        </div>
        <button style={{ ...S.btnBlack, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px" }} onClick={() => { setUser(null); setView("home"); }}>
          <LogOut size={14} /> Salir
        </button>
      </div>

      <div style={{ border: `1px solid ${GRAY2}`, borderRadius: 14, padding: 16, background: WHITE }}>
        <label style={{ fontSize: 13, fontWeight: 600, display: "block", marginBottom: 6 }}>Nombre de quien recibe <span style={{ color: GRAY3, fontWeight: 400 }}>(opcional, ayuda a reconocer la guía)</span></label>
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={120} placeholder="Ej: María Pérez" style={{ ...S.input, width: "100%", marginBottom: 12 }} />
        <input ref={inputRef} type="file" accept="image/*" capture="environment" multiple onChange={onFiles} style={{ display: "none" }} />
        <input ref={galeriaRef} type="file" accept="image/*" multiple onChange={onFiles} style={{ display: "none" }} />
        <button disabled={ocupado} onClick={() => inputRef.current?.click()}
          style={{ width: "100%", padding: "22px 12px", borderRadius: 14, border: "none", background: ocupado ? GRAY3 : RED, color: WHITE, fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: ocupado ? "default" : "pointer" }}>
          {ocupado ? <RefreshCw size={22} className="spin" /> : <Camera size={24} />}
          {ocupado ? `Subiendo ${cola.hechas + cola.fallidas + 1} de ${cola.total}…` : "Tomar foto de la guía"}
        </button>
        <button disabled={ocupado} onClick={() => galeriaRef.current?.click()}
          style={{ width: "100%", marginTop: 10, padding: "14px 12px", borderRadius: 14, border: `2px solid ${ocupado ? GRAY3 : BLACK}`, background: WHITE, color: ocupado ? GRAY3 : BLACK, fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: ocupado ? "default" : "pointer" }}>
          <ImageIcon size={20} /> Subir foto de la galería
        </button>
        <p style={{ fontSize: 12, color: GRAY3, margin: "10px 0 0", textAlign: "center" }}>
          Toma la foto con la guía completa y bien enfocada. Si tomaste fotos antes con la cámara del celular, usa «Subir foto de la galería» y elige varias a la vez.
        </p>
        {cola.total > 0 && !ocupado && (
          <div style={{ marginTop: 10, fontSize: 13, textAlign: "center", color: cola.fallidas ? "#b45309" : "#047857", fontWeight: 600 }}>
            {cola.fallidas ? `${cola.hechas} subida(s), ${cola.fallidas} con error. Vuelve a tomar esas fotos.` : `¡Listo! ${cola.hechas} foto(s) subida(s).`}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "22px 2px 8px" }}>
        <div style={{ fontWeight: 700 }}>Mis fotos (últimos 2 días)</div>
        <button onClick={cargar} style={{ background: "none", border: "none", cursor: "pointer", color: GRAY3, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}><RefreshCw size={13} /> Actualizar</button>
      </div>
      {cargando ? <div style={{ color: GRAY3, fontSize: 13, padding: 12 }}>Cargando…</div>
        : lista.length === 0 ? <div style={{ color: GRAY3, fontSize: 13, padding: 12, border: `1px dashed ${GRAY2}`, borderRadius: 10, textAlign: "center" }}>Todavía no has subido fotos.</div>
        : (
          <div style={{ display: "grid", gap: 8 }}>
            {lista.map((g) => {
              const e = ESTADOS[g.estado] || ESTADOS.recibida;
              const Ic = e.Icon;
              return (
                <div key={g.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", border: `1px solid ${GRAY2}`, borderRadius: 10, padding: "10px 12px", background: WHITE }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: e.color, fontWeight: 600, fontSize: 14 }}>
                    <Ic size={16} /> {e.txt}
                  </div>
                  <div style={{ fontSize: 12, color: GRAY3, textAlign: "right" }}>
                    {g.pedido_codigo ? <div style={{ color: BLACK, fontWeight: 700 }}>{g.pedido_codigo}</div> : null}
                    <div>{hora(g.created_at)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
