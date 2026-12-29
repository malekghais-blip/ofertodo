import { useState, useEffect, useRef, useCallback } from "react";
import { Camera, CheckCircle2, Clock, AlertTriangle, RefreshCw, LogOut, Truck, Image as ImageIcon, ScanLine, Package } from "lucide-react";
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

// ── Lector de códigos con la cámara (igual que el del empacador): usa el del navegador y, si no lo tiene, uno de respaldo ──
let _zxingCargando = null;
function cargarZxing() {
  if (typeof window === "undefined") return Promise.reject(new Error("sin ventana"));
  if (window.ZXing && window.ZXing.BrowserMultiFormatReader) return Promise.resolve(window.ZXing);
  if (_zxingCargando) return _zxingCargando;
  _zxingCargando = new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
    sc.async = true;
    sc.onload = () => (window.ZXing && window.ZXing.BrowserMultiFormatReader ? resolve(window.ZXing) : (_zxingCargando = null, reject(new Error("lector incompleto"))));
    sc.onerror = () => { _zxingCargando = null; reject(new Error("no se pudo descargar el lector")); };
    document.head.appendChild(sc);
  });
  return _zxingCargando;
}

const AVISO_ESTILO = {
  ok: { bg: "#D4EDDA", c: "#155724", marca: "✔" },
  info: { bg: "#E0ECFF", c: "#1D4ED8", marca: "ℹ" },
  alerta: { bg: "#F8D7DA", c: "#721C24", marca: "✖" },
  aviso: { bg: "#FFF3CD", c: "#856404", marca: "!" },
};

export default function MensajeroView() {
  const { user, setUser, setView, showToast } = useApp();
  const [nota, setNota] = useState("");
  const [cola, setCola] = useState({ total: 0, hechas: 0, fallidas: 0 });
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const inputRef = useRef(null);
  const galeriaRef = useRef(null);

  // ── Paquetes: el mensajero escanea cada paquete que recibe del empacador ──
  const [vista, setVista] = useState("paquetes");     // paquetes | guias
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState(null);
  const [camOn, setCamOn] = useState(false);
  const [errorCam, setErrorCam] = useState("");
  const [flashCam, setFlashCam] = useState("");
  const [resumen, setResumen] = useState({ recibidos: [], por_recibir: [] });
  const textoRef = useRef(null);
  const videoRef = useRef(null);
  const colaRef = useRef([]);
  const ocupadoColaRef = useRef(false);
  const autoRef = useRef({ ult: 0, rapido: true, timer: null, len: 0 });
  const audioRef = useRef(null);

  const pitar = (tipo) => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioRef.current) audioRef.current = new AC();
      const ac = audioRef.current;
      const nota = (f, ini, dur, vol = 0.25) => {
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = "square"; o.frequency.value = f; g.gain.value = vol;
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + ini); o.stop(ac.currentTime + ini + dur);
      };
      if (tipo === "ok") nota(1100, 0, 0.12);
      else if (tipo === "repetido") { nota(700, 0, 0.1); nota(700, 0.16, 0.1); }
      else { nota(220, 0, 0.35, 0.35); nota(180, 0.4, 0.35, 0.35); }
    } catch (_e) { /* el sonido es solo una ayuda */ }
  };

  const cargarResumen = useCallback(async () => {
    try {
      const d = await rpc("mensajero_resumen_hoy");
      if (d && typeof d === "object") setResumen({ recibidos: d.recibidos || [], por_recibir: d.por_recibir || [] });
    } catch { /* se queda con lo que hay */ }
  }, []);
  useEffect(() => {
    cargarResumen();
    const t = setInterval(cargarResumen, 20000);
    return () => clearInterval(t);
  }, [cargarResumen]);

  const escanearUno = async (crudo) => {
    const cod = String(crudo || "").trim();
    if (!cod) return;
    try {
      const r = await rpc("mensajero_escanear", { p_codigo: cod });
      const caja = r.caja && r.cajas_total ? ` · CAJA ${r.caja}/${r.cajas_total}` : "";
      if (r.resultado === "ok") {
        pitar("ok");
        const extra = Array.isArray(r.tambien) && r.tambien.length ? `También recibido (misma caja): ${r.tambien.join(", ")}` : "";
        const falta = r.faltan_cajas > 0 ? `Faltan ${r.faltan_cajas} caja(s) de este pedido.` : "";
        setAviso({ tipo: "ok", titulo: `${r.pedido_codigo}${caja}`, detalle: [falta || "Recibido", extra].filter(Boolean).join(" · ") });
      } else if (r.resultado === "repetido") {
        pitar("repetido");
        setAviso({ tipo: "info", titulo: `${r.pedido_codigo}${caja}`, detalle: r.detalle || "Ya lo habías escaneado." });
      } else if (r.resultado === "no_verificado") {
        pitar("error");
        setAviso({ tipo: "alerta", titulo: `NO VERIFICADO: ${r.pedido_codigo}${caja}`, detalle: r.detalle });
      } else {
        pitar("error");
        setAviso({ tipo: r.resultado === "retiro" ? "aviso" : "alerta", titulo: `${r.resultado === "retiro" ? "RETIRO EN LOCAL" : "NO ENCONTRADO"}: ${r.pedido_codigo || cod}`, detalle: r.detalle });
      }
      cargarResumen();
    } catch (e) {
      pitar("error");
      setAviso({ tipo: "alerta", titulo: "No se pudo registrar el paquete", detalle: `${cod}: revisa la conexión y vuelve a escanear.` });
    }
  };
  const procesarCola = async () => {
    if (ocupadoColaRef.current) return;
    ocupadoColaRef.current = true;
    try { while (colaRef.current.length) await escanearUno(colaRef.current.shift()); }
    finally { ocupadoColaRef.current = false; }
  };
  const enviarCodigo = (valor) => {
    clearTimeout(autoRef.current.timer);
    const t = String(valor !== undefined ? valor : (textoRef.current ? textoRef.current.value : texto)).trim();
    setTexto("");
    autoRef.current.rapido = true; autoRef.current.ult = 0; autoRef.current.len = 0;
    if (t) { colaRef.current.push(t); procesarCola(); }
    textoRef.current?.focus();
  };
  // Una pistola (o un pegado) escribe el código completo en una ráfaga: se envía solo. Lo escrito a mano necesita Enter.
  const alEscribir = (e) => {
    const v = e.target.value; const t = Date.now(); const a = autoRef.current;
    clearTimeout(a.timer);
    const gap = t - a.ult; a.ult = t;
    if (v.length <= 1) a.rapido = true;
    else if (gap >= 80 && v.length - a.len <= 1) a.rapido = false;
    a.len = v.length;
    setTexto(v);
    if (a.rapido && /^[A-Za-z0-9-]{5,40}$/.test(v.trim())) a.timer = setTimeout(() => { if (textoRef.current && textoRef.current.value === v) enviarCodigo(v); }, 160);
  };

  useEffect(() => {
    if (!camOn || vista !== "paquetes") return undefined;
    let parar = false, stream = null, timer = null, lector = null, ultCod = "", ultT = 0;
    const leido = (cod) => {
      if (!cod || parar) return;
      const c = String(cod).trim(); const ahora = Date.now();
      const mismo = c === ultCod; const hace = ahora - ultT;
      ultCod = c; ultT = ahora;
      if (mismo && hace < 2500) return;   // el mismo código sigue enfrente: no es una lectura nueva
      try { if (navigator.vibrate) navigator.vibrate(60); } catch { /* no todos vibran */ }
      setFlashCam(c); setTimeout(() => setFlashCam(f => (f === c ? "" : f)), 1200);
      colaRef.current.push(c); procesarCola();
    };
    const fallar = (e) => {
      if (parar) return;
      setCamOn(false);
      const nombre = e && e.name;
      setErrorCam(nombre === "NotAllowedError" || nombre === "SecurityError"
        ? "El navegador no dio permiso a la cámara. Toca el candado de la barra de direcciones, permite la cámara y vuelve a intentar."
        : nombre === "NotFoundError" || nombre === "OverconstrainedError" ? "Este equipo no tiene una cámara disponible."
        : (e && /lector|descargar/.test(String(e.message))) ? "No se pudo cargar el lector de códigos. Revisa tu conexión a internet."
        : "No se pudo abrir la cámara.");
    };
    (async () => {
      try {
        let det = null;
        if (typeof window !== "undefined" && "BarcodeDetector" in window) { try { det = new window.BarcodeDetector({ formats: ["code_128"] }); } catch { det = null; } }
        const v = videoRef.current; if (!v) return;
        const pedirCamara = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (det) {
          stream = await pedirCamara();
          if (parar) { stream.getTracks().forEach(t => t.stop()); return; }
          v.srcObject = stream; await v.play();
          timer = setInterval(async () => {
            if (parar || v.readyState < 2) return;
            try { const r = await det.detect(v); if (r && r[0] && r[0].rawValue) leido(r[0].rawValue); } catch { /* un cuadro sin código */ }
          }, 300);
        } else {
          const Z = await cargarZxing();
          if (parar) return;
          const hints = new Map();
          hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.CODE_128]);
          hints.set(Z.DecodeHintType.TRY_HARDER, true);
          lector = new Z.MultiFormatReader(); lector.setHints(hints);
          stream = await pedirCamara();
          if (parar) { stream.getTracks().forEach(t => t.stop()); return; }
          v.srcObject = stream; await v.play();
          const lienzo = document.createElement("canvas");
          timer = setInterval(() => {
            if (parar || v.readyState < 2 || !v.videoWidth) return;
            try {
              lienzo.width = v.videoWidth; lienzo.height = v.videoHeight;
              lienzo.getContext("2d", { willReadFrequently: true }).drawImage(v, 0, 0);
              const res = lector.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(lienzo))));
              if (res) leido(res.getText());
            } catch { /* un cuadro sin código */ }
          }, 250);
        }
      } catch (e) { fallar(e); }
    })();
    return () => { parar = true; if (timer) clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); lector = null; };
    // eslint-disable-next-line
  }, [camOn, vista]);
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

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {[["paquetes", "Paquetes", Package], ["guias", "Guías", Camera]].map(([k, l, Ic]) => (
          <button key={k} onClick={() => { setVista(k); if (k !== "paquetes") setCamOn(false); }}
            style={{ flex: 1, padding: "12px 10px", borderRadius: 12, border: `2px solid ${vista === k ? RED : GRAY2}`, background: vista === k ? "#FFF5F5" : WHITE, color: vista === k ? RED : BLACK, fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer" }}>
            <Ic size={18} /> {l}
          </button>
        ))}
      </div>

      {vista === "paquetes" && (() => {
        const recibidos = resumen.recibidos.filter(r => r.resultado !== "repetido" && r.resultado !== "no_encontrado" && r.resultado !== "retiro");
        const porRecibir = resumen.por_recibir;
        const av = aviso ? AVISO_ESTILO[aviso.tipo] : null;
        return (
          <div>
            <div style={{ border: `1px solid ${GRAY2}`, borderRadius: 14, padding: 16, background: WHITE }}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}><ScanLine size={18} color={RED} /> Recibir paquetes</div>
              <p style={{ fontSize: 12.5, color: GRAY3, margin: "0 0 10px" }}>Escanea el código de barras de cada paquete que te entrega el empacador. Así queda registrado quién lo empacó y quién se lo llevó.</p>
              <div style={{ display: "flex", gap: 8 }}>
                <input ref={textoRef} value={texto} onChange={alEscribir} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enviarCodigo(); } }}
                  placeholder="Escanea con la pistola o escribe el código" autoComplete="off" autoCapitalize="characters" style={{ ...S.input, marginBottom: 0, flex: 1 }} aria-label="Código del paquete" />
                <button onClick={() => enviarCodigo()} style={{ ...S.btnBlack, padding: "10px 16px" }}>Verificar</button>
              </div>
              <button onClick={() => { setErrorCam(""); setFlashCam(""); setCamOn(v => !v); }} aria-pressed={camOn}
                style={{ width: "100%", marginTop: 10, padding: "16px 12px", borderRadius: 14, border: `2px solid ${camOn ? RED : BLACK}`, background: camOn ? RED : WHITE, color: camOn ? WHITE : BLACK, fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer" }}>
                <Camera size={20} /> {camOn ? "Apagar la cámara" : "Escanear con la cámara"}
              </button>
              {camOn && (
                <div style={{ position: "relative", marginTop: 10 }}>
                  <video ref={videoRef} playsInline muted style={{ display: "block", width: "100%", maxHeight: 280, borderRadius: 12, background: "#000", objectFit: "cover" }} />
                  <div aria-hidden="true" style={{ position: "absolute", left: "8%", right: "8%", top: "50%", height: 2, background: "rgba(237,28,36,0.85)", boxShadow: "0 0 6px rgba(237,28,36,0.8)" }} />
                  {flashCam && (
                    <div role="status" aria-live="assertive" style={{ position: "absolute", inset: 0, borderRadius: 12, background: "rgba(21,87,36,0.82)", border: "4px solid #4ADE80", color: WHITE, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
                      <CheckCircle2 size={40} />
                      <div style={{ fontWeight: 900, fontSize: 20 }}>¡Código leído!</div>
                      <div style={{ fontSize: 13, wordBreak: "break-all" }}>{flashCam}</div>
                    </div>
                  )}
                </div>
              )}
              {errorCam && <div role="alert" style={{ marginTop: 10, background: "#F8D7DA", color: "#721C24", borderRadius: 10, padding: "10px 14px", fontSize: 13.5, fontWeight: 700 }}>{errorCam}</div>}
              {aviso && av && (
                <div role="status" style={{ marginTop: 12, background: av.bg, color: av.c, borderRadius: 14, padding: "14px 16px" }}>
                  <div style={{ fontSize: 20, fontWeight: 900, lineHeight: 1.2 }}>{av.marca} {aviso.titulo}</div>
                  {aviso.detalle && <div style={{ fontSize: 14, marginTop: 4 }}>{aviso.detalle}</div>}
                </div>
              )}
            </div>

            <div style={{ margin: "18px 2px 6px", fontWeight: 700 }}>Falta recibir del empacador ({porRecibir.length})</div>
            {porRecibir.length === 0 ? (
              <div style={{ color: GRAY3, fontSize: 13, padding: 10, border: `1px dashed ${GRAY2}`, borderRadius: 10, textAlign: "center" }}>No hay paquetes pendientes de recibir.</div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {porRecibir.map(x => (
                  <span key={x.codigo} style={{ background: "#FFF3CD", color: "#856404", fontWeight: 800, fontSize: 12.5, padding: "4px 10px", borderRadius: 8 }}>{x.codigo}{x.cajas_pendientes > 1 ? ` (${x.cajas_pendientes} cajas)` : ""}</span>
                ))}
              </div>
            )}

            <div style={{ margin: "18px 2px 6px", fontWeight: 700 }}>Recibidos hoy ({recibidos.length})</div>
            {recibidos.length === 0 ? (
              <div style={{ color: GRAY3, fontSize: 13, padding: 10, border: `1px dashed ${GRAY2}`, borderRadius: 10, textAlign: "center" }}>Todavía no has escaneado paquetes hoy.</div>
            ) : (
              <div style={{ display: "grid", gap: 6 }}>
                {recibidos.map(r => (
                  <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: `1px solid ${GRAY2}`, borderRadius: 10, padding: "8px 12px", background: WHITE, fontSize: 14 }}>
                    <div><b>{r.codigo}</b>{r.caja && r.cajas_total ? <span style={{ color: GRAY3 }}> · caja {r.caja}/{r.cajas_total}</span> : null}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: r.resultado === "ok" ? "#155724" : "#721C24" }}>{r.resultado === "ok" ? "Recibido" : "El empacador no lo verificó"}{" · "}{hora(r.created_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {vista === "guias" && (
        <>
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
        </>
      )}
    </div>
  );
}
