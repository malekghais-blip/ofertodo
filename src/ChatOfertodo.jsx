// ChatOfertodo.jsx: asistente virtual de la página web.
// Se instala con UNA línea al inicio de App.jsx:   import "./ChatOfertodo.jsx";
// En modo prueba solo aparece si abres la página con ?chat=sofi-prueba al final. (?chat=no lo quita de tu navegador)
// El modo, los topes de gasto y los textos se cambian en Supabase, sin volver a subir este archivo.
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const API = "https://esezhctdiucwovbvxmou.supabase.co/functions/v1/chat-web";
const SALUDO = "¡Hola! Soy Sofi, la asistente virtual de Ofertodo. ¿Qué andas buscando?";
const IDEAS = ["Perfumes para revender", "¿Cómo funciona el Flex Pack?", "¿Hacen envíos a mi provincia?", "Jeans de hombre por docena"];
const usd = (v) => "$" + Number(v).toFixed(2).replace(/\.00$/, "");
const leer = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
const guardar = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

const CSS = `
.ofc,.ofc *{box-sizing:border-box}
.ofc{font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.45;color:#111}
.ofc button,.ofc textarea{font:inherit}
.ofc-abrir{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:9000;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:#ED1C24;color:#fff;padding:13px 18px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.25)}
.ofc-panel{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:9001;width:380px;max-width:calc(100vw - 36px);height:min(620px,calc(100dvh - 36px));display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.ofc-top{display:flex;align-items:center;gap:10px;background:#ED1C24;color:#fff;padding:12px 14px}
.ofc-top b{display:block;font-size:16px}.ofc-top small{font-size:12px}
.ofc-top button{margin-left:auto;width:40px;height:40px;border:0;border-radius:8px;background:transparent;color:#fff;font-size:24px;line-height:1;cursor:pointer}
.ofc-lista{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:14px;background:#f5f4f2;display:flex;flex-direction:column;gap:10px}
.ofc-m{max-width:86%;padding:10px 13px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.ofc-bot{align-self:flex-start;background:#fff;border:1px solid #e5e3df}
.ofc-yo{align-self:flex-end;background:#111;color:#fff}
.ofc-p{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #e5e3df;border-radius:12px;padding:8px;text-decoration:none;color:#111}
.ofc-p img{width:68px;height:68px;object-fit:contain;border-radius:8px;background:#fff;flex:none}
.ofc-p div{min-width:0}.ofc-p strong{display:block;font-size:13.5px;line-height:1.3}
.ofc-p span{display:block;font-size:12.5px;color:#555}.ofc-p em{font-style:normal;font-weight:700;color:#c4141b}
.ofc-p s{color:#777}
.ofc-wa{align-self:flex-start;background:#137a3b;color:#fff;text-decoration:none;font-weight:700;padding:11px 16px;border-radius:999px}
.ofc-ideas{display:flex;flex-wrap:wrap;gap:8px}
.ofc-ideas button{border:1px solid #ED1C24;color:#c4141b;background:#fff;border-radius:999px;padding:9px 13px;font-size:13.5px;cursor:pointer}
.ofc-pie{display:flex;gap:8px;padding:10px;border-top:1px solid #e5e3df;background:#fff}
.ofc-pie textarea{flex:1;resize:none;height:44px;border:1px solid #bbb;border-radius:12px;padding:10px 12px;font-size:16px;color:#111;background:#fff}
.ofc-pie button{border:0;border-radius:12px;background:#ED1C24;color:#fff;font-weight:700;padding:0 16px;cursor:pointer}
.ofc-pie button:disabled{background:#8a8a8a;cursor:default}
.ofc-nota{font-size:11.5px;color:#666;text-align:center;padding:0 12px 9px;background:#fff}
.ofc :focus-visible{outline:3px solid #1a6dff;outline-offset:2px}
@media (max-width:520px){.ofc-panel{right:0;bottom:0;width:100vw;max-width:none;height:100dvh;border-radius:0}.ofc-pie{padding-bottom:10px}}
`;

function Chat({ prueba, clave }) {
  const previo = leer(sessionStorage, "ofc-chat");
  const [abierto, setAbierto] = useState(false);
  const [msgs, setMsgs] = useState(previo?.msgs || [{ de: "bot", t: SALUDO }]);
  const [sesion, setSesion] = useState(previo?.sesion || null);
  const [texto, setTexto] = useState("");
  const [espera, setEspera] = useState(false);
  const lista = useRef(null), campo = useRef(null), boton = useRef(null), yaAbrio = useRef(false);

  useEffect(() => { guardar(sessionStorage, "ofc-chat", { msgs: msgs.slice(-40), sesion }); }, [msgs, sesion]);
  useEffect(() => { if (lista.current) lista.current.scrollTop = lista.current.scrollHeight; }, [msgs, espera, abierto]);
  useEffect(() => { if (abierto) { yaAbrio.current = true; campo.current?.focus(); } else if (yaAbrio.current) boton.current?.focus(); }, [abierto]);

  const enviar = async (t) => {
    const m = (t ?? texto).trim();
    if (!m || espera) return;
    setTexto(""); setEspera(true); setMsgs((a) => [...a, { de: "yo", t: m }]);
    let r;
    try {
      const resp = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensaje: m, sesion, clave, pagina: location.pathname }) });
      r = await resp.json();
    } catch { r = { respuesta: "No pude conectarme. Revisa tu internet e intenta de nuevo.", productos: [] }; }
    if (r.sesion) setSesion(r.sesion);
    setMsgs((a) => [...a, { de: "bot", t: r.respuesta || r.error || "Intenta de nuevo, por favor.", p: r.productos || [], wa: r.whatsapp || null }]);
    setEspera(false);
  };

  if (!abierto) return <button ref={boton} className="ofc-abrir" onClick={() => setAbierto(true)}><span aria-hidden="true">💬</span> ¿Te ayudo?</button>;
  return (
    <section className="ofc-panel" role="dialog" aria-label="Chat con la asistente virtual de Ofertodo" onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <header className="ofc-top"><div><b>Sofi</b><small>Asistente virtual de Ofertodo{prueba ? " · prueba" : ""}</small></div><button aria-label="Cerrar chat" onClick={() => setAbierto(false)}>×</button></header>
      <div className="ofc-lista" ref={lista} aria-live="polite">
        {msgs.map((m, i) => (
          <React.Fragment key={i}>
            <div className={"ofc-m " + (m.de === "yo" ? "ofc-yo" : "ofc-bot")}>{m.t}</div>
            {(m.p || []).map((p) => (
              <a key={p.id} className="ofc-p" href={p.enlace} target="_blank" rel="noopener">
                {p.imagen && <img src={p.imagen} alt="" loading="lazy" />}
                <div><strong>{p.nombre}</strong>
                  {p.precios.length ? p.precios.map((x) => <span key={x.nombre}>{x.nombre}: {x.oferta ? <><s>{usd(x.precio)}</s> <em>{usd(x.oferta)}</em></> : <em>{usd(x.precio)}</em>}</span>) : <span>{p.existencia}</span>}
                </div>
              </a>
            ))}
            {m.wa && <a className="ofc-wa" href={m.wa} target="_blank" rel="noopener">Seguir por WhatsApp</a>}
          </React.Fragment>
        ))}
        {msgs.length === 1 && <div className="ofc-ideas">{IDEAS.map((t) => <button key={t} onClick={() => enviar(t)}>{t}</button>)}</div>}
        {espera && <div className="ofc-m ofc-bot" role="status">Escribiendo…</div>}
      </div>
      <form className="ofc-pie" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <textarea ref={campo} aria-label="Escribe tu mensaje" placeholder="Escribe tu mensaje" maxLength={700} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
        <button disabled={espera || !texto.trim()}>Enviar</button>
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
