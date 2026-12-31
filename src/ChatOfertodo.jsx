// ChatOfertodo.jsx: asistente virtual de la página web (Sofi).
// Se instala con UNA línea al inicio de App.jsx:   import "./ChatOfertodo.jsx";
// En modo prueba solo aparece si abres la página con ?chat=sofi-prueba al final. (?chat=no lo quita de tu navegador)
// El modo, los topes de gasto y los textos se cambian en Supabase, sin volver a subir este archivo.
//
// Al tocar un producto del chat, este archivo avisa a la tienda con el evento "ofertodo:ver-producto" ({ id }).
// App.jsx lo recibe, lleva al cliente a la categoría del producto y abre su ventana para agregarlo al pedido.
// Si la tienda no responde al evento (por ejemplo, App.jsx viejo), se abre el enlace normal del producto.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const API = "https://esezhctdiucwovbvxmou.supabase.co/functions/v1/chat-web";
const SALUDO = "¡Hola! Soy Sofi, la asistente virtual de Ofertodo. ¿Qué andas buscando?";
const IDEAS = ["Perfumes para revender", "¿Cómo funciona el Flex Pack?", "¿Hacen envíos a mi provincia?", "Jeans de hombre por docena"];
const usd = (v) => "$" + Number(v).toFixed(2).replace(/\.00$/, "");
const leer = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
const guardar = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const sinMovimiento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

const CSS = `
.ofc,.ofc *{box-sizing:border-box}
.ofc{--tinta:#111;--gris:#6b6b6b;--linea:#E0E0E0;--suave:#F5F5F5;--rojo:#E31E24;--rojo-o:#B01519;--marca:#111;--marca-o:#2b2b2b;--verde:#1faa59;--curva:cubic-bezier(.22,.9,.3,1);
  font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.45;color:var(--tinta);-webkit-font-smoothing:antialiased}
:where(.ofc) button,:where(.ofc) textarea{font:inherit;color:inherit}
.ofc :focus-visible{outline:2px solid #1a6dff;outline-offset:2px}
.ofc .ofc-pie textarea:focus,.ofc .ofc-pie textarea:focus-visible{outline:none;box-shadow:none}

/* Botón para abrir */
.ofc-abrir{position:fixed;right:24px;bottom:calc(var(--ofc-b,24px) + var(--ofc-x,0px) + env(safe-area-inset-bottom));z-index:9000;display:flex;align-items:center;gap:10px;border:0;border-radius:100px;
  background:var(--marca);color:#fff;padding:14px 22px 14px 18px;font-weight:800;font-size:15px;cursor:pointer;
  box-shadow:0 8px 24px rgba(0,0,0,.28);animation:ofc-entra .6s var(--curva) .5s backwards;
  transition:transform .25s var(--curva),box-shadow .25s,opacity .25s,background .2s,bottom .55s var(--curva)}
.ofc-abrir:hover{background:var(--marca-o);transform:translateY(-3px);box-shadow:0 14px 30px rgba(0,0,0,.34)}
.ofc-abrir:active{transform:scale(.96)}
.ofc-abrir.ofc-oculto{opacity:0;transform:translateY(12px);pointer-events:none}
.ofc-ico{display:none;width:21px;height:21px}
.ofc-punto{position:relative;width:9px;height:9px;border-radius:50%;background:#fff;flex:none}
.ofc-punto::after{content:"";position:absolute;inset:0;border-radius:50%;background:#fff;animation:ofc-onda 2.4s ease-out infinite}

/* Ventana */
.ofc-panel{position:fixed;right:24px;bottom:calc(24px + var(--ofc-x,0px) + env(safe-area-inset-bottom));z-index:9001;width:392px;max-width:calc(100vw - 48px);
  height:min(640px,calc(100dvh - 48px - var(--ofc-x,0px)));transition:bottom .5s var(--curva),height .5s var(--curva);display:flex;flex-direction:column;background:#fff;border-radius:22px;overflow:hidden;
  box-shadow:0 0 0 1px rgba(0,0,0,.05),0 24px 60px rgba(0,0,0,.22);transform-origin:100% 100%;animation:ofc-abre .38s var(--curva) backwards}
.ofc-panel.ofc-sale{animation:ofc-cierra .24s ease-in both}
.ofc-top{display:flex;align-items:center;gap:12px;padding:16px 16px 14px 18px;border-bottom:1px solid var(--linea);background:#fff}
.ofc-av{position:relative;width:38px;height:38px;border-radius:50%;background:var(--marca);color:#fff;display:grid;place-items:center;font-weight:700;font-size:16px;flex:none}
.ofc-av i{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;background:var(--verde);border:2px solid #fff}
.ofc-top b{display:block;font-size:16px;line-height:1.2;font-weight:800}
.ofc-top small{display:block;font-size:12px;color:var(--gris);margin-top:1px}
.ofc-x{margin-left:auto;width:36px;height:36px;border:0;border-radius:50%;background:transparent;cursor:pointer;display:grid;place-items:center;transition:background .2s,transform .3s var(--curva)}
.ofc-x:hover{background:var(--suave);transform:rotate(90deg)}
.ofc-x svg{width:16px;height:16px}

/* Conversación */
.ofc-lista{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:18px 16px 8px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:#d6d6d3 transparent}
.ofc-m{max-width:84%;padding:10px 14px;white-space:pre-wrap;overflow-wrap:anywhere}
.ofc-bot{align-self:flex-start;background:var(--suave);border-radius:6px 18px 18px 18px}
.ofc-yo{align-self:flex-end;background:var(--marca);color:#fff;border-radius:18px 6px 18px 18px}
.ofc-nuevo.ofc-bot{animation:ofc-sube .4s var(--curva) backwards}
.ofc-nuevo.ofc-yo{animation:ofc-derecha .35s var(--curva) backwards}
.ofc-escribe{display:flex;gap:5px;align-items:center;height:40px;padding:0 16px}
.ofc-escribe span{width:7px;height:7px;border-radius:50%;background:#9b9b97;animation:ofc-salto 1.1s ease-in-out infinite}
.ofc-escribe span:nth-child(2){animation-delay:.15s}.ofc-escribe span:nth-child(3){animation-delay:.3s}

/* Productos */
.ofc-p{position:relative;display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:#fff;border:1px solid var(--linea);border-radius:16px;padding:10px 12px 10px 10px;
  text-decoration:none;color:var(--tinta);cursor:pointer;font:inherit;
  transition:transform .3s var(--curva),box-shadow .3s,border-color .2s}
.ofc-p.ofc-nuevo{animation:ofc-sube .45s var(--curva) backwards}
.ofc-p:hover{transform:translateY(-2px);border-color:var(--marca);box-shadow:0 10px 24px rgba(0,0,0,.1)}
.ofc-p:active{transform:scale(.98)}
.ofc-foto{width:64px;height:64px;border-radius:12px;background:var(--suave);overflow:hidden;flex:none;display:grid;place-items:center}
.ofc-foto img{width:100%;height:100%;object-fit:contain;transition:transform .45s var(--curva)}
.ofc-p:hover .ofc-foto img{transform:scale(1.08)}
.ofc-info{min-width:0;flex:1}
.ofc-info strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13.5px;line-height:1.3;font-weight:700}
.ofc-precios{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:5px;font-size:12px;color:var(--gris)}
.ofc-precios b{color:var(--tinta);font-weight:800}.ofc-precios s{color:#9b9b97}.ofc-precios em{font-style:normal;font-weight:800;color:var(--rojo-o)}
.ofc-ir{width:30px;height:30px;border-radius:50%;background:var(--suave);display:grid;place-items:center;flex:none;transition:background .25s,color .25s,transform .3s var(--curva)}
.ofc-ir svg{width:14px;height:14px}
.ofc-p:hover .ofc-ir{background:var(--marca);color:#fff;transform:translateX(3px)}
.ofc-p.ofc-abriendo{pointer-events:none;animation:ofc-late .7s ease-in-out infinite}
.ofc-p.ofc-abriendo .ofc-ir{background:var(--marca);color:#fff}
.ofc-p.ofc-abriendo .ofc-ir svg{display:none}
.ofc-p.ofc-abriendo .ofc-ir::after{content:"";width:13px;height:13px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;animation:ofc-gira .7s linear infinite}

.ofc-wa{align-self:flex-start;display:inline-flex;align-items:center;gap:8px;background:#138A44;color:#fff;text-decoration:none;font-weight:800;font-size:14px;padding:11px 18px;border-radius:100px;
  transition:transform .25s var(--curva),box-shadow .25s}
.ofc-wa.ofc-nuevo{animation:ofc-sube .45s var(--curva) .1s backwards}
.ofc-wa:hover{transform:translateY(-2px);box-shadow:0 8px 18px rgba(19,138,68,.35)}
.ofc-wa:active{transform:scale(.96)}

.ofc-ideas{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.ofc-ideas button{border:1.5px solid var(--marca);color:var(--marca);background:#fff;border-radius:100px;padding:9px 14px;font-size:13.5px;font-weight:700;cursor:pointer;animation:ofc-sube .5s var(--curva) backwards;
  transition:transform .25s var(--curva),background .2s,color .2s,border-color .2s}
.ofc-ideas button:hover{background:var(--marca);color:#fff;transform:translateY(-2px)}
.ofc-ideas button:active{transform:scale(.96)}

/* Escribir */
.ofc-pie{display:flex;align-items:flex-end;gap:8px;margin:8px 14px 6px;padding:6px 6px 6px 16px;border:1.5px solid var(--linea);border-radius:24px;background:#fff;transition:border-color .2s,box-shadow .25s}
.ofc-pie:focus-within{border-color:var(--marca);box-shadow:0 0 0 4px rgba(0,0,0,.06)}
.ofc-pie textarea{flex:1;resize:none;border:0;outline:0;background:transparent;height:30px;max-height:110px;padding:5px 0;font-size:16px;line-height:1.35}
.ofc-pie textarea::placeholder{color:#9b9b97}
.ofc-env{width:38px;height:38px;border:0;border-radius:50%;background:#e9e9e6;color:#9b9b97;display:grid;place-items:center;cursor:default;flex:none;
  transition:background .25s,color .25s,transform .25s var(--curva)}
.ofc-env svg{width:17px;height:17px;transition:transform .3s var(--curva)}
.ofc-env.ofc-lista-env{background:var(--marca);color:#fff;cursor:pointer}
.ofc-env.ofc-lista-env:hover{background:var(--marca-o)}
.ofc-env.ofc-lista-env:hover svg{transform:translateY(-2px)}
.ofc-env.ofc-lista-env:active{transform:scale(.88)}
.ofc-nota{font-size:11px;color:#8a8a86;text-align:center;padding:0 16px 12px}

@keyframes ofc-entra{from{opacity:0;transform:translateY(16px) scale(.94)}to{opacity:1;transform:none}}
@keyframes ofc-abre{from{opacity:0;transform:translateY(14px) scale(.9)}to{opacity:1;transform:none}}
@keyframes ofc-cierra{to{opacity:0;transform:translateY(12px) scale(.92)}}
@keyframes ofc-sube{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ofc-derecha{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
@keyframes ofc-salto{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}
@keyframes ofc-onda{from{opacity:.55;transform:scale(1)}to{opacity:0;transform:scale(2.8)}}
@keyframes ofc-late{0%,100%{opacity:1}50%{opacity:.6}}
@keyframes ofc-gira{to{transform:rotate(360deg)}}

@media (max-width:520px){
  /* En el celular la ventana es chica y flota sobre la tienda: el cliente sigue viendo y tocando la página de arriba */
  .ofc-panel{left:12px;right:12px;width:auto;max-width:none;border-radius:20px;
    bottom:calc(12px + var(--ofc-x,0px) + var(--ofc-kb,0px) + env(safe-area-inset-bottom));
    height:min(480px,max(300px,calc(var(--ofc-vh,100dvh) * .62)),calc(var(--ofc-vh,100dvh) - 24px - var(--ofc-x,0px)))}
  .ofc-top{padding:11px 10px 10px 14px}
  .ofc-av{width:34px;height:34px;font-size:15px}
  .ofc-lista{padding:14px 12px 6px}
  .ofc-pie{margin:6px 10px 4px}
  .ofc-nota{padding:0 14px 9px}
  /* Botón chico y redondo (solo el ícono), pegado abajo a la derecha: no estorba el dedo al hacer scroll */
  .ofc-abrir{--ofc-b:12px;right:12px;width:44px;height:44px;padding:0;justify-content:center;gap:0;font-size:0;box-shadow:0 6px 16px rgba(0,0,0,.26)}
  .ofc-abrir .ofc-txt,.ofc-abrir .ofc-punto{display:none}
  .ofc-abrir .ofc-ico{display:block}
  body.oft-scrolling .ofc-abrir:not(.ofc-oculto){opacity:.38}
}
@media (prefers-reduced-motion:reduce){
  .ofc *,.ofc *::before,.ofc *::after{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;

const IcoX = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>;
const IcoEnviar = () => <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 16V4M4.5 9.5L10 4l5.5 5.5" /></svg>;
const IcoIr = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>;
const IcoWa = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 01-12.4 7.4L3 20.5l1.7-5.3A8.4 8.4 0 1121 11.5z" /></svg>;

function Chat({ prueba, clave }) {
  const previo = leer(sessionStorage, "ofc-chat");
  const [abierto, setAbierto] = useState(false);
  const [sale, setSale] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [subir, setSubir] = useState(0);   // cuánto sube el botón para no tapar el botón «Ver pedido» de la tienda
  const [msgs, setMsgs] = useState(previo?.msgs || [{ de: "bot", t: SALUDO }]);
  const [sesion, setSesion] = useState(previo?.sesion || null);
  const [texto, setTexto] = useState("");
  const [espera, setEspera] = useState(false);
  const [abriendo, setAbriendo] = useState(null);
  const lista = useRef(null), campo = useRef(null), boton = useRef(null), yaAbrio = useRef(false), abiertoRef = useRef(false), cerrarRef = useRef(null);
  abiertoRef.current = abierto;

  // Se guarda la conversación de esta visita (sin la marca de "recién llegado", que solo sirve para animar)
  useEffect(() => { guardar(sessionStorage, "ofc-chat", { msgs: msgs.slice(-40).map(({ n, ...m }) => m), sesion }); }, [msgs, sesion]);
  useEffect(() => {
    const el = lista.current; if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: sinMovimiento() || !abierto ? "auto" : "smooth" });
  }, [msgs, espera, abierto]);
  // En computadora el cursor queda listo para escribir; en celular no, para que el teclado no tape la ventana sin que el cliente lo pida
  useEffect(() => { if (abierto) { yaAbrio.current = true; if (window.innerWidth > 520) campo.current?.focus({ preventScroll: true }); } else if (yaAbrio.current) boton.current?.focus({ preventScroll: true }); }, [abierto]);
  // Con el teclado del celular abierto, la ventana se acomoda al espacio que queda visible
  useEffect(() => {
    const vv = window.visualViewport, el = document.getElementById("ofc-raiz");
    if (!abierto || !vv || !el) return;
    const act = () => {
      el.style.setProperty("--ofc-vh", vv.height + "px");
      el.style.setProperty("--ofc-kb", Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + "px");
    };
    act(); vv.addEventListener("resize", act); vv.addEventListener("scroll", act);
    return () => { vv.removeEventListener("resize", act); vv.removeEventListener("scroll", act); el.style.removeProperty("--ofc-vh"); el.style.removeProperty("--ofc-kb"); };
  }, [abierto]);

  // El botón se esconde mientras la tienda muestra una ventana de producto. Y sube cuando aparece el botón flotante «Ver pedido»
  // o el aviso «Agregado al pedido» (el de las sugerencias), para no taparlos; cuando se van, baja a su lugar.
  useEffect(() => {
    const revisar = () => {
      // Con una ventana de la tienda abierta (producto, carrito, etc.) o dentro de un producto, el chat desaparece
      const ventana = !!document.querySelector(".oft-overlay") || /^\/producto\/\d+/.test(location.pathname);
      setOculto(ventana);
      if (ventana && abiertoRef.current) cerrarRef.current?.();
      const base = window.innerWidth <= 520 ? 12 : 24;
      let e = 0;
      const c = document.querySelector("[data-oft-carrito]");
      if (c) e = Math.max(e, (parseFloat(getComputedStyle(c).bottom) || 24) + c.offsetHeight + 12 - base);
      const av = document.querySelector(".oft-agregado-in");   // el aviso queda pegado al borde de abajo de la pantalla
      if (av) {
        // solo sube si el aviso llega hasta donde está el botón (en computadora el aviso va centrado y no lo toca)
        const ancho = abiertoRef.current ? 392 : 170;
        if (av.getBoundingClientRect().right > window.innerWidth - base - ancho) e = Math.max(e, av.offsetHeight + 12 - base);
      }
      e = Math.max(0, Math.round(e));
      setSubir((p) => (p === e ? p : e));
    };
    revisar();
    const id = setInterval(revisar, 200);
    return () => clearInterval(id);
  }, []);

  // En el celular, mientras el cliente hace scroll el botón se atenúa (y el de «Ver pedido» también) para no estorbar
  useEffect(() => {
    let t = 0;
    const alScroll = () => {
      if (window.innerWidth > 520) return;
      document.body.classList.add("oft-scrolling");
      clearTimeout(t);
      t = setTimeout(() => document.body.classList.remove("oft-scrolling"), 650);
    };
    window.addEventListener("scroll", alScroll, { passive: true });
    return () => { window.removeEventListener("scroll", alScroll); clearTimeout(t); document.body.classList.remove("oft-scrolling"); };
  }, []);

  const cerrar = () => {
    if (!abierto || sale) return;
    if (sinMovimiento()) { setAbierto(false); return; }
    setSale(true);
    setTimeout(() => { setAbierto(false); setSale(false); }, 230);
  };

  cerrarRef.current = cerrar;

  const ajustarCampo = (el) => { if (!el) return; el.style.height = "30px"; el.style.height = Math.min(el.scrollHeight, 110) + "px"; };

  const enviar = async (t) => {
    const m = (t ?? texto).trim();
    if (!m || espera) return;
    setTexto(""); if (campo.current) campo.current.style.height = "30px";
    setEspera(true); setMsgs((a) => [...a, { de: "yo", t: m, n: true }]);
    let r;
    try {
      const resp = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensaje: m, sesion, clave, pagina: location.pathname }) });
      r = await resp.json();
    } catch { r = { respuesta: "No pude conectarme. Revisa tu internet e intenta de nuevo.", productos: [] }; }
    if (r.sesion) setSesion(r.sesion);
    setMsgs((a) => [...a, { de: "bot", t: r.respuesta || r.error || "Intenta de nuevo, por favor.", p: r.productos || [], wa: r.whatsapp || null, n: true }]);
    setEspera(false);
  };

  // Tocar un producto: la tienda lo lleva a su categoría y abre su ventana para agregarlo al pedido
  const verProducto = (e, p) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // abrir en pestaña nueva sigue funcionando
    e.preventDefault();
    const d = { id: p.id, handled: false };
    window.dispatchEvent(new CustomEvent("ofertodo:ver-producto", { detail: d }));
    if (!d.handled) { location.href = p.enlace; return; }
    setAbriendo(p.id);
    setTimeout(() => { cerrar(); setAbriendo(null); }, 420);
  };

  if (!abierto) return (
    <button ref={boton} style={{ "--ofc-x": subir + "px" }} className={"ofc-abrir" + (oculto ? " ofc-oculto" : "")} onClick={() => setAbierto(true)} aria-label="Abrir el chat con Sofi" tabIndex={oculto ? -1 : 0}>
      <span className="ofc-punto" aria-hidden="true" /><span className="ofc-txt">¿Te ayudo?</span>
      <svg className="ofc-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-8.9 8.4 9 9 0 0 1-3.6-.8L3 21l1.9-5.2A8.3 8.3 0 0 1 3.7 11.5 8.5 8.5 0 0 1 12.2 3 8.4 8.4 0 0 1 21 11.5z"/></svg>
    </button>
  );
  return (
    <section style={{ "--ofc-x": subir + "px" }} className={"ofc-panel" + (sale ? " ofc-sale" : "")} role="dialog" aria-label="Chat con la asistente virtual de Ofertodo" onKeyDown={(e) => e.key === "Escape" && cerrar()}>
      <header className="ofc-top">
        <div className="ofc-av" aria-hidden="true">S<i /></div>
        <div><b>Sofi</b><small>Asistente de Ofertodo{prueba ? " · prueba" : ""}</small></div>
        <button className="ofc-x" aria-label="Cerrar chat" onClick={cerrar}><IcoX /></button>
      </header>
      <div className="ofc-lista" ref={lista} aria-live="polite">
        {msgs.map((m, i) => (
          <React.Fragment key={i}>
            <div className={"ofc-m " + (m.de === "yo" ? "ofc-yo" : "ofc-bot") + (m.n ? " ofc-nuevo" : "")}>{m.t}</div>
            {(m.p || []).map((p, k) => (
              <a key={p.id} className={"ofc-p" + (m.n ? " ofc-nuevo" : "") + (abriendo === p.id ? " ofc-abriendo" : "")} style={m.n ? { animationDelay: 120 + k * 90 + "ms" } : undefined}
                href={p.enlace} onClick={(e) => verProducto(e, p)} aria-label={"Ver " + p.nombre}>
                <span className="ofc-foto">{p.imagen && <img src={p.imagen} alt="" loading="lazy" />}</span>
                <span className="ofc-info"><strong>{p.nombre}</strong>
                  <span className="ofc-precios">
                    {p.precios.length
                      ? p.precios.slice(0, 3).map((x) => <span key={x.nombre}>{x.nombre} {x.oferta ? <><s>{usd(x.precio)}</s> <em>{usd(x.oferta)}</em></> : <b>{usd(x.precio)}</b>}</span>)
                      : <span>{p.existencia}</span>}
                  </span>
                </span>
                <span className="ofc-ir" aria-hidden="true"><IcoIr /></span>
              </a>
            ))}
            {m.wa && <a className={"ofc-wa" + (m.n ? " ofc-nuevo" : "")} href={m.wa} target="_blank" rel="noopener"><IcoWa />Seguir por WhatsApp</a>}
          </React.Fragment>
        ))}
        {msgs.length === 1 && <div className="ofc-ideas">{IDEAS.map((t, i) => <button key={t} style={{ animationDelay: 250 + i * 80 + "ms" }} onClick={() => enviar(t)}>{t}</button>)}</div>}
        {espera && <div className="ofc-m ofc-bot ofc-escribe ofc-nuevo" role="status" aria-label="Sofi está escribiendo"><span /><span /><span /></div>}
      </div>
      <form className="ofc-pie" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <textarea ref={campo} aria-label="Escribe tu mensaje" placeholder="Escribe tu mensaje" rows={1} maxLength={700} value={texto}
          onChange={(e) => { setTexto(e.target.value); ajustarCampo(e.target); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
        <button className={"ofc-env" + (!espera && texto.trim() ? " ofc-lista-env" : "")} disabled={espera || !texto.trim()} aria-label="Enviar mensaje"><IcoEnviar /></button>
      </form>
      <div className="ofc-nota">Respuestas con inteligencia artificial. No compartas datos de tarjeta ni contraseñas.</div>
    </section>
  );
}

async function montar() {
  if (typeof document === "undefined" || document.getElementById("ofc-raiz")) return;
  const q = new URLSearchParams(location.search).get("chat");
  if (q) guardar(localStorage, "ofc-clave", q === "no" ? null : q);
  const clave = leer(localStorage, "ofc-clave");
  let estado;
  try { estado = await (await fetch(API + (clave ? "?clave=" + encodeURIComponent(clave) : ""))).json(); } catch { return; }
  if (!estado?.visible) return;
  if (document.getElementById("ofc-raiz")) return;
  const estilo = document.createElement("style"); estilo.textContent = CSS; document.head.appendChild(estilo);
  const raiz = document.createElement("div"); raiz.id = "ofc-raiz"; raiz.className = "ofc"; document.body.appendChild(raiz);
  createRoot(raiz).render(<Chat prueba={estado.prueba} clave={clave} />);
}
montar();
