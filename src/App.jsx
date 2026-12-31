import { useState, useEffect, useLayoutEffect, useRef, useMemo, memo, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import {
  ShoppingCart, Search, Trash2, MessageCircle, X, Package, CheckCircle2,
  MapPin, CreditCard, LayoutGrid, FolderOpen, Tag, Truck, Headphones,
  Plus, Pencil, Upload, RefreshCw, ChevronDown, ChevronUp, LogOut, User, Home,
  Shirt, Footprints, Watch, Sparkles, ClipboardList, Image as ImageIcon,
  FileSpreadsheet, FolderPlus, Zap, Lock, Users, BarChart3, DollarSign,
  TrendingUp, Wallet, ShoppingBag, Pencil as PencilIcon, Save,
  Building2, MapPin as MapPinIcon, Send, FilePlus, Download, FileText, Receipt,
  Calendar as CalendarIcon, Eye, EyeOff, Share2, AlertTriangle, AlertCircle, ChevronRight, ArrowLeft, Boxes, ArrowUpDown
} from "lucide-react";

import {
  AppCtx, BLACK, CategoryIcon, GRAY, GRAY2,
  GRAY3, Logo, ORDER_STATUS_ENVIO, ORDER_STATUS_RETIRO, RED,
  RED_D, S, STATUS_ICONS_ENVIO, STATUS_ICONS_RETIRO, SUPABASE_KEY,
  SUPABASE_URL, Spinner, StatusBadge, WHITE, colorToHex, nombreColorLimpio,
  idVisitante, registrarEvento, registrarOrigenSesion, obtenerTokenRecaptcha, notaFragancia,
  cargarMetaPixel, cargarGooglePixel, trackVerProducto, trackAgregarCarrito, trackIniciarCheckout, trackCompra,
  imagenOptimizada, mediaDocenaDesdeDistribucion, parseDistribucion, presLabelPlural, presToPiezas,
  presUnitPrice, presVendible, productoVendible, primeraPresVendible, sb, useApp, useLockBodyScroll,
  ofertaInfo, ofertaALineaCarrito, prorratearLinea, tiempoRestante, ofertasVigentesDeProducto,
  envioPerfumesAplica, useEnvioPerfumes, stockWeb,
} from "./shared.jsx";

// El panel de administrador vive en su propio archivo y solo se descarga cuando
// alguien entra de verdad a /admin — así un cliente normal nunca tiene que bajar
// ese código de más (es casi el 40% de todo el sitio).
const AdminView = lazy(() => import("./AdminView.jsx"));
const CrmView = lazy(() => import("./CrmView.jsx"));
const MensajeroView = lazy(() => import("./MensajeroView.jsx"));
const CheckoutView = lazy(() => import("./VistasTienda.jsx").then(m => ({ default: m.CheckoutView })));
const DashboardView = lazy(() => import("./VistasTienda.jsx").then(m => ({ default: m.DashboardView })));
const LegalPageView = lazy(() => import("./VistasTienda.jsx").then(m => ({ default: m.LegalPageView })));
const PagoResultadoView = lazy(() => import("./VistasTienda.jsx").then(m => ({ default: m.PagoResultadoView })));

// Las pantallas de compra se descargan en segundo plano unos segundos despues de abrir la tienda,
// para que al ir a pagar ya esten listas y la primera carga sea mas liviana.
if (typeof window !== "undefined") setTimeout(() => { import("./VistasTienda.jsx").catch(() => {}); }, 4000);
import { cartItemLabel, cartItemTotal, cartItemInvalido, calcPrice, presTotal, WA_NUMBER } from "./tiendaComun.jsx";
import "./ChatOfertodo.jsx"; // asistente virtual (Sofi): en modo prueba solo aparece con ?chat=sofi-prueba

                        // ← Tu número WhatsApp
const FLEXPACK_ICON_ORIGINAL = "https://esezhctdiucwovbvxmou.supabase.co/storage/v1/object/public/brand/flex-pack/flex-pack-icon.png";
const FLEXPACK_ICON_URL = imagenOptimizada(FLEXPACK_ICON_ORIGINAL, 160); // versión liviana (WebP) del ícono
const YAPPY_DIRECTORIO = "@ofertodopanama";                // Edge Function que crea la orden de pago en Yappy

// ─── Supabase client minimalista (sin instalar paquetes) ────────

// ─── BRAND TOKENS ───────────────────────────────────────────────

// ─── CONTEXT ────────────────────────────────────────────────────

// Bloquea el scroll del fondo mientras un modal está abierto (versión simple y segura:
// solo pausa el scroll, sin tocar position/top/left del body, para no interferir con
// barras fijas ni con el layout del resto de la app).

// ─── HOOK RESPONSIVE ────────────────────────────────────────────
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth <= 768 : false);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return isMobile;
}

// ─── ORDEN ESTADOS ──────────────────────────────────────────────
// Dos flujos distintos según cómo se entrega el pedido: envío a domicilio, o retiro en el local.
// Se mantiene ORDER_STATUS como alias del flujo de envío, por compatibilidad con lo que ya existía.
const ORDER_STATUS = ORDER_STATUS_ENVIO;
const STATUS_ICONS = STATUS_ICONS_ENVIO;

// ─── ICONOS DE CATEGORÍA (imagen subida o icono futurista) ──────

// ═══════════════════════════════════════════════════════════════
//  SELECTOR DE CATEGORÍA — un solo botón que abre un panel limpio
//  con todas las categorías, en vez de mostrarlas todas de golpe.
// ═══════════════════════════════════════════════════════════════
function CategoriaTrigger({ categorias, gruposCategorias, seleccionadaId, onClick }) {
  const cat = categorias.find(c => c.id === seleccionadaId);
  const grupo = cat?.grupo_id ? gruposCategorias.find(g => g.id === cat.grupo_id) : null;
  return (
    <button onClick={onClick} className="oft-btn-press oft-cat-trigger" style={{
      display: "inline-flex", alignItems: "center", gap: 10, background: WHITE, border: `1.5px solid ${GRAY2}`,
      borderRadius: 14, padding: "10px 16px", cursor: "pointer", fontFamily: "inherit", width: "100%", maxWidth: 320,
    }}>
      <div style={{ width: 30, height: 30, borderRadius: 9, background: cat ? "#FFF5F5" : GRAY, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {cat ? <CategoryIcon cat={cat} size={17} color={RED} /> : <LayoutGrid size={17} color={GRAY3} strokeWidth={1.8} />}
      </div>
      <div style={{ textAlign: "left", flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: GRAY3, fontWeight: 700, letterSpacing: 0.3 }}>CATEGORÍA</div>
        <div style={{ fontSize: 14, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {cat ? (grupo ? `${grupo.nombre} › ${cat.nombre}` : cat.nombre) : "Todas las categorías"}
        </div>
      </div>
      <ChevronDown size={18} color={GRAY3} strokeWidth={2.2} />
    </button>
  );
}

function CategoriaSheet({ onClose, categorias, gruposCategorias, seleccionadaId, resaltadaId, onSeleccionar, grupoInicial }) {
  useLockBodyScroll();
  const isMobile = useIsMobile();
  // Nivel de navegación dentro del panel: null = vista inicial (grupos), o el grupo
  // activo (viendo sus categorías específicas, ej. dentro de "Ropa de Dama").
  // Si se abre desde una tarjeta de grupo en el inicio, entra directo a ese nivel.
  const [grupoActivo, setGrupoActivo] = useState(grupoInicial || null);

  const gruposConCategorias = gruposCategorias.filter(g => categorias.some(c => c.grupo_id === g.id));
  const sinGrupo = categorias.filter(c => !c.grupo_id);
  const categoriasDelGrupo = grupoActivo ? categorias.filter(c => c.grupo_id === grupoActivo.id) : [];

  const elegirCategoria = (id) => { onSeleccionar(id); setGrupoActivo(null); };

  return createPortal(
    <div className="oft-overlay" style={{ ...S.overlay, alignItems: isMobile ? "flex-end" : "center", justifyContent: "center", padding: isMobile ? 0 : 20 }} onClick={onClose}>
      <div
        className={isMobile ? "oft-sheet-slide" : "oft-qv-pop"}
        style={{
          background: WHITE, borderRadius: isMobile ? "22px 22px 0 0" : 22, width: "100%",
          maxWidth: isMobile ? 480 : (grupoActivo ? 720 : 620), maxHeight: isMobile ? "80vh" : "min(680px, 85vh)",
          display: "flex", flexDirection: "column", overflow: "hidden",
        }}
        onClick={e => e.stopPropagation()}
      >
        {isMobile && (
          <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 2px", flexShrink: 0 }}>
            <div style={{ width: 40, height: 4, borderRadius: 4, background: GRAY2 }} />
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: isMobile ? "10px 20px 14px" : "22px 26px 16px", flexShrink: 0 }}>
          {grupoActivo ? (
            <button onClick={() => setGrupoActivo(null)} className="oft-btn-press" style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, padding: 0, fontWeight: 900, fontSize: isMobile ? 18 : 21 }}>
              <ChevronDown size={isMobile ? 20 : 22} style={{ transform: "rotate(90deg)" }} /> {grupoActivo.nombre}
            </button>
          ) : (
            <div style={{ fontWeight: 900, fontSize: isMobile ? 18 : 21 }}>Elige una categoría</div>
          )}
          <button onClick={onClose} className="oft-btn-press" style={{ background: GRAY, border: "none", borderRadius: "50%", width: isMobile ? 30 : 34, height: isMobile ? 30 : 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><X size={isMobile ? 15 : 17} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: isMobile ? "0 20px 28px" : "0 26px 30px" }}>
          {!grupoActivo ? (
            // ── NIVEL 1: grupos generales + categorías sueltas (sin grupo) ──
            <div key="nivel-grupos" style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobile ? 90 : 130}px, 1fr))`, gap: isMobile ? 10 : 14 }}>
              <div onClick={() => elegirCategoria(0)} className="oft-btn-press oft-cat-sheet-chip" style={{ animationDelay: "0s", border: `2px solid ${(seleccionadaId === 0) ? RED : GRAY2}`, borderRadius: 12, padding: isMobile ? "14px 6px" : "18px 8px", textAlign: "center", cursor: "pointer", background: (seleccionadaId === 0) ? "#FFF5F5" : WHITE }}>
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 5 }}><LayoutGrid size={isMobile ? 22 : 26} color={(seleccionadaId === 0) ? RED : BLACK} strokeWidth={1.8} /></div>
                <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700 }}>Todo</div>
              </div>

              {gruposConCategorias.map((g, i) => {
                const primeraCatDelGrupo = categorias.find(c => c.grupo_id === g.id);
                const iconoParaMostrar = g.icono_url ? { icono_url: g.icono_url, nombre: g.nombre } : primeraCatDelGrupo;
                const tieneActivaAdentro = categorias.some(c => c.grupo_id === g.id && (c.id === seleccionadaId || c.id === resaltadaId));
                return (
                  <div key={"grupo-" + g.id} onClick={() => setGrupoActivo(g)} className="oft-btn-press oft-cat-sheet-chip" style={{ animationDelay: `${Math.min((i + 1) * 0.025, 0.3)}s`, border: `2px solid ${tieneActivaAdentro ? RED : GRAY2}`, borderRadius: 12, padding: isMobile ? "14px 6px" : "18px 8px", textAlign: "center", cursor: "pointer", background: tieneActivaAdentro ? "#FFF5F5" : WHITE, position: "relative" }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 5 }}><CategoryIcon cat={iconoParaMostrar} size={isMobile ? 22 : 26} color={tieneActivaAdentro ? RED : BLACK} /></div>
                    <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700 }}>{g.nombre}</div>
                    <ChevronRight size={13} color={GRAY3} style={{ position: "absolute", top: 6, right: 6 }} />
                  </div>
                );
              })}

              {sinGrupo.map((c, i) => {
                const activa = seleccionadaId === c.id || resaltadaId === c.id;
                return (
                  <div key={c.id} onClick={() => elegirCategoria(c.id)} className="oft-btn-press oft-cat-sheet-chip" style={{ animationDelay: `${Math.min((i + 1 + gruposConCategorias.length) * 0.025, 0.3)}s`, border: `2px solid ${activa ? RED : GRAY2}`, borderRadius: 12, padding: isMobile ? "14px 6px" : "18px 8px", textAlign: "center", cursor: "pointer", background: activa ? "#FFF5F5" : WHITE }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 5 }}><CategoryIcon cat={c} size={isMobile ? 22 : 26} color={activa ? RED : BLACK} /></div>
                    <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700 }}>{c.nombre}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            // ── NIVEL 2: categorías específicas dentro del grupo elegido (más grandes) ──
            <div key={"nivel-" + grupoActivo.id} style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobile ? 130 : 160}px, 1fr))`, gap: isMobile ? 14 : 16 }}>
              {categoriasDelGrupo.map((c, i) => {
                const activa = seleccionadaId === c.id || resaltadaId === c.id;
                return (
                  <div key={c.id} onClick={() => elegirCategoria(c.id)} className="oft-btn-press oft-cat-sheet-chip" style={{ animationDelay: `${Math.min(i * 0.03, 0.3)}s`, border: `2px solid ${activa ? RED : GRAY2}`, borderRadius: 14, padding: isMobile ? "22px 10px" : "26px 12px", textAlign: "center", cursor: "pointer", background: activa ? "#FFF5F5" : WHITE }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><CategoryIcon cat={c} size={isMobile ? 34 : 38} color={activa ? RED : BLACK} /></div>
                    <div style={{ fontSize: isMobile ? 14 : 15, fontWeight: 800 }}>{c.nombre}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  , document.body);
}

// ═══════════════════════════════════════════════════════════════
//  STYLES
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════


function Toast({ msg }) {
  if (!msg) return null;
  return <div className="oft-toast-in" style={{ ...S.toast, display: "flex", alignItems: "center", gap: 8 }}><CheckCircle2 size={16} style={{ flexShrink: 0 }} /> {msg}</div>;
}





// Helper: devuelve el desglose en texto para mostrar al usuario
function priceBreakdown(product, qty) {
  const p1  = Number(product.precio_pieza);
  const p6  = Number(product.precio_media_docena);
  const p12 = Number(product.precio_docena);

  if (qty < 6)   return `${qty} × $${p1.toFixed(2)}`;
  if (qty === 6) return `1 media docena`;
  if (qty < 12)  return `1 media docena + ${qty - 6} × $${p1.toFixed(2)}`;

  const docenas = Math.floor(qty / 12);
  const resto   = qty % 12;
  let desc = `${docenas} docena${docenas > 1 ? "s" : ""}`;
  if (resto === 6)       desc += ` + 1 media docena`;
  else if (resto > 6)    desc += ` + 1 media docena + ${resto - 6} × $${p1.toFixed(2)}`;
  else if (resto > 0)    desc += ` + ${resto} × $${p1.toFixed(2)}`;
  return desc;
}

// ═══════════════════════════════════════════════════════════════
//  PRESENTACIONES (pieza / media docena / docena)
// ═══════════════════════════════════════════════════════════════
// pres: "pieza" | "media" | "docena"  ·  count: cuántos de esa presentación

function presLabel(pres) {
  return pres === "pieza" ? "pieza" : pres === "media" ? "½ docena" : "docena";
}
// Precio unitario de cada presentación
// Total de piezas según presentación y cantidad de paquetes
// Comparte el link directo de un producto (usa el share nativo del celular si existe,
// o copia el link al portapapeles como respaldo en computadora).
// Comprime/redimensiona una foto ANTES de subirla — así las fotos de celular (que suelen
// pesar 2-3 MB) quedan livianas para la web (normalmente 80-200 KB), sin que se note
// diferencia de calidad a simple vista. Si algo falla, sube la foto original tal cual,
// para nunca bloquear al usuario por esto.
// Pide una versión más chica y liviana de una foto YA guardada en Supabase Storage,
// usando la transformación de imágenes que Supabase hace al vuelo (sin tocar ni
// modificar el archivo original para nada). Esto beneficia también a las fotos que se
// subieron antes de que empezáramos a comprimir al subir. Si la URL no es de Supabase
// Storage (o viene vacía), la deja tal cual.
// IMPORTANTE: hay que pedir ancho Y alto juntos con resize=contain -- si se pide solo
// uno de los dos, Supabase recorta la foto en vez de solo achicarla completa.


async function compartirProducto(product, showToast) {
  const url = `${window.location.origin}/producto/${product.id}`;
  const textoCompartir = `Mira este producto en Ofertodo: ${product.nombre}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: product.nombre, text: textoCompartir, url });
      return;
    } catch (e) {
      // El usuario cerró la ventana de compartir sin elegir nada — no es un error real, no hacemos nada más
      if (e?.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast("Link copiado — ¡ya lo puedes compartir!");
  } catch (e) {
    showToast("No se pudo copiar el link, intenta de nuevo");
  }
}

// Precio total = precio unitario de la presentación × cantidad de paquetes
// Reordena una lista de productos para que los del MISMO grupo Flex Pack
// queden uno al lado del otro (en vez de aparecer sueltos, según el orden en
// que se subieron) -- así el cliente ve junta toda la línea (ej. los perfumes
// de un mismo grupo) sin tener que buscarlos por separado. Los productos sin
// grupo mantienen su posición de siempre; el orden general no se altera, solo
// se "jala" a los compañeros de grupo hacia donde aparece el primero de ellos.
// Actualiza de una vez todas las etiquetas que le importan a Google y a las
// vistas previas al compartir un link (título, meta descripción, Open Graph,
// Twitter Card, y -- cuando se le pasa un producto -- los datos estructurados
// de Producto en formato Schema.org, que es justo lo que le permite a Google
// mostrar precio y disponibilidad directo en el buscador). Devuelve una
// función para restaurar el título al cerrar/salir de la página.
function actualizarSEO({ title, description, image, url, productoParaSchema }) {
  const tituloAnterior = document.title;

  const fijarMeta = (attr, valor, contenido) => {
    let el = document.querySelector(`meta[${attr}="${valor}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, valor);
      document.head.appendChild(el);
    }
    el.setAttribute("content", contenido);
  };

  if (title) document.title = title;
  if (description) {
    fijarMeta("name", "description", description);
    fijarMeta("property", "og:description", description);
    fijarMeta("name", "twitter:description", description);
  }
  if (title) {
    fijarMeta("property", "og:title", title);
    fijarMeta("name", "twitter:title", title);
  }
  if (image) {
    fijarMeta("property", "og:image", image);
    fijarMeta("name", "twitter:image", image);
  }
  fijarMeta("name", "twitter:card", "summary_large_image");
  fijarMeta("property", "og:type", productoParaSchema ? "product" : "website");

  if (url) {
    fijarMeta("property", "og:url", url);
    let canon = document.querySelector('link[rel="canonical"]');
    if (!canon) { canon = document.createElement("link"); canon.setAttribute("rel", "canonical"); document.head.appendChild(canon); }
    canon.setAttribute("href", url);
  }

  // Datos estructurados de Producto -- el precio se guarda SIEMPRE como el de
  // "pieza" (el más bajo, de entrada) ya que Schema.org solo acepta UN precio
  // por producto, no los 3 niveles de Ofertodo.
  let script = document.getElementById("oft-schema-producto");
  if (productoParaSchema) {
    const p = productoParaSchema;
    const datos = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name: p.nombre,
      description: description || p.nombre,
      ...(p.imagen_url ? { image: p.imagen_url } : {}),
      ...(p.referencia ? { sku: p.referencia } : {}),
      brand: { "@type": "Brand", name: "Ofertodo" },
      offers: {
        "@type": "Offer",
        priceCurrency: "USD",
        price: Number(p.precio_pieza || 0).toFixed(2),
        availability: (p.stock_actualizado_at && stockWeb(p) <= 0) ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
        ...(url ? { url } : {}),
      },
    };
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = "oft-schema-producto";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(datos);
  } else if (script) {
    script.remove();
  }

  return () => { document.title = tituloAnterior; };
}

// ── Carga progresiva de listas largas ──────────────────────────────────────────────
// Dibujar de golpe los cientos de productos/ofertas hacía lento cada cambio de página (Inicio → Catálogo → Ofertas).
// Ahora se dibuja un primer lote y, al acercarse al final de la pantalla, se agrega el siguiente (el cliente no nota el corte).
function useLoteProgresivo(total, lote, claveReinicio, inicial) {
  const [n, setN] = useState(() => Math.max(lote, inicial || 0));
  const centinela = useRef(null);
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    setN(lote);
  }, [claveReinicio]);
  useEffect(() => {
    if (n >= total) return undefined;
    const el = centinela.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") { setN(total); return undefined; } // navegador viejo: se muestra todo como antes
    const io = new IntersectionObserver((entradas) => {
      if (entradas.some(e => e.isIntersecting)) setN(x => Math.min(total, x + lote));
    }, { rootMargin: "1100px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [n, total, lote]);
  return [n, centinela];
}

function agruparPorFlexPack(productos) {
  const yaColocados = new Set();
  const resultado = [];
  for (const p of productos) {
    if (yaColocados.has(p.id)) continue;
    resultado.push(p);
    yaColocados.add(p.id);
    if (p.flexpack_grupo_id) {
      for (const compañero of productos) {
        if (compañero.flexpack_grupo_id === p.flexpack_grupo_id && !yaColocados.has(compañero.id)) {
          resultado.push(compañero);
          yaColocados.add(compañero.id);
        }
      }
    }
  }
  return resultado;
}


// Igual que en el inicio y el catálogo, pero para la lista de ofertas: las ofertas de productos del
// mismo grupo Flex Pack quedan una al lado de la otra. El grupo aparece en el lugar de su primera
// oferta, y dentro del grupo se respeta el orden que ya tenían. Un combo cuenta como parte de un
// grupo solo si TODOS sus productos son de ese mismo grupo.
// Oferta a la que debe ir la página de Ofertas al abrirse desde el catálogo (id de la oferta + su campaña)
let destinoOferta = null;
// Última vez que se leyeron las campañas/ofertas: al entrar a "Ofertas" no se vuelven a pedir si fue hace menos de 1 minuto
let ultimaCargaOfertas = 0;

function agruparOfertasPorFlexPack(ofertas) {
  const grupoDe = (info) => {
    const ids = new Set((info.lineas || []).map(l => l.product?.flexpack_grupo_id || null));
    return ids.size === 1 ? ([...ids][0] || null) : null;
  };
  const yaColocadas = new Set();
  const resultado = [];
  for (const o of ofertas) {
    if (yaColocadas.has(o.oferta.id)) continue;
    resultado.push(o);
    yaColocadas.add(o.oferta.id);
    const g = grupoDe(o);
    if (g) {
      for (const otra of ofertas) {
        if (!yaColocadas.has(otra.oferta.id) && grupoDe(otra) === g) {
          resultado.push(otra);
          yaColocadas.add(otra.oferta.id);
        }
      }
    }
  }
  return resultado;
}

// ── Panel "Agregado al pedido + Combínalo con estos" ──────────────────────────
// Veces que el cliente cerró el panel a mano en esta visita: después de 2, deja de aparecer (no estorba a quien compra muchos productos seguidos).
let descartesPanelAgregado = 0;
// Último producto abierto desde una sugerencia del panel (para medir cuántas compras vienen de ahí)
let sugerenciaAbiertaId = null;

// Productos sugeridos: primero los del mismo Flex Pack, luego los de la misma categoría.
// Solo productos que se pueden comprar ahora (activos, visibles, con precio y con stock) y que no están ya en el pedido.
function sugerenciasPara(product, products, cart, max = 8) {
  try {
    const enCarrito = new Set((cart || []).filter(i => i && i.product).map(i => i.product.id));
    const comprable = (p) => {
      if (!p || p.id === product.id || !p.activo || p.visible_web === false || enCarrito.has(p.id)) return false;
      if (!productoVendible(p)) return false;
      const respeta = (!p.proveedor_id || p.tiene_stock_fisico) && p.stock_actualizado_at;
      return !(respeta && stockWeb(p) <= 0);
    };
    const orden = (a, b) => (b.imagen_url ? 1 : 0) - (a.imagen_url ? 1 : 0) || a.id - b.id; // primero los que tienen foto; orden estable
    const mismoPack = product.flexpack_grupo_id ? products.filter(p => comprable(p) && p.flexpack_grupo_id === product.flexpack_grupo_id).sort(orden) : [];
    const ids = new Set(mismoPack.map(p => p.id));
    const mismaCat = products.filter(p => comprable(p) && !ids.has(p.id) && p.categoria_id === product.categoria_id).sort(orden);
    return [...mismoPack, ...mismaCat].slice(0, max);
  } catch (e) { return []; }
}

// ── Precarga de las fotos de "Combínalo con estos" ─────────────────────────────
// Las fotos se piden ANTES de que el cliente agregue al pedido (al abrir un producto o ver su categoría), con el mismo tamaño
// que usa el catálogo (400): así el panel las muestra al instante, y las que ya se vieron en el catálogo se reutilizan sin descargar de nuevo.
const TAM_FOTO_SUGERENCIA = 400;
const fotosPrecargadas = new Map(); // url -> Image (se guarda la referencia para que el navegador no la descarte)
function precargarFotos(urls) {
  try {
    if (typeof Image === "undefined") return;
    if (navigator.connection && navigator.connection.saveData) return; // ahorro de datos activado: no se adelanta nada
    (urls || []).forEach(u => {
      if (!u || fotosPrecargadas.has(u)) return;
      const im = new Image();
      im.decoding = "async";
      im.src = u;
      fotosPrecargadas.set(u, im);
      if (fotosPrecargadas.size > 120) fotosPrecargadas.delete(fotosPrecargadas.keys().next().value); // tope: no crece sin límite
    });
  } catch (e) { /* precargar es una mejora: si falla, las fotos cargan normal */ }
}
const urlFotoSugerencia = (p) => (p && p.imagen_url ? imagenOptimizada(p.imagen_url, TAM_FOTO_SUGERENCIA) : null);
function precargarSugerenciasDe(product, products) {
  try { precargarFotos(sugerenciasPara(product, products, [], 10).map(urlFotoSugerencia)); } catch (e) { /* sin efecto */ }
}
// Para tarjetas del catálogo: una sola vez por categoría / Flex Pack, cuando el navegador está libre
const gruposPrecargados = new Set();
function precargarSugerenciasDeGrupo(product, products) {
  try {
    const k = `${product.flexpack_grupo_id || ""}|${product.categoria_id || ""}`;
    if (gruposPrecargados.has(k)) return;
    gruposPrecargados.add(k);
    const ejecutar = () => precargarSugerenciasDe(product, products);
    if (typeof window !== "undefined" && window.requestIdleCallback) window.requestIdleCallback(ejecutar, { timeout: 4000 });
    else setTimeout(ejecutar, 1500);
  } catch (e) { /* sin efecto */ }
}

// Precio por pieza más bajo al que se puede comprar ese producto (para mostrar "desde $X c/u")
function precioPiezaDesde(p) {
  try {
    const v = ["pieza", "media", "docena"].filter(k => presVendible(p, k)).map(k => presUnitPrice(p, k) / presToPiezas(k, 1, p));
    return v.length ? Math.min(...v) : null;
  } catch (e) { return null; }
}

// Ahorro de la presentación ELEGIDA (media docena o docena) frente a comprar esas mismas piezas sueltas.
// Solo se muestra dentro de la ventana del producto, y solo si esa presentación realmente se puede comprar
// (tiene precio y alcanza el stock) y el ahorro es real (mínimo $0.50). Si algo no cuadra, devuelve null y no se muestra nada.
function ahorroPresentacion(product, pres, count) {
  try {
    if (!product || (pres !== "media" && pres !== "docena")) return null;
    if (!presVendible(product, "pieza") || !presVendible(product, pres)) return null;
    const porUnidad = presToPiezas(pres, 1, product);
    const respetaStock = (!product.proveedor_id || product.tiene_stock_fisico) && product.stock_actualizado_at;
    if (respetaStock && stockWeb(product) < porUnidad) return null;
    const piezas = porUnidad * count;
    const sueltas = presUnitPrice(product, "pieza") * piezas;
    const ahorro = Math.round((sueltas - presUnitPrice(product, pres) * count) * 100) / 100;
    if (!(ahorro >= 0.5)) return null;
    return { ahorro, pct: Math.round((ahorro / sueltas) * 100), piezas };
  } catch (e) { return null; }
}

// Texto descriptivo del desglose (incluye precio por pieza)
function presBreakdown(pres, count, product) {
  const piezas = presToPiezas(pres, count, product);
  let porPieza = "";
  if (product) {
    const piezasPorUnidad = presToPiezas(pres, 1, product);
    const unit = presUnitPrice(product, pres) / piezasPorUnidad;
    porPieza = ` · $${unit.toFixed(2)} por pieza`;
  }
  return `${count} ${presLabelPlural(pres, count, product)} = ${piezas} pieza${piezas > 1 ? "s" : ""}${porPieza}`;
}






// ═══════════════════════════════════════════════════════════════
//  DISTRIBUCIÓN DE TALLA/COLOR POR DOCENA
// ═══════════════════════════════════════════════════════════════
// El admin define cuántas piezas de cada talla (o color) trae 1 docena completa (12 pzs),
// por ejemplo: { "30": 2, "32": 4, "34": 3, "36": 2, "38": 1 }.
// La distribución de la MEDIA DOCENA se calcula siempre en automático a partir de esta:
//  1) cada variante presente recibe la mitad (redondeado hacia abajo) de su cantidad en la docena,
//     con un mínimo de 1 para que la media docena incluya todas las tallas/colores;
//  2) las piezas que sobren para llegar a 6 se reparten empezando por la variante con
//     más unidades en la docena (la que más se repite).
function totalDistribucion(dist) {
  return Object.values(dist || {}).reduce((s, v) => s + (Number(v) || 0), 0);
}

// ═══════════════════════════════════════════════════════════════
//  ÁREA/UBICACIÓN DE UNA VENTA
// ═══════════════════════════════════════════════════════════════
// Lista de provincias y ciudades/distritos principales de Panamá, usada para
// reconocer la zona dentro de una dirección de texto libre cuando el pedido
// no tiene una sucursal de destino asignada. El orden importa: los nombres
// más específicos van primero para no confundirlos con la provincia genérica
// (ej. "La Chorrera" antes que "Panamá Oeste", "Panamá Oeste" antes que "Panamá").


function NavBar() {
  const { view, setView, cart, cartPulse, user, setUser, setShowLogin, setShowCart, campanaActiva } = useApp();
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const [bounce, setBounce] = useState(false);

  // CRM: cantidad de chats con mensajes sin leer (número rojo junto a "CRM" para el vendedor)
  const veCrm = !!(user && (user.es_admin || user.rol === "operador") && user.rol !== "empacador"); // el empacador no ve el CRM
  const [crmPendientes, setCrmPendientes] = useState(0);
  useEffect(() => {
    if (!veCrm) { setCrmPendientes(0); return; }
    let vivo = true;
    const revisar = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const filas = await sb.get("crm_conversaciones", "?select=id&no_leidos=gt.0&limit=1000");
        if (vivo && Array.isArray(filas)) setCrmPendientes(filas.length);
      } catch (e) { /* si falla, deja el número anterior; nunca rompe el menú */ }
    };
    revisar();
    const t = setInterval(revisar, 10000);
    const alVolver = () => { if (!document.hidden) revisar(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => { vivo = false; clearInterval(t); document.removeEventListener("visibilitychange", alVolver); };
  }, [veCrm, view]);

  // Marca el body cuando hay campaña activa: en celular el menú tiene dos filas y las barras fijas bajan un poco
  useEffect(() => {
    document.body.classList.toggle("oft-has-campaign", !!campanaActiva);
    return () => document.body.classList.remove("oft-has-campaign");
  }, [campanaActiva]);

  useEffect(() => {
    if (cartPulse > 0) {
      setBounce(true);
      const t = setTimeout(() => setBounce(false), 500);
      return () => clearTimeout(t);
    }
  }, [cartPulse]);

  return (
    <nav className={"oft-nav" + (campanaActiva ? " oft-nav-conofertas" : "")} style={S.nav}>
      <Logo onClick={() => setView("home")} height={28} />
      <div className="oft-nav-links" style={{ display: "flex", gap: 28, alignItems: "center" }}>
        {[["home", "Inicio"], ["catalogo", "Catálogo"], ...(campanaActiva ? [["ofertas", "Ofertas"]] : [])].map(([v, txt]) => (
          <span key={v} onClick={() => setView(v)} className={"oft-nav-link" + (view === v ? " on" : "")}>{txt}</span>
        ))}
        {user && <span onClick={() => setView("dashboard")} className={"oft-nav-link" + (view === "dashboard" ? " on" : "")}>Mi Cuenta</span>}
        {user?.es_mensajero && !user?.es_admin && <span onClick={() => setView("mensajero")} className={"oft-nav-link" + (view === "mensajero" ? " on" : "")}>Entregas</span>}
        {user?.es_admin && <span onClick={() => setView("admin")} className={"oft-nav-link" + (view === "admin" ? " on" : "")}>Admin</span>}
        {(user?.es_admin || user?.rol === "operador") && user?.rol !== "empacador" && <span onClick={() => setView("crm")} className={"oft-nav-link" + (view === "crm" ? " on" : "")}>CRM{crmPendientes > 0 && <span title={crmPendientes + (crmPendientes === 1 ? " chat por responder" : " chats por responder")} style={{ background: RED, color: WHITE, borderRadius: 9, fontSize: 10, fontWeight: 800, minWidth: 16, height: 16, padding: "0 5px", display: "inline-flex", alignItems: "center", justifyContent: "center", marginLeft: 6, verticalAlign: "middle", lineHeight: 1, boxSizing: "border-box" }}>{crmPendientes > 99 ? "99+" : crmPendientes}</span>}</span>}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button className={bounce ? "oft-cart-bounce oft-btn-press" : "oft-btn-press"} style={{ ...S.btnOutline, position: "relative", display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px" }} onClick={() => setShowCart(true)}>
          <ShoppingCart size={16} strokeWidth={2.2} /> <span className="oft-btn-text-hide">Pedido</span> {cartCount > 0 && <span style={{ background: RED, color: WHITE, borderRadius: "50%", fontSize: 10, fontWeight: 800, width: 18, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{cartCount}</span>}
        </button>
        {user
          ? <button style={{ ...S.btnBlack, display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 12px" }} onClick={() => { setUser(null); setView("home"); }}><LogOut size={15} strokeWidth={2.2} /> <span className="oft-btn-text-hide">Salir</span></button>
          : <button style={{ ...S.btnRed, display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 12px" }} onClick={() => setShowLogin(true)}><User size={15} strokeWidth={2.2} /> <span className="oft-btn-text-hide">Entrar</span></button>
        }
      </div>
    </nav>
  );
}







// ═══════════════════════════════════════════════════════════════
//  CARRUSEL DE BANNERS PROMOCIONALES — avanza solo, se puede deslizar
//  con el dedo, y cada uno lleva a donde el admin configuró (producto,
//  categoría, catálogo completo, o un link externo).
// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
//  POP-UP PROMOCIONAL — descuentos, eventos o anuncios que aparecen
//  solos al entrar (una vez por visita, para no ser molesto), con
//  imagen opcional y un botón que puede llevar a donde el admin
//  configuró (igual que los banners: producto, categoría, catálogo o link).
// ═══════════════════════════════════════════════════════════════
function PopupPromocional() {
  const { popups, products, categories, setCatalogCat, setView, setQuickView } = useApp();
  const [popupActivo, setPopupActivo] = useState(null);
  const [mostrar, setMostrar] = useState(false);

  useEffect(() => {
    const activos = [...popups].filter(p => p.activo).sort((a, b) => (a.orden || 0) - (b.orden || 0));
    if (activos.length === 0) return;
    const elegido = activos[0];
    let yaVisto = false;
    try { yaVisto = sessionStorage.getItem(`oft_popup_${elegido.id}`) === "1"; } catch (e) { /* si el navegador bloquea sessionStorage, simplemente lo muestra */ }
    if (yaVisto) return;
    const t = setTimeout(() => { setPopupActivo(elegido); setMostrar(true); }, 4000);
    return () => clearTimeout(t);
  }, [popups]);

  const cerrar = () => {
    setMostrar(false);
    if (popupActivo) { try { sessionStorage.setItem(`oft_popup_${popupActivo.id}`, "1"); } catch (e) {} }
  };

  useEffect(() => {
    if (!mostrar) return;
    const onKey = (e) => { if (e.key === "Escape") cerrar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mostrar]);

  if (!mostrar || !popupActivo) return null;

  const irAlDestino = () => {
    const p = popupActivo;
    cerrar();
    if (p.destino_tipo === "producto") {
      const prod = products.find(pr => String(pr.id) === String(p.destino_valor));
      if (prod) setQuickView(prod);
    } else if (p.destino_tipo === "categoria") {
      const catId = Number(p.destino_valor) || 0;
      setCatalogCat(catId);
      setView("catalogo");
      if (catId) registrarEvento("click_categoria", catId, categories.find(c => c.id === catId)?.nombre);
    } else if (p.destino_tipo === "catalogo") {
      setCatalogCat(0);
      setView("catalogo");
    } else if (p.destino_tipo === "ofertas") {
      setView("ofertas");
    } else if (p.destino_tipo === "url" && p.destino_valor) {
      window.open(p.destino_valor, "_blank");
    }
  };

  return createPortal(
    <div className="oft-overlay" style={S.overlay} onClick={cerrar}>
      <div className="oft-qv-pop" style={{ background: WHITE, borderRadius: 18, maxWidth: 400, width: "90%", overflow: "hidden", position: "relative" }} onClick={e => e.stopPropagation()}>
        <button onClick={cerrar} className="oft-btn-press" aria-label="Cerrar" style={{ position: "absolute", top: 12, right: 12, zIndex: 2, background: "rgba(0,0,0,0.45)", border: "none", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <X size={16} color={WHITE} />
        </button>
        {popupActivo.imagen_url && (
          <img src={imagenOptimizada(popupActivo.imagen_url, 800)} alt={popupActivo.titulo} style={{ width: "100%", display: "block", maxHeight: 260, objectFit: "cover" }} />
        )}
        <div style={{ padding: "24px 24px 28px", textAlign: "center" }}>
          <div style={{ fontWeight: 900, fontSize: 20, marginBottom: popupActivo.mensaje ? 8 : 20 }}>{popupActivo.titulo}</div>
          {popupActivo.mensaje && <p style={{ color: GRAY3, fontSize: 14, marginBottom: 20, lineHeight: 1.5 }}>{popupActivo.mensaje}</p>}
          {popupActivo.destino_tipo && (
            <button onClick={irAlDestino} className="oft-btn-press" style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 13 }}>
              {popupActivo.texto_boton || "Ver más"}
            </button>
          )}
        </div>
      </div>
    </div>
  , document.body);
}

function PromoCarousel({ banners }) {
  const { setView, setCatalogCat, setQuickView, products, categories } = useApp();
  const [indice, setIndice] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [bannersVistos, setBannersVistos] = useState(() => new Set([0, 1])); // solo se descargan la foto actual y la siguiente
  const touchStartX = useRef(null);

  const activos = [...banners].filter(b => b.activo).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const total = activos.length;

  useEffect(() => {
    if (indice >= total) setIndice(0);
  }, [total]);

  useEffect(() => {
    if (total < 1) return;
    setBannersVistos(prev => {
      const n = new Set(prev); n.add(indice); n.add((indice + 1) % total);
      return n.size === prev.size ? prev : n;
    });
  }, [indice, total]);

  useEffect(() => {
    if (total <= 1 || pausado) return;
    const t = setInterval(() => setIndice(i => (i + 1) % total), 5000);
    return () => clearInterval(t);
  }, [total, pausado]);

  if (total === 0) return null;

  const irAlDestino = (b) => {
    if (b.destino_tipo === "producto") {
      const p = products.find(pr => String(pr.id) === String(b.destino_valor));
      if (p) setQuickView(p); else { setCatalogCat(0); setView("catalogo"); }
    } else if (b.destino_tipo === "categoria") {
      const catId = Number(b.destino_valor) || 0;
      setCatalogCat(catId);
      setView("catalogo");
      if (catId) registrarEvento("click_categoria", catId, categories.find(c => c.id === catId)?.nombre);
    } else if (b.destino_tipo === "ofertas") {
      setView("ofertas");
      registrarEvento("click_banner_ofertas");
    } else if (b.destino_tipo === "url" && b.destino_valor) {
      window.open(b.destino_valor, "_blank");
    } else {
      setCatalogCat(0);
      setView("catalogo");
    }
  };

  const onTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 40) {
      setIndice(i => diff > 0 ? (i - 1 + total) % total : (i + 1) % total);
    }
    touchStartX.current = null;
  };

  return (
    <div className="oft-carousel" onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}>
      <div className="oft-carousel-track" style={{ transform: `translateX(-${indice * 100}%)` }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {activos.map((b, idxB) => (
          <div key={b.id} className="oft-carousel-slide" onClick={() => irAlDestino(b)} role="button" tabIndex={0}>
            <img src={(idxB === 0 || bannersVistos.has(idxB)) ? imagenOptimizada(b.imagen_url, 1400) : undefined} alt={b.titulo || "Promoción"} loading={idxB === 0 ? "eager" : "lazy"} fetchpriority={idxB === 0 ? "high" : "auto"} decoding="async" />
            {(b.titulo || b.subtitulo) && (
              <div className="oft-carousel-caption">
                {b.titulo && <div className="oft-carousel-title">{b.titulo}</div>}
                {b.subtitulo && <div className="oft-carousel-subtitle">{b.subtitulo}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
      {total > 1 && (
        <div className="oft-carousel-dots">
          {activos.map((b, i) => (
            <button key={b.id} className={"oft-carousel-dot" + (i === indice ? " active" : "")} onClick={() => setIndice(i)} aria-label={`Ver promoción ${i + 1}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function HomeView() {
  const { setView, setCatalogCat, categories: categoriasConRevision, gruposCategorias, products, addToCart, banners } = useApp();
  const categories = categoriasConRevision.filter(c => !c.solo_admin); // la categoría "Nuevos de Odoo" es solo del admin
  // Ordena los destacados según el orden de categorías que configuraste en el
  // admin (Categorías > Orden de las categorías) -- se ve igual que antes, una
  // sola cuadrícula, solo que la SECUENCIA respeta ese orden. Los productos del
  // mismo Flex Pack además quedan uno al lado del otro.
  const ordenCategorias = new Map(categories.map((c, i) => [c.id, i]));
  const featured = agruparPorFlexPack(
    products.filter(p => p.activo && p.visible_web !== false && p.destacado)
      .sort((a, b) => (ordenCategorias.get(a.categoria_id) ?? 999) - (ordenCategorias.get(b.categoria_id) ?? 999))
  );
  const [catSheetAbierto, setCatSheetAbierto] = useState(false);
  const [grupoInicialSheet, setGrupoInicialSheet] = useState(null);
  const [destVisibles, centinelaDest] = useLoteProgresivo(featured.length, 12, "destacados");

  // Solo muestra grupos que de verdad tengan categorías adentro
  const gruposConCategorias = gruposCategorias.filter(g => categories.some(c => c.grupo_id === g.id));
  const sinGrupo = categories.filter(c => !c.grupo_id);

  const abrirGrupo = (grupo) => { setGrupoInicialSheet(grupo); setCatSheetAbierto(true); };
  const abrirCategoriaSuelta = (id) => {
    setCatalogCat(id); setView("catalogo");
    registrarEvento("click_categoria", id, categories.find(c => c.id === id)?.nombre);
  };

  return (
    <>
      {/* CARRUSEL DE PROMOCIONES — el fondo cubre todo el ancho, el contenido se queda centrado */}
      <div className="oft-carousel-section">
        <div className="oft-carousel-wrap">
          <PromoCarousel banners={banners} />
        </div>
      </div>

      {/* BARRA DE MARCA + ACCIONES — complementa el carrusel, minimalista y oscura */}
      <div className="oft-cta-bar">
        <div className="oft-cta-tag"><Zap size={11} strokeWidth={2.5} /> Distribuidora · Panamá</div>
        <h1 className="oft-cta-title">Compra más <span>·</span> Crece más</h1>
        <div className="oft-cta-actions">
          <button className="oft-cta-btn-primary" onClick={() => { setCatalogCat(0); setView("catalogo"); }}>Ver catálogo</button>
          <button className="oft-cta-btn-whatsapp" onClick={() => { registrarEvento("consulta_whatsapp", null, "Quiero hacer un pedido (inicio)"); window.open(`https://wa.me/${WA_NUMBER}?text=Hola%20Ofertodo%2C%20quiero%20hacer%20un%20pedido`, "_blank"); }}>
            <MessageCircle size={16} strokeWidth={2.2} /> Consultar por WhatsApp
          </button>
        </div>
      </div>
      <div className="oft-infobar" style={{ background: RED, color: WHITE, padding: "10px 24px", display: "flex", gap: 32, justifyContent: "center", flexWrap: "wrap", fontSize: 13, fontWeight: 600 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Package size={15} strokeWidth={2.2} /> Pieza · Media docena · Docena</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Truck size={15} strokeWidth={2.2} /> Envíos a todo Panamá</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><MessageCircle size={15} strokeWidth={2.2} /> WhatsApp disponible</span>
      </div>

      {/* CATEGORÍAS */}
      <div className="oft-section" style={{ ...S.section, paddingBottom: 0 }}>
        <div className="oft-sec-head"><span /><div><h2>Categorías</h2><p>Elige un grupo y encuentra lo que tu negocio necesita</p></div></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 14 }}>
          {gruposConCategorias.map((g, i) => {
            const primeraCatDelGrupo = categories.find(c => c.grupo_id === g.id);
            const cantidad = categories.filter(c => c.grupo_id === g.id).length;
            // Usa el ícono propio del grupo si lo subiste; si no, toma prestado el de su primera categoría
            const iconoParaMostrar = g.icono_url ? { icono_url: g.icono_url, nombre: g.nombre } : primeraCatDelGrupo;
            return (
              <div key={"grupo-" + g.id} onClick={() => abrirGrupo(g)} className="oft-btn-press oft-group-card" style={{ animationDelay: `${Math.min(i * 0.06, 0.4)}s` }}>
                <div className="oft-group-card-icon"><CategoryIcon cat={iconoParaMostrar} size={24} color={RED} /></div>
                <div style={{ fontWeight: 800, fontSize: 14, marginTop: 10 }}>{g.nombre}</div>
                <div style={{ fontSize: 11, color: GRAY3, marginTop: 2 }}>{cantidad} categorías</div>
                <ChevronRight size={14} color={GRAY3} className="oft-group-card-chevron" />
              </div>
            );
          })}
          {sinGrupo.map((c, i) => (
            <div key={c.id} onClick={() => abrirCategoriaSuelta(c.id)} className="oft-btn-press oft-group-card" style={{ animationDelay: `${Math.min((i + gruposConCategorias.length) * 0.06, 0.4)}s` }}>
              <div className="oft-group-card-icon"><CategoryIcon cat={c} size={24} color={RED} /></div>
              <div style={{ fontWeight: 800, fontSize: 14, marginTop: 10 }}>{c.nombre}</div>
            </div>
          ))}
        </div>
      </div>
      {catSheetAbierto && (
        <CategoriaSheet
          categorias={categories}
          gruposCategorias={gruposCategorias}
          seleccionadaId={0}
          grupoInicial={grupoInicialSheet}
          onSeleccionar={(id) => {
            setCatalogCat(id); setView("catalogo"); setCatSheetAbierto(false);
            if (id) registrarEvento("click_categoria", id, categories.find(c => c.id === id)?.nombre);
          }}
          onClose={() => setCatSheetAbierto(false)}
        />
      )}

      {/* DESTACADOS */}
      {featured.length > 0 && (
        <div className="oft-section" style={S.section}>
          <div className="oft-sec-head"><span /><div><h2>Productos destacados</h2><p>Lo más pedido por nuestros clientes</p></div></div>
          <div className="oft-prod-grid" style={S.prodGrid}>
            {featured.slice(0, destVisibles).map((p, i) => (
              <div key={p.id} className="oft-prod-anim" style={{ animationDelay: `${i < 12 ? Math.min(i * 0.08, 0.5) : 0}s`, height: "100%" }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          {destVisibles < featured.length && <div ref={centinelaDest} aria-hidden="true" style={{ height: 1 }} />}
        </div>
      )}

      {/* CTA FOOTER */}
      <div style={{ background: BLACK, color: WHITE, padding: "48px 24px", textAlign: "center" }}>
        <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 12 }}>¿Listo para hacer tu pedido?</div>
        <p style={{ color: "#aaa", marginBottom: 24 }}>Explora todo nuestro catálogo o escríbenos directamente</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button style={{ ...S.btnRed, padding: "14px 28px" }} onClick={() => { setCatalogCat(0); setView("catalogo"); }}>Ver Catálogo</button>
          <button style={{ ...S.btnWA, padding: "14px 24px" }} onClick={() => { registrarEvento("consulta_whatsapp", null, "Contacto general"); window.open(`https://wa.me/${WA_NUMBER}`, "_blank"); }}><MessageCircle size={16} strokeWidth={2.2} /> WhatsApp</button>
        </div>
      </div>

      {/* FOOTER */}
      <footer style={{ background: "#0a0a0a", color: WHITE, padding: "32px 24px" }}>
        <div style={{ display: "flex", gap: 40, flexWrap: "wrap", justifyContent: "space-between", maxWidth: 900, margin: "0 auto" }}>
          <div><Logo height={26} /><p style={{ color: "#aaa", fontSize: 13, marginTop: 10, maxWidth: 220 }}>Distribuidora · Panamá. Compra más, crece más.</p></div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>Contacto</div>
            <div style={{ fontSize: 13, color: "#aaa", lineHeight: 2.2 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><MessageCircle size={14} /> WhatsApp: +507 6720-0474</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><User size={14} /> soporte@ofertodo.com.pa</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><MapPin size={14} /> Colón, Panamá</div>
            </div>
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>Envíos</div>
            <div style={{ fontSize: 13, color: "#aaa", lineHeight: 2.2 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Truck size={14} /> A todo Panamá</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Package size={14} /> Compra desde 1 pieza</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Zap size={14} /> Despacho rápido</div>
            </div>
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>Legal</div>
            <div style={{ fontSize: 13, color: "#aaa", lineHeight: 2.2, display: "flex", flexDirection: "column", gap: 2 }}>
              <span onClick={() => setView("terminos")} style={{ cursor: "pointer" }}>Términos y Condiciones</span>
              <span onClick={() => setView("devoluciones")} style={{ cursor: "pointer" }}>Devoluciones</span>
              <span onClick={() => setView("privacidad")} style={{ cursor: "pointer" }}>Privacidad</span>
            </div>
          </div>
        </div>
        <div style={{ textAlign: "center", marginTop: 24, fontSize: 12, color: "#444", borderTop: "1px solid #222", paddingTop: 16 }}>© 2026 Ofertodo · Panamá</div>
      </footer>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
//  SELECTOR DE PRESENTACIÓN + CANTIDAD ANIMADO
// ═══════════════════════════════════════════════════════════════
// Precio para los bloques de presentación: sin ".00" cuando es exacto ($100), con decimales si los tiene ($54.50)
const precioChip = (n) => { const v = Number(n) || 0; return Number.isInteger(Math.round(v * 100) / 100) ? v.toLocaleString("en-US") : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

function QtySelector({ product, pres, setPres, count, setCount, size = "normal" }) {
  const { showToast } = useApp();
  const [bump, setBump] = useState(false);
  const triggerBump = () => { setBump(true); setTimeout(() => setBump(false), 280); };

  const big = size === "big";
  const btnSize = big ? 42 : 36;
  const numFont = big ? 24 : 20;

  // Modalidad de venta del producto -- 'estandar' (Pieza/Media Docena/Docena =
  // 1/6/12) o 'perfumeria' (Pieza/3 Piezas/6 Piezas = 1/3/6), para productos
  // costosos que se venden distinto. Los campos de precio y las claves internas
  // ("pieza"/"media"/"docena") son las mismas -- solo cambia cuánto representa
  // cada una y cómo se le llama en pantalla.
  const esPerfumeria = product.modalidad_presentacion === "perfumeria";
  const piezasMedia = esPerfumeria ? 3 : 6;
  const piezasDocena = esPerfumeria ? 6 : 12;
  const etiquetaMedia = esPerfumeria ? "3 Piezas" : "½ Doc";
  const etiquetaDocena = esPerfumeria ? "6 Piezas" : "Docena";

  // El stock por docena/media docena solo aplica a productos PROPIOS con stock sincronizado
  // de Odoo — los de proveedor (bajo pedido) nunca se restringen por este motivo.
  // Aplica reglas de stock si es producto propio, O si es de proveedor pero ya lo tenemos en stock físico
  const respetaStockQty = (!product.proveedor_id || product.tiene_stock_fisico) && product.stock_actualizado_at;
  const stockConocido = respetaStockQty ? stockWeb(product) : null;
  const sinPrecioPieza = !presVendible(product, "pieza");
  const sinPrecioMedia = !presVendible(product, "media");
  const sinPrecioDocena = !presVendible(product, "docena");
  const docenaDeshabilitada = sinPrecioDocena || (stockConocido !== null && stockConocido < piezasDocena);
  const mediaDeshabilitada = sinPrecioMedia || (stockConocido !== null && stockConocido < piezasMedia);

  // Cuántas unidades de la presentación ELEGIDA caben en el stock real -- así el
  // botón "+" nunca deja seleccionar más de lo que hay, en vez de solo avisar
  // después al agregarlo al carrito.
  const piezasPorUnidadActual = pres === "docena" ? piezasDocena : pres === "media" ? piezasMedia : 1;
  const maxUnidadesActual = stockConocido !== null ? Math.max(1, Math.floor(stockConocido / piezasPorUnidadActual)) : Infinity;
  const enElMaximo = stockConocido !== null && count >= maxUnidadesActual;

  const change = (delta) => {
    setCount(prev => {
      const siguiente = Math.max(1, prev + delta);
      // Justo al topar con el límite (no en cada clic después, ya que el botón
      // queda deshabilitado) -- se avisa arriba, en el mismo cuadro negro que
      // usa "agregado al pedido", no como texto aparte debajo del contador.
      if (siguiente > maxUnidadesActual) {
        showToast(`Es lo máximo disponible en stock (${maxUnidadesActual})`);
        return maxUnidadesActual;
      }
      return siguiente;
    });
    triggerBump();
  };

  const presentaciones = [
    { key: "pieza", label: "Pieza", precio: Number(product.precio_pieza), porPieza: Number(product.precio_pieza), disabled: sinPrecioPieza },
    { key: "media", label: etiquetaMedia, precio: Number(product.precio_media_docena), porPieza: Number(product.precio_media_docena) / piezasMedia, disabled: mediaDeshabilitada },
    { key: "docena", label: etiquetaDocena, precio: Number(product.precio_docena), porPieza: Number(product.precio_docena) / piezasDocena, disabled: docenaDeshabilitada },
  ];

  // Si la opción seleccionada deja de estar disponible (por stock bajo), cambia sola a
  // la siguiente mejor opción disponible — nunca deja al cliente "atascado" en una opción
  // que ya no se puede comprar. Usa useLayoutEffect (no useEffect) a propósito: corre
  // ANTES de que el navegador pinte el cuadro, así nunca se alcanza a ver, ni por un
  // instante, el Total calculado con una presentación que ya se ve bloqueada/"No
  // disponible" en los chips -- ambas partes cambian juntas, en el mismo cuadro.
  useLayoutEffect(() => {
    const actual = presentaciones.find(p => p.key === pres);
    if (actual?.disabled) {
      // Orden de preferencia: la más cercana a la elegida, luego las demás; si ninguna
      // está disponible (sin precio o sin stock) vuelve a "pieza" y el botón de agregar
      // queda en "No disponible" / "Agotado".
      const orden = pres === "docena" ? ["media", "pieza"] : pres === "media" ? ["pieza", "docena"] : ["media", "docena"];
      const siguiente = orden.find(k => !presentaciones.find(p => p.key === k)?.disabled) || "pieza";
      if (siguiente !== pres) {
        setPres(siguiente);
        setCount(1); // mismo comportamiento que un cambio manual de presentación
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pres, docenaDeshabilitada, mediaDeshabilitada, sinPrecioPieza]);

  return (
    <div>
      {/* SELECTOR DE PRESENTACIÓN */}
      <div className="oft-pres-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 12, alignItems: "stretch" }}>
        {presentaciones.map(p => {
          const active = pres === p.key && !p.disabled;
          return (
            <button key={p.key}
              onClick={() => { if (p.disabled) return; setPres(p.key); setCount(1); triggerBump(); }}
              disabled={p.disabled}
              className={"oft-pres-chip oft-btn-press" + (big ? " oft-pres-big" : "")}
              style={{
                padding: big ? "12px 4px" : "10px 2px", borderRadius: 12,
                border: `2px solid ${p.disabled ? GRAY2 : (active ? RED : GRAY2)}`,
                background: p.disabled ? GRAY : (active ? "#FFF5F5" : WHITE),
                cursor: p.disabled ? "not-allowed" : "pointer", transition: "all 0.18s",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
                minWidth: 0, width: "100%", boxSizing: "border-box",
                opacity: p.disabled ? 0.6 : 1,
              }}
            >
              <div className="oft-pres-label" style={{ fontWeight: 800, color: p.disabled ? GRAY3 : (active ? RED : BLACK), textAlign: "center", width: "100%", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden" }}>{p.label}</div>
              {p.disabled
                ? <div style={{ fontSize: 10, fontWeight: 700, color: GRAY3, textAlign: "center", width: "100%", lineHeight: 1.2 }}>No disponible</div>
                : <div className="oft-pres-price" style={{ fontWeight: 900, color: active ? RED : BLACK, textAlign: "center", width: "100%", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden" }}>${precioChip(p.precio)}</div>
              }
            </button>
          );
        })}
      </div>

      {/* CONTADOR DE CANTIDAD */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: WHITE, border: `1.5px solid ${GRAY2}`, borderRadius: 12, padding: big ? 8 : 6 }}>
        <button
          onClick={() => change(-1)}
          className="oft-qty-btn oft-btn-press"
          style={{ width: btnSize, height: btnSize, borderRadius: 10, border: `2px solid ${GRAY2}`, background: WHITE, color: count <= 1 ? GRAY3 : BLACK, fontSize: 20, fontWeight: 700, cursor: count <= 1 ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, lineHeight: 1 }}
          disabled={count <= 1}
          aria-label="Quitar uno"
        >−</button>

        <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
          <div className={bump ? "oft-qty-bump" : ""} style={{ fontSize: numFont, fontWeight: 900, color: BLACK, lineHeight: 1 }}>{count}</div>
          <div style={{ fontSize: 10, color: GRAY3, fontWeight: 600, marginTop: 2 }}>{presLabelPlural(pres, count, product)}</div>
        </div>

        <button
          onClick={() => change(1)}
          className="oft-qty-btn oft-btn-press"
          style={{ width: btnSize, height: btnSize, borderRadius: 10, border: "none", background: enElMaximo ? GRAY2 : `linear-gradient(135deg, ${RED}, ${RED_D})`, color: enElMaximo ? GRAY3 : WHITE, fontSize: 20, fontWeight: 700, cursor: enElMaximo ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, lineHeight: 1, boxShadow: enElMaximo ? "none" : "0 2px 8px rgba(227,30,36,0.3)" }}
          disabled={enElMaximo}
          aria-label="Agregar uno"
        >+</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  FLEX PACK — insignia + panel para armar un paquete mezclado de
//  varios productos del mismo grupo, a precio compartido x3/x6.
// ═══════════════════════════════════════════════════════════════
function FlexPackBadge({ onAbrir, tamano = "normal" }) {
  const chico = tamano === "chico";
  return (
    <button onClick={onAbrir} className="oft-btn-press oft-flexpack-badge"
      style={{ display: "inline-flex", alignItems: "center", gap: chico ? 5 : 7, padding: chico ? "5px 10px" : "7px 14px", borderRadius: 999, border: `1.5px solid ${RED}`, background: WHITE, color: RED, fontWeight: 800, fontSize: chico ? 11 : 12.5, cursor: "pointer" }}>
      <img src={FLEXPACK_ICON_URL} alt="" style={{ width: chico ? 14 : 17, height: chico ? 14 : 17, objectFit: "contain" }} />
      Crear Flex Pack
    </button>
  );
}

function FilaProductoFlexPack({ producto, cantidad, onCambiar, espacioDisponibleGlobal }) {
  const stockConocido = producto.stock_actualizado_at ? stockWeb(producto) : null;
  const maxPorStock = stockConocido !== null ? stockConocido : Infinity;
  const maxAquí = Math.min(maxPorStock, cantidad + espacioDisponibleGlobal);
  const sinStock = stockConocido !== null && stockConocido <= 0;
  const enElTope = cantidad >= maxAquí;

  return (
    <div className="oft-fade-in" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", borderBottom: `1px solid ${GRAY}`, opacity: sinStock ? 0.5 : 1 }}>
      {producto.imagen_url ? (
        <img src={imagenOptimizada(producto.imagen_url, 120)} alt="" loading="lazy" decoding="async" style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
      ) : (
        <div style={{ width: 52, height: 52, borderRadius: 10, background: GRAY, flexShrink: 0 }} />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{producto.nombre}</div>
        <div style={{ fontSize: 11.5, color: GRAY3 }}>
          {sinStock ? "Sin stock por ahora" : stockConocido !== null ? `${stockConocido} disponibles` : "Disponible"}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <button onClick={() => onCambiar(-1)} disabled={cantidad <= 0} className="oft-btn-press"
          style={{ width: 28, height: 28, borderRadius: 8, border: `1.5px solid ${GRAY2}`, background: WHITE, color: cantidad <= 0 ? GRAY2 : BLACK, fontSize: 16, fontWeight: 700, cursor: cantidad <= 0 ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
        <span style={{ fontWeight: 900, fontSize: 15, minWidth: 16, textAlign: "center" }}>{cantidad}</span>
        <button onClick={() => onCambiar(1)} disabled={enElTope || sinStock} className="oft-btn-press"
          style={{ width: 28, height: 28, borderRadius: 8, border: "none", background: (enElTope || sinStock) ? GRAY2 : RED, color: (enElTope || sinStock) ? GRAY3 : WHITE, fontSize: 16, fontWeight: 700, cursor: (enElTope || sinStock) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
      </div>
    </div>
  );
}

function PanelFlexPack({ grupo, onClose }) {
  const { products, agregarFlexPackAlCarrito, showToast } = useApp();
  const isMobile = useIsMobile();
  const [mostrandoIntro, setMostrandoIntro] = useState(true);
  const [targetElegido, setTargetElegido] = useState(null); // null | { modalidad, pres, piezas, etiqueta, detalle }
  const [cantidades, setCantidades] = useState({}); // { productoId: cantidad }

  useEffect(() => {
    const t = setTimeout(() => setMostrandoIntro(false), 900);
    return () => clearTimeout(t);
  }, []);

  const todosLosProductosDelGrupo = products.filter(p => p.flexpack_grupo_id === grupo.id && p.activo);
  const tieneEstandar = todosLosProductosDelGrupo.some(p => p.modalidad_presentacion !== "perfumeria");
  const tienePerfumeria = todosLosProductosDelGrupo.some(p => p.modalidad_presentacion === "perfumeria");

  // Siempre se elige primero la meta exacta (Media Docena, Docena, 3 Piezas o 6
  // Piezas) -- así el cliente sabe desde el principio qué está armando, sin que
  // la meta cambie a medio camino ni haya que adivinar.
  const opciones = [
    ...(tieneEstandar ? [
      { modalidad: "estandar", pres: "media", piezas: 6, etiqueta: "Media Docena", detalle: "6 piezas mezcladas como quieras" },
      { modalidad: "estandar", pres: "docena", piezas: 12, etiqueta: "Docena", detalle: "12 piezas mezcladas como quieras" },
    ] : []),
    ...(tienePerfumeria ? [
      { modalidad: "perfumeria", pres: "media", piezas: 3, etiqueta: "3 Piezas", detalle: "3 piezas mezcladas como quieras" },
      { modalidad: "perfumeria", pres: "docena", piezas: 6, etiqueta: "6 Piezas", detalle: "6 piezas mezcladas como quieras" },
    ] : []),
  ];

  // Cuánto se podría llegar a juntar entre TODOS los productos de una
  // modalidad, como máximo -- si un producto no tiene stock sincronizado (es
  // "bajo pedido"), cuenta como ilimitado.
  const calcularStockMaximo = (modalidad, pres) => {
    // Solo cuentan los productos que SÍ tienen precio en esa presentación (3/6 piezas o ½ docena/docena):
    // un producto sin precio no se puede meter a un Flex Pack, porque saldría gratis.
    const productosDeEsaModalidad = todosLosProductosDelGrupo.filter(p =>
      (modalidad === "perfumeria" ? p.modalidad_presentacion === "perfumeria" : p.modalidad_presentacion !== "perfumeria")
      && presVendible(p, pres)
    );
    return productosDeEsaModalidad.reduce((suma, p) => {
      if (suma === Infinity) return suma;
      if (!p.stock_actualizado_at) return Infinity;
      return suma + stockWeb(p);
    }, 0);
  };

  const productosDelGrupo = targetElegido ? todosLosProductosDelGrupo.filter(p =>
    (targetElegido.modalidad === "perfumeria" ? p.modalidad_presentacion === "perfumeria" : p.modalidad_presentacion !== "perfumeria")
    && presVendible(p, targetElegido.pres)
  ) : [];

  // Si ni sumando todo el stock de este grupo alcanza la meta elegida, no tiene
  // caso dejar que el cliente empiece a armarlo -- se avisa de una vez.
  const stockMaximoTotal = targetElegido ? calcularStockMaximo(targetElegido.modalidad, targetElegido.pres) : Infinity;
  const sinStockSuficiente = targetElegido ? stockMaximoTotal < targetElegido.piezas : false;

  const totalPiezas = Object.values(cantidades).reduce((s, c) => s + c, 0);
  const completo = targetElegido ? totalPiezas === targetElegido.piezas : false;

  // El precio no es un número fijo -- se suma, producto por producto, el precio
  // que YA tiene cada uno para esa presentación (media docena o docena),
  // dividido entre sus piezas, multiplicado por cuántas se eligieron de ese
  // producto. Así, si un perfume cuesta distinto que otro, el total simplemente
  // refleja lo que corresponde a cada uno.
  const precioActual = targetElegido ? Object.entries(cantidades).reduce((suma, [productId, cantidad]) => {
    if (cantidad <= 0) return suma;
    const prod = productosDelGrupo.find(p => p.id === Number(productId));
    if (!prod) return suma;
    const piezasPorUnidad = presToPiezas(targetElegido.pres, 1, prod);
    const precioPorPieza = presUnitPrice(prod, targetElegido.pres) / piezasPorUnidad;
    return suma + precioPorPieza * cantidad;
  }, 0) : null;

  // Lo que costaría exactamente lo mismo que ya eligió, pero comprado pieza por
  // pieza (precio normal, sin el descuento del Flex Pack) -- así se puede
  // mostrar cuánto se está ahorrando, sin que el cliente tenga que calcularlo.
  // Se calcula siempre (no solo al completar), para dar una referencia mientras
  // sigue armando el paquete.
  const precioRegular = targetElegido ? Object.entries(cantidades).reduce((suma, [productId, cantidad]) => {
    if (cantidad <= 0) return suma;
    const prod = productosDelGrupo.find(p => p.id === Number(productId));
    if (!prod) return suma;
    return suma + Number(prod.precio_pieza || 0) * cantidad;
  }, 0) : null;
  const ahorro = (completo && precioActual != null && precioRegular != null) ? Math.max(0, precioRegular - precioActual) : null;
  const ahorroPorcentaje = (ahorro != null && precioRegular > 0) ? Math.round((ahorro / precioRegular) * 100) : null;

  const espacioDisponibleGlobal = targetElegido ? targetElegido.piezas - totalPiezas : 0;

  const cambiarCantidad = (productoId, delta) => {
    setCantidades(prev => {
      const actual = prev[productoId] || 0;
      const nueva = Math.max(0, actual + delta);
      if (delta > 0 && totalPiezas >= targetElegido.piezas) return prev; // ya está al tope de la meta elegida
      return { ...prev, [productoId]: nueva };
    });
  };

  const elegirTarget = (opcion) => { setCantidades({}); setTargetElegido(opcion); };
  const volverAElegir = () => { setTargetElegido(null); setCantidades({}); };

  const confirmar = () => {
    if (!completo) return;
    // Seguro extra: nunca se agrega un Flex Pack con precio 0 o inválido.
    if (!(Number(precioActual) > 0)) { showToast("Este Flex Pack no está disponible por ahora"); return; }
    agregarFlexPackAlCarrito(grupo, cantidades, productosDelGrupo, precioActual, totalPiezas);
    onClose();
  };

  return createPortal(
    <div className="oft-overlay" style={S.overlay} onClick={onClose}>
      <div className={isMobile ? "oft-sheet-slide" : "oft-qv-pop"} style={{ ...S.modal, maxWidth: 480, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "88vh" }} onClick={e => e.stopPropagation()}>

        {mostrandoIntro ? (
          <div style={{ padding: "60px 24px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, minHeight: 260 }}>
            <img src={FLEXPACK_ICON_URL} alt="Flex Pack" className="oft-flexpack-logo-intro" style={{ width: 76, height: 76, objectFit: "contain" }} />
            <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: 0.3 }}>Flex Pack</div>
            <div style={{ fontSize: 12.5, color: GRAY3 }}>Arma tu paquete como quieras</div>
          </div>
        ) : !targetElegido ? (
          <div style={{ padding: "26px 20px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <img src={FLEXPACK_ICON_URL} style={{ width: 24, height: 24, objectFit: "contain", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 15.5 }}>¿Cuánto quieres armar?</div>
                <div style={{ fontSize: 11.5, color: GRAY3 }}>{grupo.nombre}</div>
              </div>
              <button onClick={onClose} className="oft-btn-press" style={{ background: GRAY, border: "none", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><X size={15} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {opciones.map((op, i) => {
                const alcanza = calcularStockMaximo(op.modalidad, op.pres) >= op.piezas;
                return (
                  <button key={op.etiqueta} onClick={() => alcanza && elegirTarget(op)} disabled={!alcanza} className="oft-btn-press oft-flexpack-track-card" style={{ animationDelay: `${0.05 + i * 0.05}s`, opacity: alcanza ? 1 : 0.55, cursor: alcanza ? "pointer" : "not-allowed" }}>
                    <div className="oft-flexpack-track-num" style={!alcanza ? { background: GRAY2, color: GRAY3, boxShadow: "none" } : undefined}>{op.piezas}</div>
                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                      <div style={{ fontWeight: 800, fontSize: 14.5 }}>{op.etiqueta}</div>
                      <div style={{ fontSize: 11.5, color: alcanza ? GRAY3 : "#92400E", fontWeight: alcanza ? 400 : 700 }}>{alcanza ? op.detalle : "Sin stock suficiente por ahora"}</div>
                    </div>
                    {alcanza && <ChevronRight size={16} color={GRAY3} style={{ flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            <div style={{ padding: "18px 20px 14px", borderBottom: `1px solid ${GRAY2}`, display: "flex", alignItems: "center", gap: 10 }}>
              <button onClick={volverAElegir} className="oft-btn-press" style={{ background: GRAY, border: "none", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><ArrowLeft size={15} /></button>
              <img src={FLEXPACK_ICON_URL} style={{ width: 26, height: 26, objectFit: "contain", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 15.5 }}>Flex Pack · {targetElegido.etiqueta}</div>
                <div style={{ fontSize: 11.5, color: GRAY3 }}>{grupo.nombre} · mezcla como quieras</div>
              </div>
              <button onClick={onClose} className="oft-btn-press" style={{ background: GRAY, border: "none", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><X size={15} /></button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "4px 20px" }}>
              {sinStockSuficiente && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10, background: "#FEF3C7", borderRadius: 12, padding: 14, margin: "12px 0" }}>
                  <AlertCircle size={18} color="#92400E" style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13.5, color: "#92400E" }}>Sin stock suficiente para completar {targetElegido.etiqueta}</div>
                    <div style={{ fontSize: 12, color: "#92400E", marginTop: 2 }}>Entre todos los productos de este grupo solo hay {stockMaximoTotal} disponibles -- no alcanza para {targetElegido.piezas}. Prueba con la otra opción si hay, o vuelve más tarde.</div>
                  </div>
                </div>
              )}
              {productosDelGrupo.length === 0 ? (
                <div style={{ padding: "30px 0", textAlign: "center", color: GRAY3, fontSize: 13 }}>Este grupo todavía no tiene productos disponibles.</div>
              ) : productosDelGrupo.map(p => (
                <FilaProductoFlexPack key={p.id} producto={p} cantidad={cantidades[p.id] || 0}
                  espacioDisponibleGlobal={espacioDisponibleGlobal}
                  onCambiar={(delta) => cambiarCantidad(p.id, delta)} />
              ))}
            </div>

            <div style={{ padding: "16px 20px 20px", borderTop: `1px solid ${GRAY2}`, background: GRAY }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: completo ? "#0A9D4F" : GRAY3, display: "flex", alignItems: "center", gap: 5 }}>
                  {completo && <CheckCircle2Icon />} {completo ? "Flex Pack completo" : `${totalPiezas} de ${targetElegido.piezas} piezas`}
                </span>
                {completo && precioActual != null && <span style={{ fontWeight: 900, fontSize: 17, color: RED }}>${precioActual.toFixed(2)}</span>}
              </div>
              <div style={{ height: 8, borderRadius: 5, background: GRAY2, overflow: "hidden" }}>
                <div className={completo ? "oft-flexpack-bar-completo" : ""} style={{ height: "100%", width: `${Math.min(100, (totalPiezas / targetElegido.piezas) * 100)}%`, background: completo ? "#0A9D4F" : RED, borderRadius: 5, transition: "width 0.35s cubic-bezier(0.16,1,0.3,1)" }} />
              </div>
              {!completo && (
                <div style={{ fontSize: 11.5, color: GRAY3, marginTop: 6 }}>
                  Agrega {targetElegido.piezas - totalPiezas} más para completar tu {targetElegido.etiqueta}
                  {totalPiezas > 0 && precioRegular > 0 && <span> · A precio normal: ${precioRegular.toFixed(2)}</span>}
                </div>
              )}
              {completo && ahorro != null && ahorro > 0 && (
                <div className="oft-fade-in" style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, background: "#E8F5E9", borderRadius: 9, padding: "7px 11px" }}>
                  <Zap size={14} color="#0A9D4F" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: "#0A9D4F", fontWeight: 700 }}>
                    Ahorras ${ahorro.toFixed(2)}{ahorroPorcentaje != null ? ` (${ahorroPorcentaje}%)` : ""} comparado con comprarlo por pieza
                  </span>
                </div>
              )}
              <button onClick={confirmar} disabled={!completo} className="oft-btn-press"
                style={{ width: "100%", marginTop: 12, padding: 14, borderRadius: 12, border: "none", background: completo ? RED : GRAY2, color: completo ? WHITE : GRAY3, fontWeight: 800, fontSize: 14.5, cursor: completo ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                Agregar Flex Pack al carrito
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
function CheckCircle2Icon() { return <CheckCircle2 size={14} color="#0A9D4F" />; }

// ═══════════════════════════════════════════════════════════════
//  SELECTOR DE TALLA Y COLOR (animado) — solo "Por pieza"
// ═══════════════════════════════════════════════════════════════
// Mapa de colores comunes en español → hex (para el puntito de color)

function VariantPicker({ product, talla, setTalla, color, setColor }) {
  const tallas = (product.tallas || "").split(",").map(s => s.trim()).filter(Boolean);
  const colores = (product.colores || "").split(",").map(s => s.trim()).filter(Boolean);
  const showTallas = product.tiene_tallas && tallas.length > 0;
  const showColores = product.tiene_colores && colores.length > 0;
  if (!showTallas && !showColores) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {showTallas && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: GRAY3, marginBottom: 5 }}>Talla</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {tallas.map(t => {
              const active = talla === t;
              return (
                <button key={t} onClick={() => setTalla(active ? "" : t)} className="oft-btn-press"
                  style={{ minWidth: 34, padding: "5px 9px", borderRadius: 8, border: `2px solid ${active ? RED : GRAY2}`, background: active ? RED : WHITE, color: active ? WHITE : BLACK, fontWeight: 800, fontSize: 12, cursor: "pointer", transition: "all 0.15s" }}>
                  {t}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {showColores && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: GRAY3, marginBottom: 5 }}>Color</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {colores.map(c => {
              const active = color === c;
              return (
                <button key={c} onClick={() => setColor(active ? "" : c)} className="oft-btn-press oft-color-chip"
                  title={c}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px 4px 5px", borderRadius: 20, border: `2px solid ${active ? RED : GRAY2}`, background: active ? "#FFF5F5" : WHITE, cursor: "pointer", transition: "all 0.15s", transform: active ? "scale(1.05)" : "scale(1)" }}>
                  <span style={{ width: 16, height: 16, borderRadius: "50%", background: colorToHex(c), border: `1px solid ${GRAY2}`, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: active ? RED : BLACK }}>{nombreColorLimpio(c)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  DISTRIBUCIÓN DE TALLA/COLOR (info al cliente en media docena/docena)
//  Colapsada por defecto: el cliente hace click para verla.
//  Usa el mismo patrón de animación liviano que el resto de la app
//  (montar/desmontar + .oft-detail-open) en vez de animar grid-template-rows,
//  que en celular se sentía lento por el reflow continuo.
// ═══════════════════════════════════════════════════════════════
function DistribucionInfo({ product, pres, count }) {
  const [open, setOpen] = useState(false);
  if (pres === "pieza") return null;
  const distDocena = parseDistribucion(product.distribucion_docena);
  if (totalDistribucion(distDocena) === 0) return null;

  const eje = product.distribucion_eje === "color" ? "color" : "talla";
  const dist = pres === "docena" ? distDocena : mediaDocenaDesdeDistribucion(distDocena);
  const entradas = Object.entries(dist).filter(([, qty]) => Number(qty) > 0);
  if (entradas.length === 0) return null;

  return (
    <div style={{ marginTop: 8, border: `1px solid ${GRAY2}`, borderRadius: 8, overflow: "hidden", background: WHITE }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="oft-btn-press"
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", border: "none", padding: "8px 10px", cursor: "pointer", fontSize: 11, fontWeight: 800, color: BLACK, WebkitTapHighlightColor: "transparent" }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Tag size={13} color={RED} /> Ver distribución por {presLabel(pres)} ({eje === "color" ? "colores" : "tallas"})
        </span>
        <ChevronDown size={15} color={GRAY3} style={{ transition: "transform 0.2s ease", transform: open ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }} />
      </button>
      {open && (
        <div className="oft-detail-open" style={{ display: "flex", flexWrap: "wrap", gap: 5, padding: "0 10px 10px" }}>
          {entradas.map(([v, qty]) => (
            <span key={v} className="oft-chip-pop" style={{ background: GRAY, border: `1px solid ${GRAY2}`, borderRadius: 6, padding: "2px 7px", fontWeight: 700, fontSize: 11, color: BLACK }}>
              {Number(qty) * count}× {v}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  PRODUCT CARD
// ═══════════════════════════════════════════════════════════════
function ProductCard({ product }) {
  const { addToCart, showToast, setQuickView, flexpackGrupos, campanaActiva, setView, products } = useApp();
  useEffect(() => { precargarSugerenciasDeGrupo(product, products); }, [product.categoria_id, product.flexpack_grupo_id]);
  const [pres, setPres] = useState("docena"); // siempre abre en Docena por defecto, incluso si "venta_por_unidad" está activo
  const [count, setCount] = useState(1);
  const [added, setAdded] = useState(false);
  const [talla, setTalla] = useState("");
  const [color, setColor] = useState("");
  const [mostrarFlexPack, setMostrarFlexPack] = useState(false);
  const grupoFlexPack = product.flexpack_grupo_id ? flexpackGrupos.find(g => g.id === product.flexpack_grupo_id) : null;
  const total = presTotal(product, pres, count);
  const imgUrl = product.imagen_url ? imagenOptimizada(product.imagen_url, 400) : null;
  const coloresDisponibles = product.tiene_colores ? (product.colores || "").split(",").map(s => s.trim()).filter(Boolean) : [];
  const btnRef = useRef(null);
  // Solo bloqueamos la compra cuando se agota un producto PROPIO (sin proveedor).
  // Los productos de proveedor externo siempre se pueden comprar — el stock ahí
  // se maneja yendo a comprarle al proveedor cuando llega el pedido.
  const respetaStock = (!product.proveedor_id || product.tiene_stock_fisico);
  const agotadoBloqueado = respetaStock && product.stock_actualizado_at && stockWeb(product) <= 0;
  // Sin precio en la presentación elegida (o en ninguna) => NO se puede comprar: se muestra "No disponible", nunca $0.
  const sinPrecio = !presVendible(product, pres);
  const noVendible = agotadoBloqueado || sinPrecio;
  // Aviso de oferta: si este producto está en una oferta vigente, se avisa con una franja discreta bajo el nombre.
  // No cambia el precio ni el total de la tarjeta (el catálogo sigue vendiendo a precio normal): la oferta se compra en la página de Ofertas.
  const ofertaCat = (() => {
    if (agotadoBloqueado) return null;
    try {
      const lista = ofertasVigentesDeProducto(campanaActiva, product);
      if (!lista.length) return null;
      const conPct = lista.map(o => ({ ...o, pct: o.normal > o.precio ? Math.round((1 - o.precio / o.normal) * 100) : 0 }));
      conPct.sort((a, b) => b.pct - a.pct || a.precio - b.precio);
      return conPct[0];
    } catch (e) { return null; }
  })();
  // Tipo de oferta (al detal / al mayor), igual que se clasifica en la página de Ofertas
  const ofertaCatSeccion = ofertaCat ? (((campanaActiva?.items || []).find(x => x.id === ofertaCat.id) || {}).seccion === "mayor" ? "al mayor" : "al detal") : "";
  const esPerf = product.modalidad_presentacion === "perfumeria";
  const nombrePresOferta = (k) => k === "pieza" ? "1 pieza" : k === "media" ? (esPerf ? "3 piezas" : "½ docena") : (esPerf ? "6 piezas" : "docena");

  // ¿Este producto tiene variantes y el cliente eligió "Por pieza"?
  const tieneVariantes = (product.tiene_tallas && (product.tallas || "").trim()) || (product.tiene_colores && (product.colores || "").trim());
  const modoConsulta = pres === "pieza" && tieneVariantes && !product.venta_por_unidad;

  // Consultar por WhatsApp con la talla y el color elegidos
  const consultarWhatsApp = () => {
    if (product.tiene_tallas && (product.tallas || "").trim() && !talla) { showToast("Elige una talla primero"); return; }
    if (product.tiene_colores && (product.colores || "").trim() && !color) { showToast("Elige un color primero"); return; }
    let msg = `Hola Ofertodo, quiero consultar disponibilidad de:\n\n*${product.nombre}*`;
    if (product.referencia) msg += `\nRef: ${product.referencia}`;
    if (talla) msg += `\nTalla: ${talla}`;
    if (color) msg += `\nColor: ${color}`;
    msg += `\nPresentación: Por pieza`;
    // Se manda el LINK del producto (no la foto directa) -- así WhatsApp arma la
    // vista previa con imagen usando la misma página que ya funciona bien al compartir.
    msg += `\n\nVer producto: ${window.location.origin}/producto/${product.id}`;
    registrarEvento("consulta_whatsapp", product.id, "Consulta de producto (talla/color)");
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleAdd = (e) => {
    if (sinPrecio) { showToast("Este producto no está disponible por ahora"); return; }
    const piezas = presToPiezas(pres, count, product);
    addToCart(product, piezas, pres, count, "tarjeta");
    showToast(`${product.nombre} agregado al pedido`);
    // feedback visual en el botón
    setAdded(true);
    setTimeout(() => setAdded(false), 1100);
    // animación "volar al carrito": clona la imagen y la lanza
    try {
      const card = e.currentTarget.closest("[data-prod-card]");
      const img = card?.querySelector("[data-prod-img]");
      const cartBtn = document.querySelector(".oft-nav button");
      if (img && cartBtn) {
        const r1 = img.getBoundingClientRect();
        const r2 = cartBtn.getBoundingClientRect();
        const fly = img.cloneNode(true);
        fly.className = "oft-fly";
        fly.style.left = r1.left + "px";
        fly.style.top = r1.top + "px";
        fly.style.width = r1.width + "px";
        fly.style.height = r1.height + "px";
        fly.style.borderRadius = "12px";
        fly.style.setProperty("--fly-x", (r2.left - r1.left) + "px");
        fly.style.setProperty("--fly-y", (r2.top - r1.top) + "px");
        document.body.appendChild(fly);
        setTimeout(() => fly.remove(), 750);
      }
    } catch(err) {}
  };

  return (
    <>
    <div data-prod-card className="oft-pcard" style={{ ...S.prodCard, border: undefined, borderRadius: undefined, boxShadow: undefined, ...(agotadoBloqueado ? { opacity: 0.75 } : null) }}>
      <div data-prod-img onClick={() => setQuickView(product)} title="Ver detalle" style={{ background: GRAY, aspectRatio: "1 / 1", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", cursor: "pointer" }}>
        {imgUrl
          ? <img src={imgUrl} alt={product.nombre} loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          : <Package size={56} color={GRAY3} strokeWidth={1.3} />
        }
        {product.badge && <span className="oft-ptag oft-ptag-badge" style={{ position: "absolute", top: 10, left: 10, background: RED, color: WHITE, fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 10, display: "inline-flex", alignItems: "center", gap: 4 }}><Sparkles size={11} /> {product.badge}</span>}
        {/* Indicador de stock — solo se muestra si el producto está sincronizado con Odoo */}
        {product.stock_actualizado_at && !agotadoBloqueado && (
          stockWeb(product) <= 0
            ? <span className="oft-ptag oft-ptag-stock" style={{ position: "absolute", top: 10, right: 10, background: "#721C24", color: WHITE, fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 10 }}>Agotado</span>
            : stockWeb(product) <= 5
              ? <span className="oft-ptag oft-ptag-stock" style={{ position: "absolute", top: 10, right: 10, background: "#856404", color: WHITE, fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 10 }}>Pocas unidades</span>
              : null
        )}
        <span className="oft-ptag oft-ptag-ver" style={{ position: "absolute", bottom: 8, right: 8, background: "rgba(0,0,0,0.55)", color: WHITE, fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 12, display: "inline-flex", alignItems: "center", gap: 4 }}><Search size={11} /> Ver</span>
        {agotadoBloqueado && <div className="oft-pcard-agotado" style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.7)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 20, letterSpacing: 2, color: "#333" }}>AGOTADO</div>}
      </div>
      <div className="oft-prod-body" style={{ padding: 16, display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ fontSize: 11, color: GRAY3, fontWeight: 600, marginBottom: 4 }}>REF: {product.referencia || "—"}</div>
        <div className="oft-pcard-name" onClick={() => setQuickView(product)} style={{ marginBottom: 6, cursor: "pointer", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{product.nombre}</div>
        {ofertaCat && (
          <button type="button" className="oft-pcard-oferta oft-btn-press" onClick={() => { registrarEvento("clic_oferta_catalogo", product.id, "Aviso de oferta en catálogo"); const it = (campanaActiva?.items || []).find(x => x.id === ofertaCat.id); destinoOferta = { id: ofertaCat.id, campanaId: it ? it.campana_id : null }; setView("ofertas"); }} title="Ver esta oferta" aria-label={`Ver oferta ${ofertaCatSeccion}: ${nombrePresOferta(ofertaCat.pres)} a $${Number(ofertaCat.precio) % 1 === 0 ? Number(ofertaCat.precio) : Number(ofertaCat.precio).toFixed(2)}`}>
            <span className="oft-pco-top">
              <span className="oft-pco-tag"><i className="oft-pco-dot" />Oferta <span className="oft-pco-sec">{ofertaCatSeccion}</span></span>
            </span>
            <span className="oft-pco-precio"><small>{nombrePresOferta(ofertaCat.pres)}</small><span className="oft-pco-linea"><b>${Number(ofertaCat.precio) % 1 === 0 ? Number(ofertaCat.precio) : Number(ofertaCat.precio).toFixed(2)}</b>{ofertaCat.pct > 0 && <span className="oft-pco-pct">-{ofertaCat.pct}%</span>}</span></span>
            <span className="oft-pco-cta"><span>Ver oferta</span><em className="oft-pco-flecha"><ChevronRight size={14} strokeWidth={2.8} /></em></span>
          </button>
        )}
        {coloresDisponibles.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 8 }}>
            {coloresDisponibles.slice(0, 5).map((c, i) => (
              <span key={i} className="oft-btn-press" title={nombreColorLimpio(c)} style={{
                width: 14, height: 14, borderRadius: "50%", background: colorToHex(c), flexShrink: 0,
                boxShadow: `0 0 0 2px ${WHITE}, 0 0 0 2.5px ${GRAY2}, 0 1px 4px rgba(0,0,0,0.18)`,
              }} />
            ))}
            {coloresDisponibles.length > 5 && <span style={{ fontSize: 10.5, color: GRAY3, fontWeight: 800, marginLeft: 2 }}>+{coloresDisponibles.length - 5}</span>}
          </div>
        )}
        {(product.descripcion || "").trim() && <div style={{ fontSize: 13, color: GRAY3, marginBottom: 12, lineHeight: 1.4, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{product.descripcion}</div>}
        {/* SELECTOR DE PRESENTACIÓN + CANTIDAD + TOTAL (marginTop:auto = se pega al fondo de la tarjeta, sin hueco fijo arriba) */}
        <div style={{ marginBottom: 10, marginTop: "auto", paddingTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "4px 8px", marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 800, paddingBottom: 2 }}>Elige cómo comprar</span>
            <div style={{ textAlign: "right", marginLeft: "auto" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: GRAY3, marginBottom: 3 }}>Total</div>
              <span className="oft-pcard-total">{sinPrecio ? "No disponible" : `$${Number(total).toFixed(2)}`}</span>
            </div>
          </div>
          <QtySelector product={product} pres={pres} setPres={setPres} count={count} setCount={setCount} />
          {grupoFlexPack && (
            <div style={{ marginTop: 8 }}><FlexPackBadge tamano="chico" onAbrir={() => setMostrarFlexPack(true)} /></div>
          )}
          {/* DESGLOSE o VARIANTES (si eligió Por pieza y tiene tallas/colores) */}
          {modoConsulta ? (
            <div style={{ background: GRAY, borderRadius: 8, padding: "10px 12px", marginTop: 8 }}>
              <VariantPicker product={product} talla={talla} setTalla={setTalla} color={color} setColor={setColor} />
            </div>
          ) : (
            <div style={{ fontSize: 11, color: GRAY3, background: GRAY, borderRadius: 6, padding: "6px 10px", display: "flex", alignItems: "center", gap: 5, marginTop: 8, minHeight: 30 }}>
              <Sparkles size={12} style={{ flexShrink: 0 }} /> <span>{sinPrecio ? "Este producto no está disponible por ahora" : presBreakdown(pres, count, product)}</span>
            </div>
          )}
          <DistribucionInfo product={product} pres={pres} count={count} />
        </div>
        {/* Empuja los botones al fondo para alinear todas las tarjetas */}
        <div style={{ marginTop: "auto" }} />
        {modoConsulta ? (
          <button className="oft-btn-press oft-pcard-add" style={{ width: "100%", background: "#25D366" }} onClick={consultarWhatsApp}>
            <MessageCircle size={16} /> Consultar disponibilidad
          </button>
        ) : (
        <div className="oft-pcard-actions" style={{ display: "flex", gap: 8 }}>
          <button ref={btnRef} className="oft-pcard-add oft-btn-press" disabled={noVendible} style={{ background: noVendible ? GRAY3 : (added ? "#0A9D4F" : RED), cursor: noVendible ? "not-allowed" : "pointer", opacity: noVendible ? 0.7 : 1 }} onClick={noVendible ? undefined : handleAdd}>
            {agotadoBloqueado ? "Agotado" : sinPrecio ? "No disponible" : added ? <><CheckCircle2 size={16} className="oft-check-pop" /> ¡Agregado!</> : <><Plus size={16} strokeWidth={2.8} /> Agregar</>}
          </button>
          <button className="oft-pcard-sq oft-btn-press" title="Consultar por WhatsApp" onClick={() => { registrarEvento("consulta_whatsapp", product.id, "Interés en producto"); let m = `Hola Ofertodo, me interesa: ${product.nombre}`; if (product.referencia) m += ` (Ref: ${product.referencia})`; m += `\n\nVer producto: ${window.location.origin}/producto/${product.id}`; window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(m)}`, "_blank"); }}><MessageCircle size={18} /></button>
          <button className="oft-pcard-sq gray oft-btn-press" title="Compartir producto" onClick={() => compartirProducto(product, showToast)}><Share2 size={16} /></button>
        </div>
        )}
      </div>
    </div>
    {mostrarFlexPack && grupoFlexPack && <PanelFlexPack grupo={grupoFlexPack} onClose={() => setMostrarFlexPack(false)} />}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
//  CATÁLOGO
// ═══════════════════════════════════════════════════════════════
function CatalogoView() {
  const { products, categories: categoriasConRevision, gruposCategorias, loading, catalogCat } = useApp();
  const categories = categoriasConRevision.filter(c => !c.solo_admin); // la categoría "Nuevos de Odoo" es solo del admin
  const [catFilter, setCatFilter] = useState(catalogCat || 0);
  const [search, setSearch] = useState("");
  const [catSheetAbierto, setCatSheetAbierto] = useState(false);
  // Categoría en la que estaba el cliente cuando empezó a escribir en el buscador (0 = ninguna).
  // Mientras busca, el buscador mira TODO el catálogo; esta categoría se guarda para poder volver a ella.
  const [catPrevia, setCatPrevia] = useState(0);

  // Si el usuario eligió una categoría desde el inicio, ábrela
  useEffect(() => { setCatFilter(catalogCat || 0); setCatPrevia(0); setSearch(""); }, [catalogCat]);

  // Escribir en el buscador: si el cliente estaba dentro de una categoría, la búsqueda pasa a mirar todo el catálogo
  // (se acuerda de la categoría). Si borra todo el texto sin haber escogido otra categoría, vuelve a donde estaba.
  const cambiarBusqueda = (valor) => {
    const habiaTexto = search.trim() !== "";
    const hayTexto = valor.trim() !== "";
    if (!habiaTexto && hayTexto && catFilter !== 0) { setCatPrevia(catFilter); setCatFilter(0); }
    else if (habiaTexto && !hayTexto && catPrevia) { setCatFilter(catPrevia); setCatPrevia(0); }
    setSearch(valor);
  };
  // Escoger una categoría (en la lista o en las etiquetas de resultados): filtra la búsqueda actual dentro de esa categoría
  const elegirCategoria = (id) => {
    setCatFilter(id); setCatPrevia(0);
    if (id) registrarEvento("click_categoria", id, categories.find(c => c.id === id)?.nombre);
  };

  // Cambia el título y la meta descripción según la categoría que se esté viendo
  useEffect(() => {
    const cat = categories.find(c => c.id === catFilter);
    const titulo = cat ? `${cat.nombre} | Ofertodo - Distribuidora en Panamá` : "Catálogo | Ofertodo - Distribuidora en Panamá";
    const descripcion = cat
      ? `Compra ${cat.nombre} al por mayor en Panamá -- por pieza, media docena o docena, con envíos a todo el país.`
      : "Catálogo completo de Ofertodo -- ropa, calzado, accesorios y perfumería al por mayor en Panamá. Por pieza, media docena o docena.";
    actualizarSEO({ title: titulo, description: descripcion, url: `${window.location.origin}/catalogo` });
    return () => { document.title = "Ofertodo - Distribuidora al por Mayor en Panamá | Ropa, Calzado y Accesorios"; };
  }, [catFilter, categories]);

  // Quita tildes y pasa a minúsculas, para que la búsqueda encuentre resultados
  // sin importar si el cliente escribe con o sin acentos (ej. "nino" encuentra "Niño")
  const normalizar = (t) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const searchNorm = normalizar(search).trim();

  // Palabras de enlace que se ignoran al comparar (para que "jeans DE hombre" y
  // "jeans hombre" se traten como lo mismo)
  const PALABRAS_VACIAS = new Set(["de", "del", "la", "el", "los", "las", "para", "y", "en", "con", "un", "una"]);
  // Forma singular aproximada de una palabra (quita la "s" final), para que "jeans"
  // encuentre "jean" y viceversa, sin importar si el cliente escribe en plural o no.
  const singularizar = (palabra) => (palabra.length > 3 && palabra.endsWith("s")) ? palabra.slice(0, -1) : palabra;
  const palabrasClave = (texto) => normalizar(texto).split(/\s+/).filter(w => w && !PALABRAS_VACIAS.has(w)).map(singularizar);

  // Compara dos textos por palabras clave en vez de frase exacta: no importa el orden
  // ("hombre jeans" = "jeans hombre"), ni el plural/singular, ni palabras de enlace.
  const coincideCategoria = (nombreCategoria, textoBusqueda) => {
    const palabrasBusqueda = palabrasClave(textoBusqueda);
    if (palabrasBusqueda.length === 0) return false;
    const palabrasCategoria = palabrasClave(nombreCategoria);
    return palabrasBusqueda.every(pb => palabrasCategoria.some(pc => pc.includes(pb) || pb.includes(pc)));
  };

  const buscando = searchNorm !== "";
  // Productos que coinciden con el texto escrito, en TODAS las categorías (sin mirar la categoría escogida).
  const coincidentes = products.filter(p => {
    if (!p.activo || p.visible_web === false) return false;
    if (!buscando) return true;
    // Coincide por nombre, referencia, O por el nombre de la categoría del producto (así "jeans de hombre"
    // encuentra "Jeans Hombre", sin importar el orden, el plural, o si le sobra/falta una palabra de enlace).
    const categoriaProducto = categories.find(c => c.id === p.categoria_id);
    return normalizar(p.nombre).includes(searchNorm) ||
      normalizar(p.referencia).includes(searchNorm) ||
      !!(categoriaProducto && coincideCategoria(categoriaProducto.nombre, search));
  });
  // Al buscar, lo más parecido va primero: referencia exacta, nombre que empieza igual, nombre que lo contiene,
  // referencia que lo contiene y, al final, los que entran solo por el nombre de su categoría.
  const puntajeBusqueda = (p) => {
    const n = normalizar(p.nombre), r = normalizar(p.referencia);
    if (r === searchNorm) return 0;
    if (n.startsWith(searchNorm)) return 1;
    if (n.includes(searchNorm)) return 2;
    if (r.includes(searchNorm)) return 3;
    return 4;
  };
  const ordenados = buscando
    ? coincidentes.map((p, i) => ({ p, i, k: puntajeBusqueda(p) })).sort((x, y) => x.k - y.k || x.i - y.i).map(x => x.p)
    : coincidentes;
  // Con una categoría escogida (en la lista o en las etiquetas), se filtra dentro de ella; si no, se ve todo.
  const filtered = agruparPorFlexPack(catFilter === 0 ? ordenados : ordenados.filter(p => p.categoria_id === catFilter));
  // Cuántos resultados de la búsqueda hay en cada categoría (para las etiquetas de arriba de los resultados)
  const conteoCategorias = {};
  if (buscando) for (const p of coincidentes) conteoCategorias[p.categoria_id] = (conteoCategorias[p.categoria_id] || 0) + 1;
  const categoriasConResultados = buscando
    ? categories.filter(c => conteoCategorias[c.id]).sort((x, y) => conteoCategorias[y.id] - conteoCategorias[x.id])
    : [];
  const catActual = categories.find(c => c.id === catFilter);
  const catPreviaObj = categories.find(c => c.id === catPrevia);

  // Si lo que escribió coincide con el nombre de una categoría, la resalta visualmente
  // (aunque no la haya seleccionado con clic) para que quede claro qué está viendo.
  const categoriaSugerida = searchNorm !== "" ? categories.find(c => coincideCategoria(c.nombre, search)) : null;

  // Registra la búsqueda solo cuando el cliente deja de escribir un momento (para
  // "búsquedas más frecuentes" en Analítica, sin registrar cada letra). Si el texto
  // coincide claramente con una categoría (aunque esté mal escrito, en plural, etc.),
  // se registra bajo el NOMBRE de esa categoría -- así "jean", "jeans", "geans" se
  // agrupan todos como una sola búsqueda ("Jeans Hombre"), en vez de aparecer sueltos.
  // Si no coincide con nada, se guarda el texto tal cual lo escribió (útil para saber
  // qué buscan los clientes que tu catálogo todavía no tiene).
  const nResultadosRef = useRef(0);
  nResultadosRef.current = filtered.length;
  useEffect(() => {
    if (search.trim().length < 2) return;
    const t = setTimeout(() => {
      if (categoriaSugerida) registrarEvento("busqueda", categoriaSugerida.id, categoriaSugerida.nombre);
      else {
        registrarEvento("busqueda", null, search.trim());
        // Lo que buscan y el catálogo no tiene: se guarda aparte para saber qué productos faltan
        if (nResultadosRef.current === 0) registrarEvento("busqueda_sin_resultados", null, search.trim());
      }
    }, 900);
    return () => clearTimeout(t);
  }, [search, categoriaSugerida]);

  const [visibles, centinelaCat] = useLoteProgresivo(filtered.length, 24, catFilter + "|" + search);

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="oft-section" style={{ ...S.section, paddingTop: 34, paddingBottom: 20 }}>
        <div className="oft-sec-head" style={{ marginBottom: 0 }}>
          <span />
          <div><h2>Catálogo de productos</h2><p>Compra por pieza, media docena o docena</p></div>
          <em>{filtered.length} {filtered.length === 1 ? "producto" : "productos"}</em>
        </div>
      </div>
      <div className="oft-tool">
        <div className="oft-tool-in">
          <div className="oft-tool-search">
            <Search size={18} className="ic" />
            <input placeholder="Buscar producto, referencia o categoría..." value={search} onChange={e => cambiarBusqueda(e.target.value)} />
            {search && <button className="x" onClick={() => cambiarBusqueda("")} aria-label="Borrar búsqueda"><X size={14} /></button>}
          </div>
          <CategoriaTrigger categorias={categories} gruposCategorias={gruposCategorias} seleccionadaId={catFilter} onClick={() => setCatSheetAbierto(true)} />
        </div>
      </div>
      <div className="oft-section" style={{ ...S.section, paddingTop: 26 }}>
      {catSheetAbierto && (
        <CategoriaSheet
          categorias={categories}
          gruposCategorias={gruposCategorias}
          seleccionadaId={catFilter}
          resaltadaId={categoriaSugerida?.id}
          onSeleccionar={(id) => { elegirCategoria(id); setCatSheetAbierto(false); }}
          onClose={() => setCatSheetAbierto(false)}
        />
      )}
      {buscando && (
        <div className="oft-busq-info" style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px", fontSize: 14, color: GRAY3, marginBottom: categoriasConResultados.length > 1 || catFilter ? 10 : 0 }}>
            <span>
              {filtered.length} {filtered.length === 1 ? "resultado" : "resultados"} para <b style={{ color: BLACK }}>«{search.trim()}»</b>{" "}
              {catActual ? <>en <b style={{ color: BLACK }}>{catActual.nombre}</b></> : "en todo el catálogo"}
            </span>
            {catPreviaObj && catFilter === 0 && conteoCategorias[catPrevia] > 0 && (
              <button onClick={() => { setCatFilter(catPrevia); setCatPrevia(0); }} className="oft-btn-press"
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 800, color: RED, textDecoration: "underline" }}>
                Buscar solo en {catPreviaObj.nombre}
              </button>
            )}
          </div>
          {(categoriasConResultados.length > 1 || catFilter !== 0) && (
            <div className="oft-busq-chips" role="group" aria-label="Filtrar resultados por categoría">
              <button className={"oft-busq-chip" + (catFilter === 0 ? " on" : "")} onClick={() => elegirCategoria(0)}>Todas · {coincidentes.length}</button>
              {categoriasConResultados.map(c => (
                <button key={c.id} className={"oft-busq-chip" + (catFilter === c.id ? " on" : "")} onClick={() => elegirCategoria(c.id)}>
                  {c.nombre} · {conteoCategorias[c.id]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {filtered.length === 0
        ? <div style={{ textAlign: "center", padding: "60px 0", color: GRAY3 }}>
            <Search size={48} strokeWidth={1.3} style={{ margin: "0 auto 12px" }} />
            {buscando && catFilter !== 0 && coincidentes.length > 0 ? <>
              <p>No hay «{search.trim()}» en {catActual?.nombre || "esta categoría"}, pero sí en otras categorías.</p>
              <button className="oft-btn-press" onClick={() => elegirCategoria(0)} style={{ ...S.btnRed, padding: "11px 24px", marginTop: 14 }}>Ver los {coincidentes.length} resultados en todo el catálogo</button>
            </> : <p>No se encontraron productos</p>}
          </div>
        : <>
          <div key={catFilter + "-" + search} className="oft-prod-grid" style={S.prodGrid}>
            {filtered.slice(0, visibles).map((p, i) => (
              <div key={p.id} className="oft-prod-anim" style={{ animationDelay: `${i < 24 ? Math.min(i * 0.05, 0.4) : 0}s`, height: "100%" }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          {visibles < filtered.length && <div ref={centinelaCat} aria-hidden="true" style={{ height: 1 }} />}
        </>
      }
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  MODAL DE DETALLE DEL PRODUCTO (Quick View)
// ═══════════════════════════════════════════════════════════════
// Caja de compra que reemplaza "Elige como comprar" cuando el producto se abre desde una OFERTA:
// muestra el precio de esa oferta/sección (detal o mayor), no el de pieza/3/6/media/docena.
function OfertaCompraBox({ ofe, onCerrar }) {
  const { agregarOfertaAlCarrito, cart, showToast } = useApp();
  const { info, vigente, campana } = ofe;
  const o = info.oferta;
  const esCombo = o.tipo === "combo";
  const tieneTallas = (p) => p.tiene_tallas && (p.tallas || "").trim();
  const tieneColores = (p) => p.tiene_colores && (p.colores || "").trim();
  const lineasConVariantes = info.lineas.filter(l => tieneTallas(l.product) || tieneColores(l.product));
  const modoConsulta = lineasConVariantes.length > 0;
  const [sel, setSel] = useState({});
  const setVar = (pid, campo, valor) => setSel(prev => ({ ...prev, [pid]: { ...(prev[pid] || {}), [campo]: valor } }));
  const [uni, setUni] = useState(1);
  const [okAnim, setOkAnim] = useState(false);
  const enCarrito = cart.filter(i => i.esOferta && i.ofertaId === o.id).reduce((s, i) => s + i.unidades, 0);
  const limite = o.limite_por_pedido ? Math.max(0, o.limite_por_pedido - enCarrito) : Infinity;
  const stock = Number.isFinite(info.stockMax) ? Math.max(0, info.stockMax) : Infinity;
  const maxAhora = Math.min(limite, stock);
  const agotado = stock === 0;
  const sinMas = !agotado && maxAhora <= 0;
  const topeUni = Number.isFinite(maxAhora) ? Math.max(1, maxAhora) : 99;
  useEffect(() => { if (uni > topeUni) setUni(topeUni); }, [topeUni]);
  const seccion = o.seccion === "mayor" ? "al mayor" : "al detal";
  const unidadTxt = (n) => esCombo ? (n === 1 ? "combo" : "combos") : (n === 1 ? "oferta" : "ofertas");

  const agregar = () => {
    if (!vigente) return;
    const ok = agregarOfertaAlCarrito(info, uni);
    if (ok) { setOkAnim(true); setTimeout(() => setOkAnim(false), 1400); setUni(1); }
  };
  const consultarWhatsApp = () => {
    if (!vigente) return;
    for (const l of lineasConVariantes) {
      const v = sel[l.product.id] || {};
      if (tieneTallas(l.product) && !v.talla) { showToast(`Elige la talla${info.lineas.length > 1 ? ` de ${l.product.nombre}` : ""} primero`); return; }
      if (tieneColores(l.product) && !v.color) { showToast(`Elige el color${info.lineas.length > 1 ? ` de ${l.product.nombre}` : ""} primero`); return; }
    }
    let msg = `Hola Ofertodo, quiero consultar disponibilidad de esta oferta:\n\n*${campana ? `${campana.prefijo} ${campana.nombre}` : "Oferta"}*\n*${info.titulo}* (${esCombo ? "Combo" : "Oferta"} ${seccion})`;
    msg += `\nPrecio de oferta: $${info.precioOferta.toFixed(2)}${info.precioNormal > info.precioOferta ? ` (antes $${info.precioNormal.toFixed(2)})` : ""}`;
    msg += `\nCantidad: ${uni} ${unidadTxt(uni)}`;
    msg += `\n\nIncluye:`;
    for (const l of info.lineas) {
      const v = sel[l.product.id] || {};
      msg += `\n• ${l.piezas * uni}x ${l.product.nombre}${l.product.referencia ? ` (Ref: ${l.product.referencia})` : ""}`;
      if (v.talla) msg += ` — Talla: ${v.talla}`;
      if (v.color) msg += ` — Color: ${v.color}`;
    }
    if (info.lineas.length === 1) msg += `\n\nVer producto: ${window.location.origin}/producto/${info.lineas[0].product.id}`;
    registrarEvento("consulta_whatsapp", o.id, `Consulta de oferta: ${info.titulo}`);
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
  };
  const total = Math.round(info.precioOferta * uni * 100) / 100;
  const presTxt = o.presentacion === "pieza" ? "Por pieza" : `${info.totalPiezas} piezas · ${o.presentacion === "media" ? "media docena" : "docena"}`;

  return (
    <div style={{ background: "#FFF5F5", border: `1.5px solid ${RED}`, borderRadius: 12, padding: 16, margin: "8px 0 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: RED, display: "flex", alignItems: "center", gap: 5 }}>
            {esCombo ? <Boxes size={13} /> : <Sparkles size={13} />} {esCombo ? "COMBO" : "OFERTA"} {seccion.toUpperCase()}{campana ? ` · ${campana.nombre}` : ""}
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>{info.titulo}</div>
          <div style={{ fontSize: 12, color: GRAY3, marginTop: 2 }}>
            {esCombo ? `${info.totalPiezas} piezas en total` : presTxt}
            {!esCombo && info.totalPiezas > 1 && <> · ${(info.precioOferta / info.totalPiezas).toFixed(2)} c/u</>}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {info.precioNormal > info.precioOferta && <div style={{ fontSize: 13, color: GRAY3, textDecoration: "line-through", fontWeight: 600 }}>${info.precioNormal.toFixed(2)}</div>}
          <div style={{ fontSize: 26, color: RED, fontWeight: 900, lineHeight: 1 }}>${info.precioOferta.toFixed(2)}</div>
          {info.pct > 0 && <div style={{ fontSize: 11, fontWeight: 800, color: "#0F6E56", marginTop: 3 }}>-{info.pct}%{info.ahorro > 0.005 ? ` · ahorras $${info.ahorro.toFixed(2)}` : ""}</div>}
        </div>
      </div>

      {esCombo && (
        <div style={{ background: WHITE, borderRadius: 8, padding: "10px 12px", marginBottom: 10, fontSize: 13 }}>
          <div style={{ fontWeight: 800, fontSize: 11, color: GRAY3, marginBottom: 4 }}>INCLUYE</div>
          {info.lineas.map((l, i) => <div key={i}><b>{l.piezas}×</b> {l.product.nombre}</div>)}
          {o.descripcion && <div style={{ fontSize: 12, color: GRAY3, marginTop: 6 }}>{o.descripcion}</div>}
        </div>
      )}

      {modoConsulta && (
        <div style={{ background: WHITE, borderRadius: 8, padding: 12, marginBottom: 10 }}>
          {lineasConVariantes.map(l => (
            <div key={l.product.id} style={{ marginTop: 4 }}>
              {info.lineas.length > 1 && <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>{l.product.nombre}</div>}
              <VariantPicker product={l.product} talla={(sel[l.product.id] || {}).talla || ""} setTalla={v => setVar(l.product.id, "talla", v)} color={(sel[l.product.id] || {}).color || ""} setColor={v => setVar(l.product.id, "color", v)} />
            </div>
          ))}
          <div style={{ fontSize: 11, color: GRAY3, marginTop: 6 }}>¿Necesitas varias tallas o colores? Indícalo en el mensaje de WhatsApp.</div>
        </div>
      )}

      {info.stockMax !== undefined && Number.isFinite(stock) && !agotado && stock <= 5 && (
        <div style={{ fontSize: 12, fontWeight: 800, color: "#B45309", marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}><AlertTriangle size={13} /> ¡Quedan solo {stock}!</div>
      )}
      {o.limite_por_pedido && <div style={{ fontSize: 11, color: GRAY3, marginBottom: 8 }}>Máx. {o.limite_por_pedido} por pedido</div>}

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", background: WHITE, border: `1px solid ${GRAY2}`, borderRadius: 10, overflow: "hidden" }}>
          <button onClick={() => setUni(u => Math.max(1, u - 1))} disabled={uni <= 1 || agotado} aria-label="Menos" style={{ width: 40, height: 44, border: "none", background: "transparent", fontSize: 20, cursor: "pointer", opacity: uni <= 1 || agotado ? 0.35 : 1 }}>−</button>
          <span style={{ minWidth: 30, textAlign: "center", fontWeight: 800 }}>{uni}</span>
          <button onClick={() => setUni(u => Math.min(topeUni, u + 1))} disabled={uni >= topeUni || agotado || (sinMas && !modoConsulta)} aria-label="Más" style={{ width: 40, height: 44, border: "none", background: "transparent", fontSize: 20, cursor: "pointer", opacity: uni >= topeUni || agotado ? 0.35 : 1 }}>+</button>
        </div>
        {modoConsulta ? (
          <button className="oft-btn-press" onClick={consultarWhatsApp} disabled={agotado || !vigente}
            style={{ ...S.btnWA, flex: 1, justifyContent: "center", padding: 13, fontSize: 15, opacity: agotado || !vigente ? 0.6 : 1 }}>
            {agotado ? "Agotado" : !vigente ? "Terminó" : <><MessageCircle size={17} /> Consultar disponibilidad</>}
          </button>
        ) : (
          <button className="oft-btn-press" onClick={agregar} disabled={agotado || sinMas || !vigente}
            style={{ ...S.btnRed, flex: 1, justifyContent: "center", padding: 13, fontSize: 15, background: agotado || sinMas || !vigente ? GRAY3 : (okAnim ? "#25D366" : RED), transition: "background 0.2s" }}>
            {agotado ? "Agotado" : !vigente ? "Terminó" : sinMas ? "Límite en tu pedido" : okAnim ? <><CheckCircle2 size={17} /> ¡Agregado!</> : <><ShoppingCart size={16} /> Agregar · ${total.toFixed(2)}</>}
          </button>
        )}
      </div>
    </div>
  );
}

function ProductModal() {
  const { quickView: product, setQuickView, addToCart, showToast, flexpackGrupos, products } = useApp();
  const [pres, setPres] = useState("docena"); // siempre abre en Docena por defecto, incluso si "venta_por_unidad" está activo
  const [count, setCount] = useState(1);
  const [added, setAdded] = useState(false);
  const [talla, setTalla] = useState("");
  const [color, setColor] = useState("");
  const [mostrarFlexPack, setMostrarFlexPack] = useState(false);
  const ofe = product?.__oferta || null; // { info, vigente, campana } cuando se abre desde la página de Ofertas
  const coloresDisponibles = product?.tiene_colores ? (product.colores || "").split(",").map(s => s.trim()).filter(Boolean) : [];
  const grupoFlexPack = product?.flexpack_grupo_id ? flexpackGrupos.find(g => g.id === product.flexpack_grupo_id) : null;

  useEffect(() => { setPres("docena"); setCount(1); setAdded(false); setTalla(""); setColor(""); }, [product]);

  // Mientras el producto está abierto, actualiza título, meta descripción,
  // Open Graph, y los datos estructurados de Producto (para Google y para que
  // se vea bien al compartir el link por WhatsApp).
  useEffect(() => {
    if (!product) return;
    const descripcion = (product.descripcion ? product.descripcion.slice(0, 155) : "")
      || `${product.nombre}${product.referencia ? ` (Ref: ${product.referencia})` : ""} -- disponible por pieza, media docena y docena. Distribuidora al por mayor en Panamá.`;
    const deshacer = actualizarSEO({
      title: `${product.nombre} | Ofertodo`,
      description: descripcion,
      image: product.imagen_url,
      url: `${window.location.origin}/producto/${product.id}`,
      productoParaSchema: product,
    });
    return deshacer;
  }, [product]);

  // Mientras el cliente mira el producto, se van descargando las fotos de "Combínalo con estos"
  useEffect(() => {
    if (!product?.id) return;
    const t = setTimeout(() => precargarSugerenciasDe(product, products), 600);
    return () => clearTimeout(t);
  }, [product?.id]);

  // Registra que se vio este producto (para "productos más vistos" en Analítica),
  // y avisa a los píxeles de marketing (si están configurados)
  useEffect(() => {
    if (product?.id) {
      registrarEvento("click_producto", product.id, product.nombre);
      trackVerProducto({ id: product.id, nombre: product.nombre, precio: product.precio_pieza });
    }
  }, [product?.id]);

  if (!product) return null;
  const total = presTotal(product, pres, count);
  const imgUrl = product.imagen_url ? imagenOptimizada(product.imagen_url, 700) : null;
  const respetaStock = (!product.proveedor_id || product.tiene_stock_fisico);
  const agotadoBloqueado = respetaStock && product.stock_actualizado_at && stockWeb(product) <= 0;
  // Sin precio en la presentación elegida => NO se puede comprar: se muestra "No disponible", nunca $0.
  const sinPrecio = !presVendible(product, pres);
  const noVendible = agotadoBloqueado || sinPrecio;

  const tieneVariantes = (product.tiene_tallas && (product.tallas || "").trim()) || (product.tiene_colores && (product.colores || "").trim());
  const modoConsulta = pres === "pieza" && tieneVariantes && !product.venta_por_unidad;

  const consultarWhatsApp = () => {
    if (product.tiene_tallas && (product.tallas || "").trim() && !talla) { showToast("Elige una talla primero"); return; }
    if (product.tiene_colores && (product.colores || "").trim() && !color) { showToast("Elige un color primero"); return; }
    let msg = `Hola Ofertodo, quiero consultar disponibilidad de:\n\n*${product.nombre}*`;
    if (product.referencia) msg += `\nRef: ${product.referencia}`;
    if (talla) msg += `\nTalla: ${talla}`;
    if (color) msg += `\nColor: ${color}`;
    msg += `\nPresentación: Por pieza`;
    // Se manda el LINK del producto (no la foto directa) -- así WhatsApp arma la
    // vista previa con imagen usando la misma página que ya funciona bien al compartir.
    msg += `\n\nVer producto: ${window.location.origin}/producto/${product.id}`;
    registrarEvento("consulta_whatsapp", product.id, "Consulta de producto (talla/color)");
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleAdd = () => {
    if (sinPrecio) { showToast("Este producto no está disponible por ahora"); return; }
    addToCart(product, presToPiezas(pres, count, product), pres, count, sugerenciaAbiertaId === product.id ? "sugerencia" : "ventana");
    showToast(`${product.nombre} agregado al pedido`);
    setAdded(true);
    setTimeout(() => setAdded(false), 1100);
  };

  return (
    <>
    <div className="oft-overlay" style={S.overlay} onClick={() => setQuickView(null)}>
      <div className="oft-modal-sheet oft-qv-pop" style={{ ...S.modal, maxWidth: 560, padding: 0, overflow: "hidden" }} onClick={e => e.stopPropagation()}>
        {/* BOTÓN CERRAR */}
        <button onClick={() => setQuickView(null)} style={{ position: "absolute", top: 14, right: 14, background: "rgba(255,255,255,0.9)", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5, boxShadow: "0 2px 8px rgba(0,0,0,0.15)" }}>
          <X size={20} />
        </button>

        {/* IMAGEN GRANDE */}
        <div style={{ background: GRAY, aspectRatio: "1 / 1", width: "100%", maxHeight: 320, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
          {imgUrl
            ? <img src={imgUrl} alt={product.nombre} decoding="async" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            : <Package size={80} color={GRAY3} strokeWidth={1.2} />
          }
          {ofe && ofe.info.pct > 0 && <span style={{ position: "absolute", top: 14, right: 60, background: RED, color: WHITE, fontSize: 12, fontWeight: 900, padding: "4px 10px", borderRadius: 4 }}>-{ofe.info.pct}%</span>}
          {product.badge && <span style={{ position: "absolute", top: 14, left: 14, background: RED, color: WHITE, fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 4, display: "inline-flex", alignItems: "center", gap: 4 }}><Sparkles size={12} /> {product.badge}</span>}
        </div>

        {/* CONTENIDO */}
        <div style={{ padding: 24, maxHeight: "50vh", overflowY: "auto" }}>
          <div style={{ fontSize: 12, color: GRAY3, fontWeight: 600, marginBottom: 4 }}>REF: {product.referencia}</div>
          <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>{product.nombre}</div>
          {coloresDisponibles.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
              {coloresDisponibles.slice(0, 8).map((c, i) => (
                <span key={i} title={nombreColorLimpio(c)} style={{
                  width: 17, height: 17, borderRadius: "50%", background: colorToHex(c), flexShrink: 0,
                  boxShadow: `0 0 0 2px ${WHITE}, 0 0 0 2.5px ${GRAY2}, 0 1px 4px rgba(0,0,0,0.18)`,
                }} />
              ))}
              {coloresDisponibles.length > 8 && <span style={{ fontSize: 11, color: GRAY3, fontWeight: 800, marginLeft: 2 }}>+{coloresDisponibles.length - 8}</span>}
            </div>
          )}
          {product.descripcion && <div style={{ fontSize: 14, color: GRAY3, marginBottom: 16, lineHeight: 1.5 }}>{product.descripcion}</div>}

          {/* NOTAS DE FRAGANCIA -- solo se muestra si el producto tiene alguna guardada */}
          {product.notas_fragancia && product.notas_fragancia.trim() && (
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: GRAY3, marginBottom: 9, display: "flex", alignItems: "center", gap: 6, textTransform: "uppercase", letterSpacing: 0.6 }}>
                <Sparkles size={13} /> Notas de fragancia
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {product.notas_fragancia.split(",").map(n => n.trim()).filter(Boolean).map((nombreNota, i) => {
                  const nota = notaFragancia(nombreNota);
                  const Icono = nota.icono;
                  return (
                    <div key={nombreNota} className="oft-prod-anim" style={{
                      display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 20,
                      background: `linear-gradient(135deg, ${nota.color}22, ${nota.color}08)`,
                      border: `1px solid ${nota.color}45`, boxShadow: `0 2px 10px ${nota.color}22`,
                      animationDelay: `${i * 0.06}s`,
                    }}>
                      <Icono size={15} color={nota.color} strokeWidth={2.2} />
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: BLACK }}>{nota.nombre}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Abierto desde una OFERTA: precio de esa oferta/sección en vez de pieza/3/6/media/docena */}
          {ofe && <OfertaCompraBox key={ofe.info.oferta.id} ofe={ofe} />}

          {/* SELECTOR DE PRESENTACIÓN + CANTIDAD + TOTAL */}
          {!ofe && (
          <div style={{ background: GRAY, borderRadius: 12, padding: 16, margin: "8px 0 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>Elige como comprar</span>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: GRAY3, letterSpacing: 0.5 }}>TOTAL</div>
                <span style={{ fontSize: 24, color: RED, fontWeight: 900, lineHeight: 1 }}>{sinPrecio ? "No disponible" : `$${Number(total).toFixed(2)}`}</span>
              </div>
            </div>
            <QtySelector product={product} pres={pres} setPres={setPres} count={count} setCount={setCount} size="big" />
            {(() => {
              const ah = ahorroPresentacion(product, pres, count);
              return ah ? (
                <div className="oft-qv-ahorro" style={{ marginTop: 10, background: "#E6F6EC", color: "#0A7A3E", fontSize: 13, fontWeight: 800, padding: "8px 12px", borderRadius: 8 }}>
                  Ahorras ${ah.ahorro.toFixed(2)}{ah.pct >= 5 ? ` (${ah.pct}%)` : ""} frente a comprar {ah.piezas} piezas sueltas
                </div>
              ) : null;
            })()}
            {grupoFlexPack && (
              <div style={{ marginTop: 10 }}><FlexPackBadge onAbrir={() => setMostrarFlexPack(true)} /></div>
            )}
            {modoConsulta ? (
              <div style={{ background: WHITE, borderRadius: 8, padding: "12px", marginTop: 12 }}>
                <VariantPicker product={product} talla={talla} setTalla={setTalla} color={color} setColor={setColor} />
              </div>
            ) : (
              <div style={{ fontSize: 12, color: GRAY3, background: WHITE, borderRadius: 8, padding: "8px 12px", display: "flex", alignItems: "center", gap: 6, marginTop: 12 }}>
                <Sparkles size={13} /> {sinPrecio ? "Este producto no está disponible por ahora" : presBreakdown(pres, count, product)}
              </div>
            )}
            <DistribucionInfo key={product?.id} product={product} pres={pres} count={count} />
          </div>
          )}

          {/* BOTONES */}
          {ofe ? (
            <div style={{ display: "flex", gap: 10 }}>
              <button className="oft-btn-press" style={{ ...S.btnWA, flex: 1, justifyContent: "center", padding: "12px 16px" }} onClick={() => { registrarEvento("consulta_whatsapp", product.id, "Interés en producto (oferta)"); window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola Ofertodo, me interesa esta oferta: ${ofe.info.titulo} ($${ofe.info.precioOferta.toFixed(2)})\n${window.location.origin}/producto/${product.id}`)}`, "_blank"); }}><MessageCircle size={17} /> Preguntar por WhatsApp</button>
              <button className="oft-btn-press" style={{ ...S.btnWA, padding: "12px 16px", background: GRAY2, color: BLACK }} title="Compartir producto" onClick={() => compartirProducto(product, showToast)}><Share2 size={18} /></button>
            </div>
          ) : modoConsulta ? (
            <button className="oft-btn-press" style={{ ...S.btnWA, width: "100%", justifyContent: "center", padding: 14, fontSize: 15 }} onClick={consultarWhatsApp}>
              <MessageCircle size={18} /> Consultar disponibilidad
            </button>
          ) : (
          <div style={{ display: "flex", gap: 10 }}>
            <button className="oft-btn-press" disabled={noVendible} style={{ ...S.btnRed, flex: 1, justifyContent: "center", padding: 14, fontSize: 15, background: noVendible ? GRAY3 : (added ? "#25D366" : RED), transition: "background 0.3s", cursor: noVendible ? "not-allowed" : "pointer", opacity: noVendible ? 0.7 : 1 }} onClick={noVendible ? undefined : handleAdd}>
              {agotadoBloqueado ? "Agotado" : sinPrecio ? "No disponible" : added ? <><CheckCircle2 size={17} className="oft-check-pop" /> ¡Agregado!</> : <><Plus size={16} strokeWidth={2.5} /> Agregar al pedido</>}
            </button>
            <button className="oft-btn-press" style={{ ...S.btnWA, padding: "14px 16px" }} onClick={() => { registrarEvento("consulta_whatsapp", product.id, "Interés en producto"); let m = `Hola Ofertodo, me interesa: ${product.nombre}`; if (product.referencia) m += ` (Ref: ${product.referencia})`; m += `\n\nVer producto: ${window.location.origin}/producto/${product.id}`; window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(m)}`, "_blank"); }}><MessageCircle size={18} /></button>
            <button className="oft-btn-press" style={{ ...S.btnWA, padding: "14px 16px", background: GRAY2, color: BLACK }} title="Compartir producto" onClick={() => compartirProducto(product, showToast)}><Share2 size={18} /></button>
          </div>
          )}
        </div>
      </div>
    </div>
    {mostrarFlexPack && grupoFlexPack && <PanelFlexPack grupo={grupoFlexPack} onClose={() => setMostrarFlexPack(false)} />}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
//  CARRITO FLOTANTE (FAB)
// ═══════════════════════════════════════════════════════════════
function PanelAgregado() {
  const { agregadoPanel: ap, setAgregadoPanel, cart, setShowCart, setQuickView, user } = useApp();
  const cerrar = (manual) => { if (manual) descartesPanelAgregado += 1; setAgregadoPanel(null); };
  // Se cierra solo a los 10 segundos (se reinicia cada vez que se agrega otro producto)
  useEffect(() => {
    if (!ap) return;
    const t = setTimeout(() => setAgregadoPanel(null), 10000);
    return () => clearTimeout(t);
  }, [ap?.key]);
  if (!ap) return null;
  const numPedido = cart.length;
  const abrirSugerido = (p) => {
    registrarEvento("sugerencia_click", p.id, p.nombre, user?.id);
    sugerenciaAbiertaId = p.id;
    setAgregadoPanel(null);
    setQuickView(p);
  };
  const verPedido = () => { setAgregadoPanel(null); setQuickView(null); setShowCart(true); };
  return (
    <div className="oft-agregado-wrap" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 450, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div className="oft-agregado-in" role="status" style={{ pointerEvents: "auto", width: "100%", maxWidth: 520, background: WHITE, borderRadius: "18px 18px 0 0", boxShadow: "0 -8px 30px rgba(0,0,0,0.18)", padding: "14px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#0A9D4F", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><CheckCircle2 size={17} color={WHITE} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Agregado al pedido</div>
            <div style={{ fontSize: 12, color: GRAY3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ap.product.nombre} · {ap.piezas} pieza{ap.piezas === 1 ? "" : "s"} · ${Number(ap.total).toFixed(2)}</div>
          </div>
          <button onClick={() => cerrar(true)} aria-label="Cerrar" className="oft-btn-press" style={{ background: GRAY, border: "none", borderRadius: "50%", width: 30, height: 30, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><X size={16} /></button>
        </div>
        <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>Combínalo con estos</div>
        <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4, marginBottom: 12, WebkitOverflowScrolling: "touch" }}>
          {ap.sugerencias.map(p => {
            const desde = precioPiezaDesde(p);
            return (
              <button key={p.id} type="button" onClick={() => abrirSugerido(p)} className="oft-btn-press" style={{ flex: "0 0 104px", textAlign: "left", background: WHITE, border: `1px solid ${GRAY2}`, borderRadius: 12, padding: 6, cursor: "pointer" }}>
                <div style={{ background: GRAY, borderRadius: 8, aspectRatio: "1 / 1", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 6 }}>
                  {p.imagen_url ? <img src={urlFotoSugerencia(p)} alt="" loading="eager" decoding="async" width={92} height={92} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Package size={28} color={GRAY3} strokeWidth={1.4} />}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.25, height: 29, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{p.nombre}</div>
                {desde !== null && <div style={{ fontSize: 11, color: RED, fontWeight: 800, marginTop: 3 }}>desde ${desde.toFixed(2)} c/u</div>}
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => cerrar(true)} className="oft-btn-press" style={{ flex: 1, padding: "12px 10px", borderRadius: 12, border: `1.5px solid ${GRAY2}`, background: WHITE, fontWeight: 800, fontSize: 14, cursor: "pointer" }}>Seguir comprando</button>
          <button onClick={verPedido} className="oft-btn-press" style={{ flex: 1, padding: "12px 10px", borderRadius: 12, border: "none", background: RED, color: WHITE, fontWeight: 800, fontSize: 14, cursor: "pointer" }}>Ver mi pedido ({numPedido})</button>
        </div>
      </div>
    </div>
  );
}

function FloatingCart() {
  const { cart, cartPulse, setShowCart, view } = useApp();
  const [bounce, setBounce] = useState(false);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + cartItemTotal(i), 0);

  useEffect(() => {
    if (cartPulse > 0) {
      setBounce(true);
      const t = setTimeout(() => setBounce(false), 500);
      return () => clearTimeout(t);
    }
  }, [cartPulse]);

  // Solo se muestra navegando inicio/catálogo/ofertas y con productos
  if (cartCount === 0 || !["home", "catalogo", "ofertas"].includes(view)) return null;

  return (
    <div
      onClick={() => setShowCart(true)}
      className={bounce ? "oft-cart-bounce" : ""}
      data-oft-carrito="1"
      style={{
        position: "fixed", bottom: 24, right: 24, zIndex: 150,
        background: RED, color: WHITE, borderRadius: 50,
        padding: "14px 20px", cursor: "pointer",
        display: "flex", alignItems: "center", gap: 12,
        boxShadow: "0 8px 24px rgba(227,30,36,0.4)",
        fontWeight: 800,
      }}
    >
      <div style={{ position: "relative", display: "flex" }}>
        <ShoppingCart size={24} strokeWidth={2.2} />
        <span style={{ position: "absolute", top: -8, right: -10, background: WHITE, color: RED, borderRadius: "50%", fontSize: 11, fontWeight: 900, minWidth: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", border: `2px solid ${RED}` }}>
          {cartCount}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
        <span style={{ fontSize: 11, opacity: 0.85, fontWeight: 600 }}>Ver pedido</span>
        <span style={{ fontSize: 16 }}>${total.toFixed(2)}</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  PÁGINA DE OFERTAS — "Ofertas de <campaña>": ofertas de un producto y
//  combos fijos, separados en Detal y Mayor, con buscador, contador
//  regresivo y precio normal vs precio de oferta.
// ═══════════════════════════════════════════════════════════════
function esc(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

// Lista de ofertas por lotes: dibuja las primeras y agrega más al acercarse al final (con 180+ ofertas, dibujarlas todas de golpe trababa la página).
function GrillaOfertas({ lista, vigente, campana }) {
  // Si el cliente llegó tocando "Oferta" en una tarjeta del catálogo, se dibuja todo (como siempre) para que el salto a esa oferta quede exacto.
  const [visibles, centinela] = useLoteProgresivo(lista.length, 24, `${lista.length}:${lista[0]?.oferta.id}:${lista[lista.length - 1]?.oferta.id}`, destinoOferta ? lista.length : 0); // se reinicia solo si cambia el filtro/orden, no por una actualización de stock
  return (
    <>
      <div className="oft-of-grid">
        {lista.slice(0, visibles).map((i, idx) => <OfertaCard key={i.oferta.id} info={i} delay={idx < 24 ? idx : 0} vigente={vigente} campana={campana} />)}
      </div>
      {visibles < lista.length && <div ref={centinela} aria-hidden="true" style={{ height: 1 }} />}
    </>
  );
}

const OfertaCard = memo(function OfertaCard({ info, delay, vigente, campana }) {
  const { agregarOfertaAlCarrito, cart, showToast, setQuickView } = useApp();
  // Ropa / calzado (productos con tallas o colores): por ahora se elige talla y color y se consulta por WhatsApp
  const tieneTallas = (p) => p.tiene_tallas && (p.tallas || "").trim();
  const tieneColores = (p) => p.tiene_colores && (p.colores || "").trim();
  const lineasConVariantes = info.lineas.filter(l => tieneTallas(l.product) || tieneColores(l.product));
  const modoConsulta = lineasConVariantes.length > 0;
  const [sel, setSel] = useState({}); // { [productoId]: { talla, color } }
  const setVar = (pid, campo, valor) => setSel(prev => ({ ...prev, [pid]: { ...(prev[pid] || {}), [campo]: valor } }));
  const [uni, setUni] = useState(1);
  const [okAnim, setOkAnim] = useState(false);
  const o = info.oferta;
  const enCarrito = cart.filter(i => i.esOferta && i.ofertaId === o.id).reduce((s, i) => s + i.unidades, 0);
  const limite = o.limite_por_pedido ? Math.max(0, o.limite_por_pedido - enCarrito) : Infinity;
  const stock = Number.isFinite(info.stockMax) ? Math.max(0, info.stockMax) : Infinity;
  const maxAhora = Math.min(limite, stock === Infinity ? Infinity : stock);
  const agotado = stock === 0;
  const sinMas = !agotado && maxAhora <= 0;
  const topeUni = Number.isFinite(maxAhora) ? Math.max(1, maxAhora) : 99;
  useEffect(() => { if (uni > topeUni) setUni(topeUni); }, [topeUni]);

  const agregar = () => {
    if (!vigente) return;
    const ok = agregarOfertaAlCarrito(info, uni);
    if (ok) { setOkAnim(true); setTimeout(() => setOkAnim(false), 1400); setUni(1); }
  };
  const consultarWhatsApp = () => {
    if (!vigente) return;
    for (const l of lineasConVariantes) {
      const v = sel[l.product.id] || {};
      if (tieneTallas(l.product) && !v.talla) { showToast(`Elige la talla${info.lineas.length > 1 ? ` de ${l.product.nombre}` : ""} primero`); return; }
      if (tieneColores(l.product) && !v.color) { showToast(`Elige el color${info.lineas.length > 1 ? ` de ${l.product.nombre}` : ""} primero`); return; }
    }
    const esC = o.tipo === "combo";
    let msg = `Hola Ofertodo, quiero consultar disponibilidad de esta oferta:\n\n*${campana ? `${campana.prefijo} ${campana.nombre}` : "Oferta"}*\n*${info.titulo}* (${esC ? "Combo" : "Oferta"} al ${o.seccion === "mayor" ? "mayor" : "detal"})`;
    msg += `\nPrecio de oferta: $${info.precioOferta.toFixed(2)}${info.precioNormal > info.precioOferta ? ` (antes $${info.precioNormal.toFixed(2)})` : ""}`;
    msg += `\nCantidad: ${uni} ${esC ? (uni === 1 ? "combo" : "combos") : (uni === 1 ? "oferta" : "ofertas")}`;
    msg += `\n\nIncluye:`;
    for (const l of info.lineas) {
      const v = sel[l.product.id] || {};
      msg += `\n• ${l.piezas * uni}x ${l.product.nombre}${l.product.referencia ? ` (Ref: ${l.product.referencia})` : ""}`;
      if (v.talla) msg += ` — Talla: ${v.talla}`;
      if (v.color) msg += ` — Color: ${v.color}`;
    }
    if (info.lineas.length === 1) msg += `\n\nVer producto: ${window.location.origin}/producto/${info.lineas[0].product.id}`;
    registrarEvento("consulta_whatsapp", o.id, `Consulta de oferta: ${info.titulo}`);
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
  };
  const imgs = info.imagenes.slice(0, 4);
  const esCombo = o.tipo === "combo";
  // Igual que en el catálogo: al tocar la foto o el nombre se abre el detalle del producto.
  // Si la oferta es de un solo producto se abre ese; si es un combo, cada línea de "Incluye" abre el suyo.
  const unico = info.lineas.length === 1 ? info.lineas[0].product : null;
  const abrir = (prod) => setQuickView({ ...prod, __oferta: { info, vigente, campana } });
  const verProducto = () => { if (unico) abrir(unico); };
  const ultimas = !agotado && stock <= 5 && Number.isFinite(stock);

  return (
    <div className="oft-of-card" data-of-id={o.id} style={{ animationDelay: `${Math.min(delay * 0.06, 0.6)}s`, opacity: agotado || !vigente ? 0.75 : 1 }}>
      <div className="oft-of-img" onClick={unico ? verProducto : undefined} title={unico ? "Ver detalle" : undefined} style={unico ? { cursor: "pointer" } : undefined}>
        {o.imagen_url || !esCombo || imgs.length < 2
          ? (info.imagen ? <img src={imagenOptimizada(info.imagen, 500)} alt={info.titulo} loading="lazy" /> : <div className="oft-of-noimg"><Package size={40} color={GRAY3} /></div>)
          : (
            <div className={"oft-of-collage c" + imgs.length}>
              {imgs.map((u, i) => <img key={i} src={imagenOptimizada(u, 300)} alt="" loading="lazy" />)}
            </div>
          )}
        {info.pct > 0 && <div className="oft-of-pct">-{info.pct}%</div>}
        {esCombo && <div className="oft-of-combo-tag"><Boxes size={12} /> COMBO</div>}
        {o.etiqueta && <div className="oft-of-ribbon">{o.etiqueta}</div>}
        {agotado && <div className="oft-of-agotado">AGOTADO</div>}
      </div>
      <div className="oft-of-body">
        <div className="oft-of-title" onClick={unico ? verProducto : undefined} style={unico ? { cursor: "pointer" } : undefined}>{info.titulo}</div>
        {unico && <div onClick={verProducto} style={{ fontSize: 12, fontWeight: 700, color: RED, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, width: "fit-content" }}><Eye size={13} /> Ver producto</div>}
        {esCombo ? (
          <div className="oft-of-incluye">
            <div style={{ fontWeight: 800, fontSize: 11, color: GRAY3, marginBottom: 3 }}>INCLUYE · {info.totalPiezas} piezas</div>
            {info.lineas.map((l, i) => <div key={i} className="oft-of-linea" onClick={() => abrir(l.product)} title="Ver detalle" style={{ cursor: "pointer", textDecoration: "underline", textDecorationColor: GRAY2, textUnderlineOffset: 2 }}><b>{l.piezas}×</b> {l.product.nombre}</div>)}
            {o.descripcion && <div style={{ fontSize: 11.5, color: GRAY3, marginTop: 4 }}>{o.descripcion}</div>}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: GRAY3 }}>
            {o.presentacion === "pieza" ? "Por pieza" : `${info.totalPiezas} piezas · ${o.presentacion === "media" ? "media docena" : "docena"}`}
            {info.totalPiezas > 1 && <> · ${(info.precioOferta / info.totalPiezas).toFixed(2)} c/u</>}
          </div>
        )}
        <div className="oft-of-prices">
          {info.precioNormal > info.precioOferta && <span className="oft-of-old">${info.precioNormal.toFixed(2)}</span>}
          <span className="oft-of-new">${info.precioOferta.toFixed(2)}</span>
        </div>
        {info.ahorro > 0.005 && <div className="oft-of-save"><Sparkles size={12} /> Ahorras ${info.ahorro.toFixed(2)}</div>}
        {ultimas && <div className="oft-of-last"><AlertTriangle size={12} /> ¡Quedan solo {stock}!</div>}
        {o.limite_por_pedido && <div style={{ fontSize: 11, color: GRAY3 }}>Máx. {o.limite_por_pedido} por pedido</div>}
        {modoConsulta && (
          <div className="oft-of-variantes">
            {lineasConVariantes.map(l => (
              <div key={l.product.id} style={{ marginTop: 4 }}>
                {info.lineas.length > 1 && <div style={{ fontSize: 11.5, fontWeight: 800, marginBottom: 4 }}>{l.product.nombre}</div>}
                <VariantPicker product={l.product} talla={(sel[l.product.id] || {}).talla || ""} setTalla={v => setVar(l.product.id, "talla", v)} color={(sel[l.product.id] || {}).color || ""} setColor={v => setVar(l.product.id, "color", v)} />
              </div>
            ))}
            <div style={{ fontSize: 11, color: GRAY3, marginTop: 6 }}>¿Necesitas varias tallas o colores? Indícalo en el mensaje de WhatsApp.</div>
          </div>
        )}
        <div className="oft-of-actions">
          <div className="oft-of-stepper">
            <button onClick={() => setUni(u => Math.max(1, u - 1))} disabled={uni <= 1 || agotado} aria-label="Menos">−</button>
            <span>{uni}</span>
            <button onClick={() => setUni(u => Math.min(topeUni, u + 1))} disabled={uni >= topeUni || agotado || (sinMas && !modoConsulta)} aria-label="Más">+</button>
          </div>
          {modoConsulta ? (
            <button className="oft-of-add oft-of-wa oft-btn-press" onClick={consultarWhatsApp} disabled={agotado || !vigente}>
              {agotado ? "Agotado" : !vigente ? "Terminó" : <><MessageCircle size={16} /> Consultar</>}
            </button>
          ) : (
          <button className={"oft-of-add oft-btn-press" + (okAnim ? " ok" : "")} onClick={agregar} disabled={agotado || sinMas || !vigente}>
            {agotado ? "Agotado" : !vigente ? "Terminó" : sinMas ? "Límite en tu pedido" : okAnim ? <><CheckCircle2 size={16} /> ¡Agregado!</> : <><ShoppingCart size={16} /> Agregar</>}
          </button>
          )}
        </div>
      </div>
    </div>
  );
});

// Tiempo de una campaña: cronómetro grande, y si tiene "tiempo extra", el cronómetro pequeño hacia el nuevo fin.
// fecha_fin es el nuevo fin; fecha_fin_original es el fin normal. Al llegar el fin normal el cronómetro grande
// queda en cero y se muestra "Oferta extendida".
function tiempoCampana(c, ahora) {
  const restante = c?.fecha_fin ? tiempoRestante(c.fecha_fin, ahora) : null;
  const vigente = !!c && !(restante && restante.terminado);
  const finNormal = (c?.fecha_fin_original && c?.fecha_fin && new Date(c.fecha_fin_original).getTime() < new Date(c.fecha_fin).getTime()) ? c.fecha_fin_original : null;
  const enExtension = !!finNormal && ahora >= new Date(finNormal).getTime();
  const tGrande = enExtension ? { d: 0, h: 0, m: 0, s: 0 } : (finNormal ? tiempoRestante(finNormal, ahora) : restante);
  return { restante, vigente, finNormal, enExtension, tGrande };
}

// Mezcla un color #rrggbb con blanco (f = 0..1) para textos legibles sobre cualquier fondo de campaña.
function aclararHex(hex, f = 0.55) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (v) => Math.round(v + (255 - v) * f).toString(16).padStart(2, "0");
  return "#" + mix(r) + mix(g) + mix(b);
}

// Portada grande de una campaña (se usa cuando hay DOS campañas activas a la vez).
// Foto de portada opcional: si no hay, se arma con los colores de la campaña.
function PortadaCampana({ d, onVer, elegida = false, atenuada = false }) {
  const { c, todas, maxPct, t } = d;
  const A = c.color_principal || RED, B = c.color_secundario || BLACK;
  const pad = (n) => String(n).padStart(2, "0");
  const mover = (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", (x * 7).toFixed(2) + "deg");
    el.style.setProperty("--rx", (-y * 5).toFixed(2) + "deg");
    el.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%");
    el.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
  };
  const soltar = (e) => { const el = e.currentTarget; el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); el.style.setProperty("--mx", "50%"); el.style.setProperty("--my", "40%"); };
  return (
    <div role="button" tabIndex={0} className={"oft-dx-card" + (elegida ? " elegida" : "") + (atenuada ? " atenuada" : "")} onClick={onVer} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onVer(); } }} onPointerMove={mover} onPointerLeave={soltar}
      aria-label={`Ver ${c.prefijo || ""} ${c.nombre}`}
      style={{ "--oa": A, "--ob": B, "--oaL": aclararHex(A, 0.6), "--oa55": A + "55", "--oa99": A + "99", "--ob99": B + "99", "--obF2": B + "F2" }}>
      <div className="oft-dx-in">
        {c.imagen_portada_url
          ? <img className="oft-dx-cover" src={c.imagen_portada_url} alt="" loading="eager" />
          : <div className="oft-dx-nocover"><i style={{ background: A }} /><i style={{ background: "#fff" }} /><i style={{ background: A }} /></div>}
        <div className="oft-dx-fade" />
        <div className="oft-dx-glare" />
        <div className="oft-dx-body">
          <div className="oft-dx-pre">{c.prefijo}</div>
          <h2 className="oft-dx-name">{c.nombre}</h2>
          {c.subtitulo && <p className="oft-dx-sub">{c.subtitulo}</p>}
          <div className="oft-dx-chips">
            <span className="oft-dx-chip">{todas.length} {todas.length === 1 ? "oferta" : "ofertas"}</span>
            {maxPct > 0 && <span className="oft-dx-chip hot"><Sparkles size={13} /> Hasta {maxPct}% de descuento</span>}
          </div>
          {t.restante && !t.restante.terminado ? (
            <div className="oft-dx-time">
              <span className="oft-dx-time-l">{t.enExtension ? "Oferta extendida" : "Termina en"}</span>
              <div className="oft-dx-cd">
                {t.tGrande.d > 0 && <div><b>{pad(t.tGrande.d)}</b><small>días</small></div>}
                <div><b>{pad(t.tGrande.h)}</b><small>horas</small></div>
                <div><b>{pad(t.tGrande.m)}</b><small>min</small></div>
                <div><b key={t.tGrande.s}>{pad(t.tGrande.s)}</b><small>seg</small></div>
              </div>
              {t.enExtension && <div className="oft-dx-ext">Quedan {t.restante.d > 0 ? `${t.restante.d}d ` : ""}{pad(t.restante.h)}:{pad(t.restante.m)}:{pad(t.restante.s)}</div>}
            </div>
          ) : (
            <div className="oft-dx-time"><span className="oft-dx-time-l">Por tiempo limitado · hasta agotar existencias</span></div>
          )}
          <span className="oft-dx-go">{elegida ? <>Estás viendo estas ofertas <CheckCircle2 size={18} /></> : <>Ver las ofertas <ChevronDown size={18} /></>}</span>
        </div>
      </div>
    </div>
  );
}

function OfertasView() {
  const { campanaActiva, products, cargarOfertas, setView, setCatalogCat, loading } = useApp();
  const [q, setQ] = useState("");
  const [seccion, setSeccion] = useState("todas");
  const [tipo, setTipo] = useState("todo");
  const [orden, setOrden] = useState("destacado");
  const [campSel, setCampSel] = useState(() => (destinoOferta && destinoOferta.campanaId != null ? destinoOferta.campanaId : null)); // con dos campañas: null = solo las 2 portadas; o el id de la campaña elegida
  const [ahora, setAhora] = useState(Date.now());
  // En celular, la barra de búsqueda/filtros se esconde al bajar (para ver bien los productos) y reaparece al subir
  const [barOculta, setBarOculta] = useState(false);
  useEffect(() => {
    let ultimo = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - ultimo;
      if (Math.abs(dy) < 6) return;
      ultimo = y;
      const enfocado = document.activeElement && document.activeElement.closest && document.activeElement.closest(".oft-of-bar");
      if (y < 420 || dy < 0 || enfocado) setBarOculta(false); else setBarOculta(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!campanaActiva || Date.now() - ultimaCargaOfertas > 60000) cargarOfertas(); // ya cargadas hace poco: se muestran al instante
    registrarEvento("ver_ofertas");
    // Si el cliente llegó tocando "Oferta" en una tarjeta del catálogo, baja directo a esa oferta y la resalta un momento
    const d = destinoOferta; destinoOferta = null;
    if (d) {
      let intentos = 0;
      // Deja la oferta elegida en el CENTRO de la pantalla (si es más alta que la pantalla, la deja justo debajo de la barra superior)
      const centrar = (suave) => {
        const el = document.querySelector(`[data-of-id="${d.id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const alto = window.innerHeight || 800;
        const y = r.height >= alto - 120 ? r.top + window.scrollY - 84 : r.top + window.scrollY - (alto - r.height) / 2;
        const destino = Math.max(0, y);
        if (suave !== "solo-si-hace-falta" || Math.abs(destino - window.scrollY) > 24) window.scrollTo({ top: destino, behavior: "smooth" });
        return el;
      };
      const ir = () => {
        const el = centrar(true);
        if (!el) { if (++intentos < 14) setTimeout(ir, 150); return; }
        el.classList.add("oft-of-flash");
        setTimeout(() => el.classList.remove("oft-of-flash"), 3000);
        // La tarjeta aparece con una pequeña animación: se vuelve a centrar cuando termina para que quede exacta
        setTimeout(() => centrar("solo-si-hace-falta"), 1100);
      };
      setTimeout(ir, 300);
    }
  }, []);
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);

  // Las ofertas se calculan UNA vez (no cada segundo): solo el reloj de la cuenta regresiva cambia cada segundo.
  const datosBase = useMemo(() => {
    const productosPorId = {};
    products.forEach(p => { productosPorId[p.id] = p; });
    // Campañas activas (hasta 2). Con una sola, la página se ve como siempre.
    const camps = (campanaActiva?.campanas && campanaActiva.campanas.length) ? campanaActiva.campanas : (campanaActiva?.campana ? [campanaActiva.campana] : []);
    const itemsDe = (c) => (campanaActiva?.items || []).filter(it => camps.length === 1 || it.campana_id === c.id);
    return camps.map(c => {
      const todas = itemsDe(c).map(it => ofertaInfo(it, productosPorId, campanaActiva.combos)).filter(Boolean);
      return { c, todas, maxPct: todas.reduce((m, i) => Math.max(m, i.pct), 0) };
    });
  }, [campanaActiva, products]);
  const datos = datosBase.map(d => ({ ...d, t: tiempoCampana(d.c, ahora) })).filter(d => d.t.vigente);
  const dual = datos.length >= 2;
  // Con dos campañas activas solo se ven las 2 portadas; las ofertas aparecen al elegir una.
  const elegida = dual && campSel !== null && datos.some(d => String(d.c.id) === String(campSel)) ? datos.find(d => String(d.c.id) === String(campSel)) : null;
  const soloPortadas = dual && !elegida;

  // Cada campaña con sus ofertas ya filtradas/ordenadas. Se recalcula solo cuando cambia algo de verdad
  // (búsqueda, orden, tipo, campaña elegida o productos), no con el reloj de cada segundo.
  const nq = esc(q).trim();
  const vigKey = datos.map(d => d.c.id).join(",");
  const elegidaId = elegida ? elegida.c.id : null;
  const bloquesBase = useMemo(() => {
    const vigentes = new Set(vigKey ? vigKey.split(",") : []);
    const coincide = (i) => {
      if (!nq) return true;
      const texto = esc([i.titulo, i.oferta.descripcion, i.oferta.etiqueta, ...i.lineas.flatMap(l => [l.product.nombre, l.product.referencia])].join(" "));
      return nq.split(/\s+/).every(w => texto.includes(w));
    };
    const ordenar = (arr) => {
      const a = [...arr];
      if (orden === "descuento") a.sort((x, y) => y.pct - x.pct);
      else if (orden === "menor") a.sort((x, y) => x.precioOferta - y.precioOferta);
      else if (orden === "mayor") a.sort((x, y) => y.precioOferta - x.precioOferta);
      return agruparOfertasPorFlexPack(a);
    };
    return datosBase
      .filter(d => vigentes.has(String(d.c.id)))
      .filter(d => !dual || (elegidaId != null && d.c.id === elegidaId))
      .map(d => {
        const filtradas = d.todas.filter(i => coincide(i) && (tipo === "todo" || i.oferta.tipo === tipo));
        return {
          ...d,
          detal: ordenar(filtradas.filter(i => i.oferta.seccion === "detal")),
          mayor: ordenar(filtradas.filter(i => i.oferta.seccion === "mayor")),
        };
      });
  }, [datosBase, vigKey, dual, elegidaId, nq, tipo, orden]);
  const bloques = bloquesBase.map(b => ({ ...b, t: (datos.find(d => d.c.id === b.c.id) || {}).t }));

  if (loading && !campanaActiva) return <Spinner />;

  if (datos.length === 0) {
    return (
      <div className="oft-section" style={{ ...S.section, textAlign: "center", padding: "80px 24px" }}>
        <Tag size={56} color={GRAY3} strokeWidth={1.3} style={{ margin: "0 auto 14px" }} />
        <h2 style={{ fontWeight: 900, fontSize: 24, margin: "0 0 8px" }}>Por ahora no hay ofertas activas</h2>
        <p style={{ color: GRAY3, maxWidth: 420, margin: "0 auto 22px" }}>Estamos preparando la próxima campaña. Mientras tanto, mira todo nuestro catálogo.</p>
        <button className="oft-btn-press" style={{ ...S.btnRed, padding: "12px 26px" }} onClick={() => { setCatalogCat(0); setView("catalogo"); }}>Ver catálogo</button>
      </div>
    );
  }

  const prim = datos[0];
  const c = prim.c;
  const A = c.color_principal || RED, B = c.color_secundario || BLACK;
  const t1 = prim.t;
  const maxPct = prim.maxPct;
  const todasLasOfertas = datos.flatMap(d => d.todas);
  const baseChips = dual ? (elegida ? elegida.todas : []) : todasLasOfertas;
  const cntDetal = baseChips.filter(i => i.oferta.seccion === "detal").length;
  const cntMayor = baseChips.filter(i => i.oferta.seccion === "mayor").length;
  const hayDetal = (b) => seccion !== "mayor" && b.detal.length > 0;
  const hayMayor = (b) => seccion !== "detal" && b.mayor.length > 0;
  const sinResultados = !bloques.some(b => hayDetal(b) || hayMayor(b));
  const pad = (n) => String(n).padStart(2, "0");

  const verCampana = (id) => {
    setCampSel(id);
    setSeccion("todas");
    setTimeout(() => {
      const el = document.getElementById("oft-barra-ofertas");
      if (el) { const y = el.getBoundingClientRect().top + window.scrollY - 62; window.scrollTo({ top: y, behavior: "smooth" }); }
    }, 80);
  };
  const volverAPortadas = () => { setCampSel(null); setQ(""); setSeccion("todas"); setTipo("todo"); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const seccionHtml = (titulo, sub, lista, clave, camp, vig) => (
    <div className="oft-of-seccion" key={clave}>
      <div className="oft-of-sec-head"><span style={{ background: "var(--oa)" }} />
        <div><h2>{titulo}</h2><p>{sub}</p></div>
        <em>{lista.length} {lista.length === 1 ? "oferta" : "ofertas"}</em>
      </div>
      <GrillaOfertas lista={lista} vigente={vig} campana={camp} />
    </div>
  );

  const varsDe = (cc) => { const a = cc.color_principal || RED, b = cc.color_secundario || BLACK; return { "--oa": a, "--ob": b, "--oa22": a + "22", "--oa66": a + "66" }; };

  return (
    <div className="oft-of-page" style={varsDe(c)}>
      <style>{`
        @keyframes ofShine { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        @keyframes ofFloat { 0%,100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-14px) rotate(6deg); } }
        @keyframes ofPulse { 0%,100% { transform: scale(1) rotate(-6deg); } 50% { transform: scale(1.12) rotate(-6deg); } }
        @keyframes ofIn { from { opacity: 0; transform: translateY(22px) scale(0.97); } to { opacity: 1; transform: none; } }
        @keyframes ofTick { 0% { transform: translateY(-6px); opacity: 0.2; } 100% { transform: none; opacity: 1; } }
        @keyframes ofOk { 0% { transform: scale(0.9); } 50% { transform: scale(1.06); } 100% { transform: scale(1); } }
        @keyframes ofKen { 0% { transform: scale(1.02); } 100% { transform: scale(1.12); } }
        @keyframes ofBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(4px); } }
        @keyframes ofGlow { 0%,100% { box-shadow: 0 0 0 0 var(--oa99); } 55% { box-shadow: 0 0 0 8px transparent; } }
        @keyframes ofSweep { 0% { transform: translateX(-120%); } 100% { transform: translateX(120%); } }
        .oft-of-hero { position: relative; overflow: hidden; padding: 48px 20px 40px; text-align: center; color: #fff; }
        .oft-of-hero > *:not(.blob):not(.oft-of-cover):not(.oft-of-coverfade) { position: relative; z-index: 2; }
        .oft-of-hero.conportada { min-height: 380px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .oft-of-cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: ofKen 14s ease-in-out infinite alternate; }
        .oft-of-coverfade { position: absolute; inset: 0; }
        .oft-of-hero .blob { position: absolute; border-radius: 50%; opacity: 0.18; animation: ofFloat 7s ease-in-out infinite; pointer-events: none; }
        .oft-of-pre { font-weight: 800; letter-spacing: 3px; text-transform: uppercase; font-size: 14px; opacity: 0.85; animation: ofIn .6s both; }
        .oft-of-name { font-weight: 900; font-size: clamp(38px, 9vw, 84px); line-height: 1.02; margin: 6px 0 10px; background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: ofShine 4s linear infinite, ofIn .7s .1s both; }
        .oft-of-sub { max-width: 560px; margin: 0 auto; font-size: 16px; opacity: 0.9; animation: ofIn .7s .2s both; }
        .oft-of-count { display: inline-flex; gap: 10px; margin-top: 22px; animation: ofIn .7s .3s both; }
        .oft-of-count div { background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22); backdrop-filter: blur(4px); border-radius: 12px; min-width: 62px; padding: 8px 6px; }
        .oft-of-count b { display: block; font-size: 28px; font-weight: 900; font-variant-numeric: tabular-nums; }
        .oft-of-count small { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; opacity: 0.75; }
        .oft-of-count .s b { animation: ofTick .5s ease both; }
        @keyframes ofDot { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.35; transform: scale(0.7); } }
        .oft-of-ext { margin-top: 16px; display: flex; flex-direction: column; align-items: center; gap: 7px; animation: ofIn .6s both; }
        .oft-of-ext .lbl { display: inline-flex; align-items: center; gap: 8px; padding: 6px 16px; border-radius: 30px; font-weight: 900; font-size: 14px; letter-spacing: .4px; background: var(--oa); color: #fff; box-shadow: 0 4px 16px rgba(0,0,0,0.25); }
        .oft-of-ext .lbl i { width: 8px; height: 8px; border-radius: 50%; background: #fff; animation: ofDot 1.2s ease-in-out infinite; }
        .oft-of-ext .mini { font-size: 15px; font-weight: 800; font-variant-numeric: tabular-nums; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; padding: 3px 12px; }
        .oft-of-ext .mini small { font-weight: 600; opacity: 0.8; margin-right: 6px; font-size: 11px; }
        .oft-of-maxpct { display: inline-block; margin-top: 18px; padding: 6px 16px; border-radius: 30px; font-weight: 900; font-size: 14px; animation: ofIn .7s .4s both; }
        .oft-of-bar { position: sticky; top: 60px; z-index: 40; background: #fff; border-bottom: 1px solid ${GRAY2}; padding: 12px 16px; box-shadow: 0 4px 14px rgba(0,0,0,0.05); }
        .oft-of-bar-in { max-width: 1152px; margin: 0 auto; display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .oft-of-search { flex: 1 1 260px; position: relative; }
        .oft-of-search input { width: 100%; border: 2px solid ${GRAY2}; border-radius: 30px; padding: 11px 40px 11px 42px; font-size: 15px; outline: none; transition: border-color .2s, box-shadow .2s; }
        .oft-of-search input:focus { border-color: var(--oa); box-shadow: 0 0 0 4px var(--oa22); }
        .oft-of-search .ic { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: ${GRAY3}; }
        .oft-of-search .x { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: ${GRAY2}; border: none; width: 24px; height: 24px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .oft-of-chip { border: 2px solid ${GRAY2}; background: #fff; border-radius: 30px; padding: 8px 14px; font-weight: 700; font-size: 13px; cursor: pointer; transition: all .18s; white-space: nowrap; }
        .oft-of-chip:hover { border-color: var(--oa); }
        .oft-of-chip.on { background: var(--oa); border-color: var(--oa); color: #fff; transform: scale(1.04); }
        .oft-of-chip .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 7px; vertical-align: 0; }
        .oft-of-sel { border: 2px solid ${GRAY2}; border-radius: 30px; padding: 8px 12px; font-size: 13px; font-weight: 700; background: #fff; }
        .oft-of-chips { display: contents; }
        .oft-of-sortw { display: contents; }
        .oft-of-sorticon { display: none; }
        .oft-of-wrap { max-width: 1200px; margin: 0 auto; padding: 34px 24px 110px; }
        .oft-of-seccion { margin-bottom: 40px; }
        .oft-of-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .oft-of-sec-head > span { width: 6px; height: 40px; border-radius: 4px; }
        .oft-of-sec-head h2 { margin: 0; font-size: 24px; font-weight: 900; line-height: 1.15; letter-spacing: -0.2px; }
        .oft-of-sec-head p { margin: 2px 0 0; font-size: 13px; color: ${GRAY3}; }
        .oft-of-sec-head em { margin-left: auto; font-style: normal; font-size: 12px; font-weight: 800; color: ${GRAY3}; }
        .oft-of-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 18px; }
        .oft-of-card { background: #fff; border: 1px solid ${GRAY2}; border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 2px 10px rgba(0,0,0,0.05); animation: ofIn .55s cubic-bezier(.16,1,.3,1) both; transition: transform .25s, box-shadow .25s, border-color .25s; }
        .oft-of-card.oft-of-flash { border-color: #ED1C24; box-shadow: 0 0 0 3px #ED1C24, 0 10px 30px rgba(237,28,36,0.35) !important; }
        .oft-of-card:hover { transform: translateY(-6px); box-shadow: 0 14px 30px rgba(0,0,0,0.13); border-color: var(--oa); }
        .oft-of-img { position: relative; aspect-ratio: 1 / 1; background: ${GRAY}; overflow: hidden; }
        .oft-of-img > img { width: 100%; height: 100%; object-fit: cover; transition: transform .5s; }
        .oft-of-card:hover .oft-of-img > img, .oft-of-card:hover .oft-of-collage img { transform: scale(1.07); }
        .oft-of-noimg { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .oft-of-collage { display: grid; width: 100%; height: 100%; gap: 2px; }
        .oft-of-collage.c2 { grid-template-columns: 1fr 1fr; } .oft-of-collage.c3 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; } .oft-of-collage.c3 img:first-child { grid-row: span 2; } .oft-of-collage.c4 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
        .oft-of-collage img { width: 100%; height: 100%; object-fit: cover; transition: transform .5s; min-height: 0; }
        .oft-of-pct { position: absolute; top: 10px; right: 10px; background: var(--oa); color: #fff; font-weight: 900; font-size: 15px; padding: 7px 11px; border-radius: 12px; animation: ofPulse 2.2s ease-in-out infinite; box-shadow: 0 4px 12px var(--oa66); }
        .oft-of-combo-tag { position: absolute; top: 10px; left: 10px; background: var(--ob); color: #fff; font-weight: 800; font-size: 11px; padding: 5px 9px; border-radius: 8px; display: flex; align-items: center; gap: 4px; }
        .oft-of-ribbon { position: absolute; bottom: 10px; left: 10px; background: #FFD43B; color: #111; font-weight: 900; font-size: 11px; padding: 4px 10px; border-radius: 8px; }
        .oft-of-agotado { position: absolute; inset: 0; background: rgba(255,255,255,0.7); display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 20px; letter-spacing: 2px; color: #333; }
        .oft-of-body { padding: 14px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
        .oft-of-title { font-weight: 900; font-size: 16px; line-height: 1.25; }
        .oft-of-incluye { background: ${GRAY}; border-radius: 10px; padding: 8px 10px; }
        .oft-of-linea { font-size: 12.5px; line-height: 1.5; }
        .oft-of-prices { display: flex; align-items: baseline; gap: 10px; margin-top: auto; padding-top: 4px; flex-wrap: wrap; }
        .oft-of-old { text-decoration: line-through; color: ${GRAY3}; font-size: 15px; font-weight: 600; }
        .oft-of-new { color: var(--oa); font-weight: 900; font-size: 28px; line-height: 1; }
        .oft-of-save { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 800; color: #0A7D3B; background: #E3F7EA; border-radius: 8px; padding: 3px 9px; align-self: flex-start; }
        .oft-of-last { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 800; color: #B45309; }
        .oft-of-actions { display: flex; gap: 8px; margin-top: 6px; }
        .oft-of-stepper { display: flex; align-items: center; border: 2px solid ${GRAY2}; border-radius: 12px; overflow: hidden; }
        .oft-of-stepper button { width: 34px; height: 100%; min-height: 42px; border: none; background: ${GRAY}; font-size: 18px; font-weight: 800; cursor: pointer; }
        .oft-of-stepper button:disabled { opacity: 0.35; cursor: default; }
        .oft-of-stepper span { min-width: 30px; text-align: center; font-weight: 900; }
        .oft-of-add { flex: 1; border: none; border-radius: 12px; background: var(--oa); color: #fff; font-weight: 800; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 42px; transition: background .2s, transform .15s; }
        .oft-of-add:hover:not(:disabled) { filter: brightness(1.08); }
        .oft-of-add.oft-of-wa { background: #25D366; }
        .oft-of-variantes { border-top: 1px dashed #E0E0E0; padding-top: 8px; margin-top: 2px; }
        .oft-of-add.ok { background: #0A9D4F; animation: ofOk .4s ease; }
        .oft-of-add:disabled { background: ${GRAY2}; color: ${GRAY3}; cursor: default; }

        /* ── DOS CAMPAÑAS ACTIVAS: portadas grandes ── */
        .oft-dx { position: relative; overflow: hidden; background: #08080d; color: #fff; padding: 40px 20px 52px; isolation: isolate; }
        .oft-dx::before { content: ""; position: absolute; inset: 0; z-index: -2; background: radial-gradient(55% 60% at 12% 0%, var(--g1) 0%, transparent 70%), radial-gradient(55% 60% at 92% 8%, var(--g2) 0%, transparent 70%); }
        .oft-dx::after { content: ""; position: absolute; inset: 0; z-index: -1; opacity: .5; background-image: linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px); background-size: 44px 44px; -webkit-mask-image: radial-gradient(70% 80% at 50% 30%, #000 20%, transparent 80%); mask-image: radial-gradient(70% 80% at 50% 30%, #000 20%, transparent 80%); }
        .oft-dx-head { max-width: 1200px; margin: 0 auto 26px; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; animation: ofIn .6s both; }
        .oft-dx-live { display: inline-flex; align-items: center; gap: 9px; padding: 7px 16px; border-radius: 30px; font-weight: 800; font-size: 13px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); backdrop-filter: blur(6px); }
        .oft-dx-live i { width: 8px; height: 8px; border-radius: 50%; background: #3DF08C; box-shadow: 0 0 10px #3DF08C; animation: ofDot 1.3s ease-in-out infinite; }
        .oft-dx-hint { font-size: 14px; opacity: .72; }
        .oft-dx-grid { max-width: 1200px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
        .oft-dx-card { --rx: 0deg; --ry: 0deg; --mx: 50%; --my: 40%; position: relative; display: block; width: 100%; text-align: left; font: inherit; color: #fff; cursor: pointer; padding: 2px; border: none; border-radius: 28px; background: linear-gradient(120deg, var(--oa), rgba(255,255,255,.12) 35%, var(--oa) 70%, rgba(255,255,255,.12)); background-size: 250% 100%; animation: ofShine 6s linear infinite, ofIn .7s both; transform: perspective(1000px) rotateX(var(--rx)) rotateY(var(--ry)); transition: transform .18s ease-out, box-shadow .3s; box-shadow: 0 18px 50px -12px var(--oa55); }
        .oft-dx-card.atenuada { opacity: .6; filter: saturate(.7); }
        .oft-dx-card.atenuada:hover { opacity: .95; filter: none; }
        .oft-dx-card.elegida { box-shadow: 0 0 0 3px #fff, 0 26px 70px -10px var(--oa99); }
        .oft-dx-card.elegida .oft-dx-go svg { animation: none; }
        .oft-dx-card:nth-child(2) { animation-delay: 0s, .12s; }
        .oft-dx-card:hover { box-shadow: 0 26px 70px -10px var(--oa99); }
        .oft-dx-card:focus-visible { outline: 3px solid #fff; outline-offset: 4px; }
        .oft-dx-in { position: relative; overflow: hidden; border-radius: 26px; min-height: 470px; background: var(--ob); display: flex; }
        .oft-dx-cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: ofKen 16s ease-in-out infinite alternate; }
        .oft-dx-nocover { position: absolute; inset: 0; background: linear-gradient(145deg, var(--ob) 0%, var(--ob) 45%, var(--oa55) 100%); overflow: hidden; }
        .oft-dx-nocover i { position: absolute; border-radius: 50%; opacity: .22; animation: ofFloat 8s ease-in-out infinite; }
        .oft-dx-nocover i:nth-child(1) { width: 260px; height: 260px; top: -80px; right: -60px; }
        .oft-dx-nocover i:nth-child(2) { width: 120px; height: 120px; top: 40%; left: 8%; animation-delay: 2s; opacity: .12; }
        .oft-dx-nocover i:nth-child(3) { width: 180px; height: 180px; bottom: 18%; right: 10%; animation-delay: 4s; }
        .oft-dx-fade { position: absolute; inset: 0; background: linear-gradient(to top, var(--obF2) 0%, var(--ob99) 48%, transparent 100%); }
        .oft-dx-glare { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(420px circle at var(--mx) var(--my), rgba(255,255,255,.16), transparent 60%); mix-blend-mode: soft-light; opacity: 0; transition: opacity .25s; }
        .oft-dx-card:hover .oft-dx-glare { opacity: 1; }
        .oft-dx-in::after { content: ""; position: absolute; top: 0; bottom: 0; width: 40%; left: 0; background: linear-gradient(100deg, transparent, rgba(255,255,255,.10), transparent); animation: ofSweep 5.5s ease-in-out infinite; pointer-events: none; }
        .oft-dx-body { position: relative; z-index: 2; margin-top: auto; padding: 30px 28px 28px; width: 100%; display: flex; flex-direction: column; gap: 10px; }
        .oft-dx-pre { font-weight: 800; letter-spacing: 3px; text-transform: uppercase; font-size: 13px; opacity: .85; }
        .oft-dx-name { margin: 0; font-weight: 900; font-size: clamp(40px, 5.2vw, 68px); line-height: 1; letter-spacing: -1px; background: linear-gradient(90deg, #fff, var(--oaL), #fff, var(--oaL)); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: ofShine 5s linear infinite; filter: drop-shadow(0 2px 14px rgba(0,0,0,.38)); }
        .oft-dx-sub { margin: 0; font-size: 15px; line-height: 1.45; opacity: .92; max-width: 46ch; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .oft-dx-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; }
        .oft-dx-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 13px; border-radius: 30px; font-weight: 800; font-size: 13px; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.26); backdrop-filter: blur(6px); }
        .oft-dx-chip.hot { background: var(--oa); border-color: transparent; animation: ofGlow 2.2s ease-out infinite; }
        .oft-dx-time { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
        .oft-dx-time-l { font-size: 12.5px; font-weight: 700; opacity: .8; }
        .oft-dx-cd { display: flex; gap: 8px; }
        .oft-dx-cd div { min-width: 58px; text-align: center; padding: 7px 6px; border-radius: 12px; background: rgba(0,0,0,.38); border: 1px solid rgba(255,255,255,.2); backdrop-filter: blur(6px); }
        .oft-dx-cd b { display: block; font-size: 24px; font-weight: 900; line-height: 1.1; font-variant-numeric: tabular-nums; animation: ofTick .5s ease both; }
        .oft-dx-cd small { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; opacity: .72; }
        .oft-dx-ext { font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; opacity: .9; }
        .oft-dx-go { box-sizing: border-box; align-self: flex-start; margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px; border-radius: 30px; background: #fff; color: var(--ob); font-weight: 900; font-size: 15px; transition: transform .2s, box-shadow .2s; box-shadow: 0 6px 22px rgba(0,0,0,.35); }
        .oft-dx-go svg { color: var(--oa); animation: ofBob 1.6s ease-in-out infinite; }
        .oft-dx-card:hover .oft-dx-go { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(0,0,0,.45); }

        /* ── Cabecera de cada campaña en la lista ── */
        .oft-of-camp { scroll-margin-top: 120px; margin-bottom: 14px; }
        .oft-of-camphead { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; border-radius: 20px; padding: 18px 22px; margin-bottom: 26px; color: #fff; background: linear-gradient(120deg, var(--ob) 0%, var(--ob) 55%, var(--oa66) 100%); position: relative; overflow: hidden; }
        .oft-of-camphead::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: var(--oa); box-shadow: 0 0 18px var(--oa); }
        .oft-of-camphead h2 { margin: 0; font-size: 28px; font-weight: 900; line-height: 1.1; }
        .oft-of-camphead h2 small { display: block; font-size: 12px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; opacity: .75; margin-bottom: 3px; }
        .oft-of-camphead .cnt { margin-left: auto; font-weight: 800; font-size: 13px; padding: 6px 14px; border-radius: 30px; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.24); white-space: nowrap; }
        .oft-of-camphead .cnt b { font-variant-numeric: tabular-nums; }

        @media (max-width: 900px) {
          .oft-dx-grid { grid-template-columns: 1fr; gap: 18px; }
          .oft-dx-in { min-height: 400px; }
        }
        @media (max-width: 768px) {
          .oft-of-bar { transition: transform .28s ease, box-shadow .28s; padding: 8px 12px; box-shadow: none; }
          .oft-of-bar.oculta { transform: translateY(-110%); box-shadow: none; }
          /* Barra compacta en celular: fila 1 = buscar + ordenar (icono); fila 2 = filtros deslizables de lado */
          .oft-of-bar-in { gap: 8px; flex-wrap: wrap; align-items: center; }
          .oft-of-search { order: 1; flex: 1 1 0; min-width: 0; }
          .oft-of-search input { padding: 9px 34px 9px 36px; font-size: 16px; border-width: 1.5px; }
          .oft-of-search .ic { left: 12px; }
          .oft-of-sortw { order: 2; display: flex; position: relative; flex: 0 0 40px; height: 40px; align-items: center; justify-content: center; border: 1.5px solid ${GRAY2}; border-radius: 50%; color: ${GRAY3}; background: #fff; }
          .oft-of-sortw.act { border-color: var(--oa); color: var(--oa); }
          .oft-of-sorticon { display: block; pointer-events: none; }
          .oft-of-sortw .oft-of-sel { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; border: 0; font-size: 16px; cursor: pointer; }
          .oft-of-chips { order: 3; flex: 0 0 calc(100% + 24px); display: flex; gap: 6px; margin: 0 -12px; padding: 0 12px; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
          .oft-of-chips::-webkit-scrollbar { display: none; }
          .oft-of-chips .oft-of-chip { flex: 0 0 auto; padding: 5px 12px; font-size: 12.5px; border-width: 1.5px; transform: none !important; }
        }
        @media (max-width: 520px) {
          .oft-dx { padding: 28px 14px 36px; }
          .oft-dx-body { padding: 22px 18px 20px; }
          .oft-dx-in { min-height: 380px; }
          .oft-dx-cd div { min-width: 50px; } .oft-dx-cd b { font-size: 20px; }
          .oft-dx-go { width: 100%; justify-content: center; }
          .oft-of-camphead { padding: 14px 16px; } .oft-of-camphead h2 { font-size: 22px; }
          .oft-of-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .oft-of-count b { font-size: 22px; } .oft-of-count div { min-width: 54px; }
          .oft-of-body { padding: 10px; }
          .oft-of-title { font-size: 14px; }
          .oft-of-new { font-size: 22px; } .oft-of-old { font-size: 13px; }
          .oft-of-pct { font-size: 13px; padding: 5px 8px; top: 6px; right: 6px; }
          .oft-of-actions { flex-direction: column; }
          .oft-of-stepper { justify-content: space-between; } .oft-of-stepper button { flex: 0 0 44px; }
          .oft-of-wrap { padding: 26px 16px 100px; }
          .oft-of-sec-head h2 { font-size: 21px; } .oft-of-sec-head > span { height: 36px !important; }
        }
        @media (prefers-reduced-motion: reduce) { .oft-of-page * { animation: none !important; transition: none !important; } .oft-dx-card { transform: none !important; } }
      `}</style>

      {dual ? (
        <div className="oft-dx" style={{ "--g1": (datos[0].c.color_principal || RED) + "55", "--g2": (datos[1].c.color_principal || RED) + "55" }}>
          <div className="oft-dx-head">
            <span className="oft-dx-live"><i /> {datos.length} campañas activas ahora</span>
            <span className="oft-dx-hint">{elegida ? "Toca la otra campaña para cambiar" : "Toca una campaña para ver sus ofertas"}</span>
          </div>
          <div className="oft-dx-grid">
            {datos.map(d => <PortadaCampana key={d.c.id} d={d} onVer={() => verCampana(d.c.id)} elegida={!!elegida && elegida.c.id === d.c.id} atenuada={!!elegida && elegida.c.id !== d.c.id} />)}
          </div>
        </div>
      ) : (
        <div className={"oft-of-hero" + (c.imagen_portada_url ? " conportada" : "")} style={{ background: `linear-gradient(135deg, ${B} 0%, ${B} 55%, ${A}55 100%)` }}>
          {c.imagen_portada_url && <>
            <img className="oft-of-cover" src={c.imagen_portada_url} alt="" loading="eager" />
            <div className="oft-of-coverfade" style={{ background: `linear-gradient(to top, ${B}F0 0%, ${B}AA 55%, ${B}66 100%)` }} />
          </>}
          <div className="blob" style={{ width: 220, height: 220, background: A, top: -60, left: -50 }} />
          <div className="blob" style={{ width: 150, height: 150, background: A, bottom: -40, right: "8%", animationDelay: "1.5s" }} />
          <div className="blob" style={{ width: 90, height: 90, background: "#fff", top: 30, right: "22%", animationDelay: "3s" }} />
          <div className="oft-of-pre">{c.prefijo}</div>
          <h1 className="oft-of-name" style={{ backgroundImage: `linear-gradient(90deg, #fff, ${A}, #fff, ${A})` }}>{c.nombre}</h1>
          {c.subtitulo && <div className="oft-of-sub">{c.subtitulo}</div>}
          {t1.restante && !t1.restante.terminado && (
            <div style={{ display: "block" }}>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 2, marginTop: 20, opacity: 0.8 }}>{t1.enExtension ? "TIEMPO NORMAL" : "TERMINA EN"}</div>
              <div className="oft-of-count" style={{ marginTop: 8 }}>
                {t1.tGrande.d > 0 && <div><b>{pad(t1.tGrande.d)}</b><small>días</small></div>}
                <div><b>{pad(t1.tGrande.h)}</b><small>horas</small></div>
                <div><b>{pad(t1.tGrande.m)}</b><small>min</small></div>
                <div className="s"><b key={t1.tGrande.s}>{pad(t1.tGrande.s)}</b><small>seg</small></div>
              </div>
              {t1.enExtension && (
                <div className="oft-of-ext">
                  <span className="lbl"><i />Oferta extendida</span>
                  <span className="mini"><small>Quedan</small>{t1.restante.d > 0 ? `${t1.restante.d}d ` : ""}{pad(t1.restante.h)}:{pad(t1.restante.m)}:{pad(t1.restante.s)}</span>
                </div>
              )}
            </div>
          )}
          {maxPct > 0 && <div><span className="oft-of-maxpct" style={{ background: A }}>Hasta {maxPct}% de descuento</span></div>}
        </div>
      )}

      {soloPortadas ? (
        <div style={{ textAlign: "center", fontSize: 12, color: GRAY3, padding: "22px 16px 70px" }}>Los precios de oferta no se combinan con códigos de descuento. Hasta agotar existencias.</div>
      ) : (<>
      <div id="oft-barra-ofertas" className={"oft-of-bar" + (barOculta ? " oculta" : "")}>
        <div className="oft-of-bar-in">
          <div className="oft-of-search">
            <Search size={18} className="ic" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ofertas…" aria-label="Buscar ofertas" />
            {q && <button className="x" onClick={() => setQ("")} aria-label="Borrar búsqueda"><X size={14} /></button>}
          </div>
          <div className="oft-of-chips">
          {dual && (
            <>
              <button className="oft-of-chip" onClick={volverAPortadas} title="Volver a las dos campañas">← Las dos campañas</button>
              {datos.map(d => (
                <button key={d.c.id} className="oft-of-chip" onClick={() => { setCampSel(d.c.id); setSeccion("todas"); }}
                  style={elegida && elegida.c.id === d.c.id ? { background: d.c.color_principal || RED, borderColor: d.c.color_principal || RED, color: "#fff", transform: "scale(1.04)" } : undefined}>
                  <span className="dot" style={{ background: elegida && elegida.c.id === d.c.id ? "#fff" : (d.c.color_principal || RED) }} />{d.c.nombre}
                </button>
              ))}
            </>
          )}
          <button className={"oft-of-chip" + (seccion === "todas" ? " on" : "")} onClick={() => setSeccion("todas")}>Todas ({baseChips.length})</button>
          {cntDetal > 0 && <button className={"oft-of-chip" + (seccion === "detal" ? " on" : "")} onClick={() => setSeccion("detal")}>Al detal ({cntDetal})</button>}
          {cntMayor > 0 && <button className={"oft-of-chip" + (seccion === "mayor" ? " on" : "")} onClick={() => setSeccion("mayor")}>Al mayor ({cntMayor})</button>}
          <button className={"oft-of-chip" + (tipo === "combo" ? " on" : "")} onClick={() => setTipo(tipo === "combo" ? "todo" : "combo")}>Solo combos</button>
          </div>
          <div className={"oft-of-sortw" + (orden !== "destacado" ? " act" : "")}>
            <ArrowUpDown size={17} className="oft-of-sorticon" />
            <select className="oft-of-sel" value={orden} onChange={e => setOrden(e.target.value)} aria-label="Ordenar">
              <option value="destacado">Ordenar: destacados</option>
              <option value="descuento">Mayor descuento</option>
              <option value="menor">Menor precio</option>
              <option value="mayor">Mayor precio</option>
            </select>
          </div>
        </div>
      </div>

      <div className="oft-of-wrap">
        {todasLasOfertas.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: GRAY3 }}>Estamos cargando las ofertas de la campaña…</div>
        ) : sinResultados ? (
          <div style={{ textAlign: "center", padding: "60px 16px" }}>
            <Search size={48} color={GRAY3} strokeWidth={1.3} style={{ margin: "0 auto 12px" }} />
            <div style={{ fontWeight: 900, fontSize: 20, marginBottom: 6 }}>No encontramos ofertas{nq ? ` para "${q}"` : ""}</div>
            <p style={{ color: GRAY3, marginBottom: 18 }}>Prueba con otra palabra o quita los filtros.</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="oft-btn-press" style={{ ...S.btnRed, padding: "11px 22px", background: A }} onClick={() => { setQ(""); setSeccion("todas"); setTipo("todo"); }}>Ver todas las ofertas</button>
              <button className="oft-btn-press" style={{ ...S.btnOutline, padding: "9px 20px" }} onClick={() => { setCatalogCat(0); setView("catalogo"); }}>Buscar en el catálogo</button>
            </div>
          </div>
        ) : (
          bloques.map(b => {
            const mostrarDetal = hayDetal(b), mostrarMayor = hayMayor(b);
            if (!mostrarDetal && !mostrarMayor) return null;
            const t = b.t;
            return (
              <section key={b.c.id} id={"oft-camp-" + b.c.id} className="oft-of-camp" style={varsDe(b.c)}>
                {dual && (
                  <div className="oft-of-camphead">
                    <h2><small>{b.c.prefijo}</small>{b.c.nombre}</h2>
                    <span className="cnt"><b>{b.todas.length}</b> {b.todas.length === 1 ? "oferta" : "ofertas"}{t.restante && !t.restante.terminado ? <> · termina en <b>{t.tGrande.d > 0 ? `${t.tGrande.d}d ` : ""}{pad(t.tGrande.h)}:{pad(t.tGrande.m)}:{pad(t.tGrande.s)}</b></> : null}</span>
                  </div>
                )}
                {mostrarDetal && seccionHtml("Ofertas al detal", "Para llevar pocas piezas a precio especial", b.detal, "detal-" + b.c.id, b.c, b.t.vigente)}
                {mostrarMayor && seccionHtml("Ofertas al mayor", "Docenas, medias docenas y combos de volumen", b.mayor, "mayor-" + b.c.id, b.c, b.t.vigente)}
              </section>
            );
          })
        )}
        <div style={{ textAlign: "center", fontSize: 12, color: GRAY3, marginTop: 10 }}>Los precios de oferta no se combinan con códigos de descuento. Hasta agotar existencias.</div>
      </div>
      </>)}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  CART MODAL
// ═══════════════════════════════════════════════════════════════
function CartModal() {
  const { cart, setCart, setShowCart, user, setShowLogin, setView, setPendingCheckout } = useApp();
  const total = cart.reduce((s, i) => s + cartItemTotal(i), 0);
  // Líneas sin precio válido: se muestran como "No disponible" y bloquean el pedido hasta quitarlas.
  const hayInvalidas = cart.some(cartItemInvalido);

  return (
    <div className="oft-overlay" style={S.overlay} onClick={() => setShowCart(false)}>
      <div className="oft-modal-sheet" style={{ ...S.modal, maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 20, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}><ShoppingCart size={20} /> Tu Pedido</div>
          <button onClick={() => setShowCart(false)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button>
        </div>
        {cart.length === 0
          ? <div style={{ textAlign: "center", padding: "40px 0", color: GRAY3 }}><ShoppingCart size={48} strokeWidth={1.3} style={{ margin: "0 auto 12px" }} /><p>Tu pedido está vacío</p></div>
          : <>
            {cart.map((item, idx) => (
              item.esOferta ? (
                <div key={idx} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderBottom: `1px solid ${GRAY2}` }}>
                  {item.imagen
                    ? <img src={imagenOptimizada(item.imagen, 100)} alt="" loading="lazy" decoding="async" style={{ width: 36, height: 36, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />
                    : <div style={{ width: 36, height: 36, borderRadius: 6, background: GRAY, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Tag size={18} color={RED} /></div>}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{item.tipo === "combo" ? "Combo" : "Oferta"} · {item.titulo}</div>
                    {item.tipo === "combo" && (
                      <div style={{ fontSize: 11.5, color: GRAY3, lineHeight: 1.5 }}>
                        {item.lineas.map((l, i) => <span key={i}>{l.piezas * item.unidades}× {l.nombre}{i < item.lineas.length - 1 ? ", " : ""}</span>)}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: GRAY3, marginTop: 2 }}>{cartItemLabel(item)} · <b style={{ color: BLACK }}>${cartItemTotal(item).toFixed(2)}</b> <span style={{ textDecoration: "line-through" }}>${(item.precioNormalUnidad * item.unidades).toFixed(2)}</span></div>
                  </div>
                  <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} style={{ background: "none", border: "none", color: RED, cursor: "pointer", display: "flex", flexShrink: 0 }}><Trash2 size={18} /></button>
                </div>
              ) : item.esFlexPack ? (
                <div key={idx} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderBottom: `1px solid ${GRAY2}` }}>
                  <div style={{ width: 36, height: 36, borderRadius: 6, background: GRAY, border: `1px solid ${GRAY2}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <img src={FLEXPACK_ICON_URL} style={{ width: 20, height: 20, objectFit: "contain" }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Flex Pack · {item.grupoNombre}</div>
                    <div style={{ fontSize: 11.5, color: GRAY3, lineHeight: 1.5 }}>
                      {item.items.map((it, i) => <span key={i}>{it.cantidad}× {it.nombre}{i < item.items.length - 1 ? ", " : ""}</span>)}
                    </div>
                    <div style={{ fontSize: 12, color: GRAY3, marginTop: 2 }}>{cartItemLabel(item)} · {cartItemInvalido(item) ? <b style={{ color: RED }}>No disponible · quítalo para continuar</b> : `$${cartItemTotal(item).toFixed(2)}`}</div>
                  </div>
                  <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} style={{ background: "none", border: "none", color: RED, cursor: "pointer", display: "flex", flexShrink: 0 }}><Trash2 size={18} /></button>
                </div>
              ) : (
              <div key={idx} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderBottom: `1px solid ${GRAY2}` }}>
                {item.product.imagen_url
                  ? <img src={imagenOptimizada(item.product.imagen_url, 100)} alt="" loading="lazy" decoding="async" style={{ width: 36, height: 36, borderRadius: 6, objectFit: "cover" }} />
                  : <div style={{ width: 36, height: 36, borderRadius: 6, background: GRAY, display: "flex", alignItems: "center", justifyContent: "center" }}><Package size={18} color={GRAY3} /></div>
                }
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{item.product.nombre}</div>
                  <div style={{ fontSize: 12, color: GRAY3 }}>{cartItemLabel(item)} · {cartItemInvalido(item) ? <b style={{ color: RED }}>No disponible · quítalo para continuar</b> : `$${cartItemTotal(item).toFixed(2)}`}</div>
                </div>
                <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} style={{ background: "none", border: "none", color: RED, cursor: "pointer", display: "flex" }}><Trash2 size={18} /></button>
              </div>
              )
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "16px 0", fontWeight: 900, fontSize: 18 }}>
              <span>Total</span><span style={{ color: RED }}>${total.toFixed(2)}</span>
            </div>
            {hayInvalidas && (
              <div style={{ background: "#FFF0EF", border: `1px solid ${RED}`, color: RED, borderRadius: 10, padding: "10px 12px", fontSize: 12.5, fontWeight: 700, marginBottom: 10, lineHeight: 1.4 }}>
                Hay productos sin precio disponible. Quítalos de tu pedido para poder continuar.
              </div>
            )}
            <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: hayInvalidas ? 0.5 : 1, cursor: hayInvalidas ? "not-allowed" : "pointer" }}
              disabled={hayInvalidas}
              onClick={() => { if (hayInvalidas) return; setShowCart(false); setView("checkout"); }}>
              Finalizar Pedido →
            </button>
            {!user && (
              <div style={{ textAlign: "center", fontSize: 12, color: GRAY3, marginTop: 8 }}>
                Compra sin crear cuenta · <span style={{ color: RED, fontWeight: 700, cursor: "pointer" }} onClick={() => { setShowCart(false); setPendingCheckout(true); setShowLogin(true); }}>Ya tengo cuenta</span>
              </div>
            )}
            <button style={{ ...S.btnWA, width: "100%", justifyContent: "center", padding: 12, marginTop: 10, opacity: hayInvalidas ? 0.5 : 1, cursor: hayInvalidas ? "not-allowed" : "pointer" }}
              disabled={hayInvalidas}
              onClick={() => {
                if (hayInvalidas) return;
                registrarEvento("consulta_whatsapp", null, "Pedido desde el carrito");
                const lineas = cart.map((i, idx) => {
                  if (i.esOferta) {
                    const det = i.tipo === "combo" ? "\n" + i.lineas.map(l => `   • ${l.piezas * i.unidades}x ${l.nombre}`).join("\n") : "";
                    return `${idx + 1}. ${i.tipo === "combo" ? "Combo" : "Oferta"}: ${i.titulo} — ${i.unidades} und. por $${cartItemTotal(i).toFixed(2)}${det}`;
                  }
                  if (i.esFlexPack) {
                    const detalle = i.items.map(it => `   • ${it.cantidad}x ${it.nombre}${it.referencia ? ` (Ref: ${it.referencia})` : ""}`).join("\n");
                    return `${idx + 1}. Flex Pack (${i.grupoNombre}) — ${i.totalPiezas} piezas por $${Number(i.precioTotal).toFixed(2)}\n${detalle}`;
                  }
                  let linea = `${idx + 1}. ${i.product.nombre}`;
                  if (i.product.referencia) linea += ` (Ref: ${i.product.referencia})`;
                  const etiquetaPres = i.pres ? `${i.count} ${presLabelPlural(i.pres, i.count, i.product)}` : `x${i.qty}`;
                  return `${linea} — ${etiquetaPres}`;
                });
                const msg = `Hola Ofertodo, quiero pedir:\n\n${lineas.join("\n")}\n\nTotal: $${total.toFixed(2)}`;
                window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
              }}>
              <MessageCircle size={16} /> Pedir por WhatsApp
            </button>
          </>
        }
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  AUTH MODALS
// ═══════════════════════════════════════════════════════════════
function LoginModal() {
  const { setShowLogin, setShowRegister, setUser, showToast } = useApp();
  const [email, setEmail] = useState(""), [pass, setPass] = useState(""), [loading, setLoading] = useState(false), [err, setErr] = useState("");
  // Paso de verificación en dos pasos (solo aparece si la cuenta lo tiene activado)
  const [mfaPaso, setMfaPaso] = useState(null); // null | { factorId, res, users }
  const [mfaCodigo, setMfaCodigo] = useState("");
  // "Olvidé mi contraseña" -- un modo aparte, más simple, solo pide el correo
  const [modoRecuperar, setModoRecuperar] = useState(false);
  const [recuperarEnviado, setRecuperarEnviado] = useState(false);

  const enviarRecuperacion = async () => {
    if (!email.trim()) { setErr("Escribe tu correo primero"); return; }
    setLoading(true); setErr("");
    try { await sb.recoverPassword(email.trim()); setRecuperarEnviado(true); }
    catch(e) { setErr("No se pudo enviar el correo, intenta de nuevo"); }
    setLoading(false);
  };

  const handle = async () => {
    setLoading(true); setErr("");
    // .trim() por si acaso -- al copiar y pegar el correo/contraseña de otro lado
    // (notas, WhatsApp, etc.) es fácil que se cuele un espacio invisible al inicio
    // o al final, y eso hace que no coincida con lo guardado aunque se vea igual.
    const emailLimpio = email.trim(), passLimpio = pass.trim();
    try {
      const res = await sb.signIn(emailLimpio, passLimpio);
      // IMPORTANTE: nos fijamos en si realmente llegó un access_token, no en si "hay un campo error"
      // (Supabase puede devolver el error en formatos distintos según la versión — confiar solo en
      // detectar el error es justo lo que dejaba entrar a cualquiera con credenciales inválidas).
      if (!res.access_token || !res.user) {
        const msg = res.error_description || res.msg || (typeof res.error === "string" ? res.error : res.error?.message) || "Correo o contraseña incorrectos";
        setErr(msg === "invalid_grant" ? "Correo o contraseña incorrectos" : msg);
      } else {
        // Activa la sesión (aunque sea parcial) para poder consultar el perfil y, si aplica, el 2do factor
        sb.setSession(res);
        // La ficha se guarda con el correo en minúsculas (así lo entrega también el inicio de sesión)
        let users = await sb.get("usuarios", `?email=eq.${encodeURIComponent(emailLimpio.toLowerCase())}&limit=1`);
        if (!users || !users[0]) {
          // Cuenta sin ficha de cliente (ej. falló al registrarse): el servidor la crea, o la une a la que ya
          // exista con ese correo, usando el correo de la sesión
          try {
            await fetch(SUPABASE_URL + "/functions/v1/registrar-cliente-web", {
              method: "POST", headers: sb.functionHeaders(),
              body: JSON.stringify({ nombre: res.user?.user_metadata?.nombre || emailLimpio.split("@")[0], email: emailLimpio, telefono: "" }),
            });
            users = await sb.get("usuarios", `?email=eq.${encodeURIComponent(emailLimpio.toLowerCase())}&limit=1`);
          } catch(e) {}
        }
        let factorVerificado = null;
        try {
          const factores = await sb.mfaListFactors();
          factorVerificado = factores.find(f => f.status === "verified") || null;
        } catch(e) {}
        if (factorVerificado) {
          // Esta cuenta tiene 2FA activado: pide el código antes de terminar de entrar
          setMfaPaso({ factorId: factorVerificado.id, res, users });
        } else {
          setUser({ ...res.user, ...(users[0] || {}), token: res.access_token, refresh_token: res.refresh_token, expires_at: sb.session?.expires_at });
          showToast("¡Bienvenido de vuelta!");
          setShowLogin(false);
        }
      }
    } catch(e) { setErr("Error de conexión. Verifica tu configuración de Supabase."); }
    setLoading(false);
  };

  const confirmarMfa = async () => {
    if (mfaCodigo.trim().length < 6) { setErr("Escribe el código de 6 dígitos"); return; }
    setLoading(true); setErr("");
    try {
      const ch = await sb.mfaChallenge(mfaPaso.factorId);
      if (!ch.id) { setErr("No se pudo verificar, intenta de nuevo"); setLoading(false); return; }
      const v = await sb.mfaVerify(mfaPaso.factorId, ch.id, mfaCodigo.trim());
      if (v.error || !v.access_token) {
        setErr("Código incorrecto");
        setLoading(false);
        return;
      }
      sb.setSession(v);
      setUser({ ...mfaPaso.res.user, ...(mfaPaso.users[0] || {}), token: v.access_token, refresh_token: v.refresh_token, expires_at: sb.session?.expires_at });
      showToast("¡Bienvenido de vuelta!");
      setShowLogin(false);
    } catch(e) { setErr("Error de conexión"); }
    setLoading(false);
  };

  if (modoRecuperar) {
    return (
      <div className="oft-overlay" style={S.overlay} onClick={() => setShowLogin(false)}>
        <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><Logo height={28} /><button onClick={() => setShowLogin(false)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button></div>
          {recuperarEnviado ? (
            <>
              <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Revisa tu correo</div>
              <p style={{ fontSize: 13, color: GRAY3, marginBottom: 18 }}>Si <strong>{email}</strong> tiene una cuenta con nosotros, te llegó un link para crear una contraseña nueva. Puede tardar unos minutos, y revisa spam por si acaso.</p>
              <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15 }} onClick={() => { setModoRecuperar(false); setRecuperarEnviado(false); }}>
                Volver a iniciar sesión
              </button>
            </>
          ) : (
            <>
              <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>¿Olvidaste tu contraseña?</div>
              <p style={{ fontSize: 13, color: GRAY3, marginBottom: 18 }}>Escribe tu correo y te mandamos un link para crear una nueva.</p>
              <label style={S.label}>Correo electrónico</label>
              <input style={S.input} type="email" placeholder="tu@email.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && enviarRecuperacion()} autoFocus />
              {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
              <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1 }} onClick={enviarRecuperacion} disabled={loading}>
                {loading ? "Enviando..." : "Enviar link de recuperación"}
              </button>
              <div style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: GRAY3, cursor: "pointer" }} onClick={() => { setModoRecuperar(false); setErr(""); }}>
                ← Volver a iniciar sesión
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (mfaPaso) {
    return (
      <div className="oft-overlay" style={S.overlay} onClick={() => setShowLogin(false)}>
        <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><Logo height={28} /><button onClick={() => setShowLogin(false)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button></div>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}><Lock size={19} color={RED} /> Verificación en dos pasos</div>
          <p style={{ fontSize: 13, color: GRAY3, marginBottom: 18 }}>Abre tu app de autenticación (Google Authenticator, Authy, etc.) y escribe el código de 6 dígitos.</p>
          <input style={{ ...S.input, textAlign: "center", fontSize: 20, letterSpacing: 4, fontWeight: 800 }} maxLength={6} inputMode="numeric" placeholder="000000" value={mfaCodigo} onChange={e => setMfaCodigo(e.target.value.replace(/\D/g, ""))} onKeyDown={e => e.key === "Enter" && confirmarMfa()} autoFocus />
          {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
          <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1, marginTop: 8 }} onClick={confirmarMfa} disabled={loading}>
            {loading ? "Verificando..." : "Confirmar"}
          </button>
          <div style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: GRAY3, cursor: "pointer" }} onClick={() => { setMfaPaso(null); setMfaCodigo(""); setErr(""); }}>
            ← Volver
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="oft-overlay" style={S.overlay} onClick={() => setShowLogin(false)}>
      <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><Logo height={28} /><button onClick={() => setShowLogin(false)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button></div>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 20 }}>Iniciar sesión</div>
        {/* BOTÓN DE GOOGLE */}
        <button onClick={() => sb.signInWithGoogle()} className="oft-btn-press" style={{ width: "100%", justifyContent: "center", padding: 13, fontSize: 15, fontWeight: 700, border: `1.5px solid ${GRAY2}`, borderRadius: 10, background: WHITE, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 01-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 009 18z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 010-3.44V4.95H.96a9 9 0 000 8.1l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 00.96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg>
          Continuar con Google
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: GRAY2 }} /><span style={{ fontSize: 12, color: GRAY3 }}>o con tu correo</span><div style={{ flex: 1, height: 1, background: GRAY2 }} />
        </div>
        <label style={S.label}>Correo electrónico</label>
        <input style={S.input} type="email" placeholder="tu@email.com" value={email} onChange={e => setEmail(e.target.value)} />
        <label style={S.label}>Contraseña</label>
        <input style={S.input} type="password" placeholder="••••••••" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === "Enter" && handle()} />
        <div style={{ textAlign: "right", marginTop: -12, marginBottom: 16 }}>
          <span style={{ fontSize: 12.5, color: GRAY3, cursor: "pointer" }} onClick={() => { setModoRecuperar(true); setErr(""); }}>¿Olvidaste tu contraseña?</span>
        </div>
        {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
        <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1 }} onClick={handle} disabled={loading}>
          {loading ? "Verificando..." : "Iniciar sesión"}
        </button>
        <div style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: GRAY3 }}>
          ¿No tienes cuenta? <span style={{ color: RED, fontWeight: 700, cursor: "pointer" }} onClick={() => { setShowLogin(false); setShowRegister(true); }}>Regístrate</span>
        </div>
      </div>
    </div>
  );
}

function RegisterModal() {
  const { setShowRegister, setShowLogin, setUser, showToast, registerPrefill, setRegisterPrefill } = useApp();
  const [form, setForm] = useState({ nombre: registerPrefill?.nombre || "", telefono: registerPrefill?.telefono || "", email: registerPrefill?.email || "", pass: "", pass2: "" });
  useEffect(() => () => setRegisterPrefill(null), []); // los datos de la compra anterior no se quedan para la próxima vez
  const [loading, setLoading] = useState(false), [err, setErr] = useState("");

  const handle = async () => {
    const nombreLimpio = form.nombre.trim(), emailLimpio = form.email.trim(), passLimpio = form.pass.trim(), pass2Limpio = form.pass2.trim();
    if (!nombreLimpio || !emailLimpio || !passLimpio) { setErr("Por favor completa todos los campos."); return; }
    if (passLimpio.length < 6) { setErr("La contraseña debe tener al menos 6 caracteres."); return; }
    if (passLimpio !== pass2Limpio) { setErr("Las contraseñas no coinciden. Verifica que sean iguales."); return; }
    setLoading(true); setErr("");
    try {
      const auth = await sb.signUp(emailLimpio, passLimpio, { nombre: nombreLimpio });
      if (auth.error || auth.error_description || auth.msg) {
        setErr(auth.error?.message || auth.error_description || auth.msg || "No se pudo crear la cuenta.");
      } else {
        // Si esta persona ya compró antes sin cuenta (o el admin la registró), el servidor reutiliza esa MISMA ficha
        // (mismo ID interno y mismos pedidos) en vez de crear una duplicada. Si falla, la cuenta ya existe y la ficha
        // se completa sola la primera vez que inicie sesión.
        try {
          await fetch(SUPABASE_URL + "/functions/v1/registrar-cliente-web", {
            method: "POST", headers: sb.authHeaders(),
            body: JSON.stringify({ nombre: nombreLimpio, email: emailLimpio, telefono: form.telefono.trim() }),
          });
        } catch(e) {}
        // Enviar email de bienvenida (sin bloquear el flujo si falla)
        try {
          fetch(SUPABASE_URL + "/functions/v1/bienvenida-cliente", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + SUPABASE_KEY },
            body: JSON.stringify({ nombre: nombreLimpio, email: emailLimpio }),
          });
        } catch(e) {}
        showToast("¡Cuenta creada! Revisa tu correo para confirmar y luego inicia sesión.");
        setShowRegister(false);
      }
    } catch(e) { setErr("Error de conexión."); }
    setLoading(false);
  };

  return (
    <div className="oft-overlay" style={S.overlay} onClick={() => setShowRegister(false)}>
      <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><Logo height={28} /><button onClick={() => setShowRegister(false)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button></div>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 20 }}>Crear cuenta</div>

        {/* BOTÓN DE GOOGLE */}
        <button onClick={() => sb.signInWithGoogle()} className="oft-btn-press" style={{ width: "100%", justifyContent: "center", padding: 13, fontSize: 15, fontWeight: 700, border: `1.5px solid ${GRAY2}`, borderRadius: 10, background: WHITE, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 01-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 009 18z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 010-3.44V4.95H.96a9 9 0 000 8.1l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 00.96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg>
          Continuar con Google
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: GRAY2 }} /><span style={{ fontSize: 12, color: GRAY3 }}>o con tu correo</span><div style={{ flex: 1, height: 1, background: GRAY2 }} />
        </div>

        {[["nombre","Nombre completo","Tu nombre completo","text"],["telefono","WhatsApp / Celular","+507 0000-0000","text"],["email","Correo electrónico","tu@email.com","email"],["pass","Contraseña","Mínimo 6 caracteres","password"],["pass2","Repite la contraseña","Escríbela de nuevo","password"]].map(([k,l,ph,tp]) => (
          <div key={k}><label style={S.label}>{l}</label><input style={S.input} type={tp} placeholder={ph} value={form[k]} onChange={e => setForm({...form,[k]:e.target.value})} /></div>
        ))}
        {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
        <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1 }} onClick={handle} disabled={loading}>
          {loading ? "Creando cuenta..." : "Crear cuenta"}
        </button>
        <div style={{ textAlign: "center", marginTop: 16, fontSize: 14, color: GRAY3 }}>
          ¿Ya tienes cuenta? <span style={{ color: RED, fontWeight: 700, cursor: "pointer" }} onClick={() => { setShowRegister(false); setShowLogin(true); }}>Inicia sesión</span>
        </div>
      </div>
    </div>
  );
}



// Pantalla para poner una contraseña nueva, después de darle clic al link que
// llega por correo al pedir "olvidé mi contraseña"
function ResetPasswordModal() {
  const { recuperacionToken, setRecuperacionToken, showToast } = useApp();
  const [pass, setPass] = useState(""), [pass2, setPass2] = useState("");
  const [loading, setLoading] = useState(false), [err, setErr] = useState("");
  const [listo, setListo] = useState(false);

  const confirmar = async () => {
    const passLimpio = pass.trim(), pass2Limpio = pass2.trim();
    if (passLimpio.length < 6) { setErr("La contraseña debe tener al menos 6 caracteres."); return; }
    if (passLimpio !== pass2Limpio) { setErr("Las contraseñas no coinciden."); return; }
    setLoading(true); setErr("");
    try {
      const r = await sb.updatePassword(passLimpio, recuperacionToken);
      if (!r.ok) { setErr(r.data?.msg || r.data?.error_description || "No se pudo cambiar la contraseña. El link puede haber vencido -- pide uno nuevo."); setLoading(false); return; }
      setListo(true);
    } catch(e) { setErr("Error de conexión, intenta de nuevo."); }
    setLoading(false);
  };

  return (
    <div className="oft-overlay" style={S.overlay}>
      <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}><Logo height={28} /></div>
        {listo ? (
          <>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, textAlign: "center" }}>¡Contraseña actualizada!</div>
            <p style={{ fontSize: 13, color: GRAY3, marginBottom: 18, textAlign: "center" }}>Ya puedes iniciar sesión con tu nueva contraseña.</p>
            <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15 }} onClick={() => setRecuperacionToken(null)}>
              Entendido
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Crea tu nueva contraseña</div>
            <label style={S.label}>Nueva contraseña</label>
            <input style={S.input} type="password" placeholder="••••••••" value={pass} onChange={e => setPass(e.target.value)} />
            <label style={S.label}>Confirma la contraseña</label>
            <input style={S.input} type="password" placeholder="••••••••" value={pass2} onChange={e => setPass2(e.target.value)} onKeyDown={e => e.key === "Enter" && confirmar()} />
            {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
            <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1 }} onClick={confirmar} disabled={loading}>
              {loading ? "Guardando..." : "Guardar contraseña"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function GoogleMfaModal() {
  const { googleMfaPaso, setGoogleMfaPaso, setUser, showToast } = useApp();
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const confirmar = async () => {
    if (codigo.trim().length < 6) { setErr("Escribe el código de 6 dígitos"); return; }
    setLoading(true); setErr("");
    try {
      const ch = await sb.mfaChallenge(googleMfaPaso.factorId);
      if (!ch.id) { setErr("No se pudo verificar, intenta de nuevo"); setLoading(false); return; }
      const v = await sb.mfaVerify(googleMfaPaso.factorId, ch.id, codigo.trim());
      if (v.error || !v.access_token) { setErr("Código incorrecto"); setLoading(false); return; }
      sb.setSession(v);
      const { gUser, perfil } = googleMfaPaso;
      setUser({ ...gUser, ...(perfil[0] || {}), token: v.access_token, refresh_token: v.refresh_token, expires_at: sb.session?.expires_at });
      showToast(`¡Bienvenido de vuelta, ${perfil[0]?.nombre?.split(" ")[0] || ""}!`);
      setGoogleMfaPaso(null);
    } catch(e) { setErr("Error de conexión"); }
    setLoading(false);
  };

  return (
    <div className="oft-overlay" style={S.overlay} onClick={() => setGoogleMfaPaso(null)}>
      <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}><Logo height={28} /><button onClick={() => setGoogleMfaPaso(null)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex" }}><X size={22} /></button></div>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}><Lock size={19} color={RED} /> Verificación en dos pasos</div>
        <p style={{ fontSize: 13, color: GRAY3, marginBottom: 18 }}>Esta cuenta tiene 2FA activado. Abre tu app de autenticación y escribe el código de 6 dígitos.</p>
        <input style={{ ...S.input, textAlign: "center", fontSize: 20, letterSpacing: 4, fontWeight: 800 }} maxLength={6} inputMode="numeric" placeholder="000000" value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ""))} onKeyDown={e => e.key === "Enter" && confirmar()} autoFocus />
        {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
        <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1, marginTop: 8 }} onClick={confirmar} disabled={loading}>
          {loading ? "Verificando..." : "Confirmar"}
        </button>
      </div>
    </div>
  );
}

function CompleteProfileModal() {
  const { completeProfile, setCompleteProfile, setUser, showToast } = useApp();
  const [nombre, setNombre] = useState(completeProfile?.nombre || "");
  const [telefono, setTelefono] = useState("");
  const [loading, setLoading] = useState(false), [err, setErr] = useState("");

  const handle = async () => {
    if (!nombre.trim()) { setErr("Escribe tu nombre."); return; }
    if (!telefono.trim()) { setErr("Escribe tu WhatsApp / celular."); return; }
    setLoading(true); setErr("");
    try {
      const regResp = await fetch(SUPABASE_URL + "/functions/v1/registrar-cliente-web", {
        method: "POST", headers: sb.authHeaders(),
        body: JSON.stringify({ nombre: nombre.trim(), email: completeProfile.email, telefono: telefono.trim() }),
      });
      if (!regResp.ok) throw new Error("registro");
      const perfil = await sb.get("usuarios", `?email=eq.${encodeURIComponent(completeProfile.email)}&limit=1`);
      setUser({ ...completeProfile.gUser, ...(perfil[0] || {}), token: completeProfile.token, refresh_token: completeProfile.refresh_token, expires_at: completeProfile.expires_at });
      // Enviar email de bienvenida (sin bloquear si falla)
      try {
        fetch(SUPABASE_URL + "/functions/v1/bienvenida-cliente", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + SUPABASE_KEY },
          body: JSON.stringify({ nombre: nombre.trim(), email: completeProfile.email }),
        });
      } catch(e) {}
      showToast(`¡Cuenta creada! Bienvenido, ${nombre.split(" ")[0]}`);
      setCompleteProfile(null);
    } catch(e) { setErr("Error al guardar. Intenta de nuevo."); }
    setLoading(false);
  };

  return (
    <div className="oft-overlay" style={S.overlay}>
      <div className="oft-modal-sheet oft-modal oft-auth-pop" style={S.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}><Logo height={28} /></div>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 6, textAlign: "center" }}>¡Casi listo! 🎉</div>
        <p style={{ fontSize: 14, color: GRAY3, textAlign: "center", marginBottom: 22 }}>
          Entraste con Google como <strong>{completeProfile.email}</strong>. Completa estos datos para terminar tu registro.
        </p>
        <label style={S.label}>Nombre completo</label>
        <input style={S.input} placeholder="Tu nombre completo" value={nombre} onChange={e => setNombre(e.target.value)} />
        <label style={S.label}>WhatsApp / Celular</label>
        <input style={S.input} placeholder="+507 0000-0000" value={telefono} onChange={e => setTelefono(e.target.value)} />
        {err && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{err}</div>}
        <button style={{ ...S.btnRed, width: "100%", justifyContent: "center", padding: 14, fontSize: 15, opacity: loading ? 0.7 : 1 }} onClick={handle} disabled={loading}>
          {loading ? "Guardando..." : "Completar registro"}
        </button>
      </div>
    </div>
  );
}











// ═══════════════════════════════════════════════════════════════
//  CREAR PEDIDO MANUAL (ADMIN)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  FACTURA (genera PDF + PNG)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  GUÍA DE ENVÍO INTERNA (para empaque y despacho — NO para el cliente)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  AGREGAR CHIPS UNO POR UNO (tallas / colores)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  EDITOR DE DISTRIBUCIÓN POR DOCENA (admin — talla o color)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  CREAR / EDITAR CLIENTE (reutilizable — desde la sección Clientes
//  o directo desde el formulario de Nuevo Pedido/Cotización)
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
//  APP ROOT — Estado global + carga de datos
// ═══════════════════════════════════════════════════════════════
export default function App() {
  // Vista persiste en localStorage para que el refresh no regrese al inicio
  const [view, setViewRaw] = useState(() => {
    try {
      const v = localStorage.getItem("oft_view");
      // Solo las vistas "seguras" para persistir (no modales intermedios)
      if (window.location.pathname.replace(/\/+$/, "") === "/ofertas") return "ofertas";
      const permitidas = ["home", "catalog", "dashboard", "admin", "checkout"];
      return (v && permitidas.includes(v)) ? v : "home";
    } catch(e) { return "home"; }
  });
  const setView = (v) => {
    setViewRaw(v);
    try { localStorage.setItem("oft_view", v); } catch(e) {}
    // Siempre empieza arriba de la página nueva, sin importar qué tan abajo
    // estaba desplazado en la página anterior (ej. al elegir una categoría desde el inicio)
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  // La página de ofertas tiene su propio link (/ofertas) para compartirlo por WhatsApp, redes, etc.
  useEffect(() => {
    try {
      const enOfertas = window.location.pathname.replace(/\/+$/, "") === "/ofertas";
      if (view === "ofertas" && !enOfertas) window.history.replaceState(null, "", "/ofertas");
      else if (view !== "ofertas" && enOfertas) window.history.replaceState(null, "", "/");
    } catch (e) {}
  }, [view]);

  // El carrito se guarda en el navegador para que NO se pierda al iniciar sesión o recargar
  const [cart, setCart] = useState(() => {
    try {
      const g = localStorage.getItem("oft_cart");
      const guardado = g ? JSON.parse(g) : [];
      // Saneo: si un pedido guardado en el navegador trae una línea sin precio válido ($0), se descarta.
      return Array.isArray(guardado) ? guardado.filter(i => !cartItemInvalido(i)) : [];
    } catch(e) { return []; }
  });

  // Usuario persiste en localStorage para no perder la sesión al hacer refresh
  const [user, setUserRaw] = useState(() => {
    try {
      const u = localStorage.getItem("oft_user");
      if (!u) return null;
      const parsed = JSON.parse(u);
      // Si el token venció Y no hay refresh_token para renovarlo solo, se cierra la sesión.
      // Si sí hay refresh_token, se deja pasar: sb lo va a renovar solo en la próxima petición.
      if (parsed?.expires_at && Date.now() / 1000 > parsed.expires_at && !parsed?.refresh_token) {
        localStorage.removeItem("oft_user");
        localStorage.removeItem("oft_view");
        return null;
      }
      // Activa la sesión en el cliente sb para que las peticiones salgan autenticadas desde ya
      sb.setSession({ access_token: parsed?.token, refresh_token: parsed?.refresh_token, expires_at: parsed?.expires_at });
      return parsed;
    } catch(e) { return null; }
  });
  const setUser = (u) => {
    setUserRaw(u);
    if (u) sb.setSession({ access_token: u.token, refresh_token: u.refresh_token, expires_at: u.expires_at });
    else sb.clearSession();
    try {
      if (u) localStorage.setItem("oft_user", JSON.stringify(u));
      else { localStorage.removeItem("oft_user"); localStorage.removeItem("oft_view"); }
    } catch(e) {}
  };

  // AUTO SIGN OUT por inactividad (30 minutos sin tocar nada)
  const INACTIVIDAD_MS = 30 * 60 * 1000; // 30 minutos
  const ultimaActividad = useRef(Date.now());
  const [toastMsg, setToastMsg] = useState("");
  const showToast = (msg) => { setToastMsg(msg); setTimeout(() => setToastMsg(""), 3000); };

  useEffect(() => {
    if (!user) return; // Solo aplica si hay sesión
    const actualizar = () => { ultimaActividad.current = Date.now(); };
    const eventos = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    eventos.forEach(e => window.addEventListener(e, actualizar, { passive: true }));
    const intervalo = setInterval(() => {
      if (Date.now() - ultimaActividad.current > INACTIVIDAD_MS) {
        setUser(null);
        setView("home");
        showToast("Sesión cerrada por inactividad");
      }
    }, 60 * 1000); // revisa cada minuto
    return () => {
      eventos.forEach(e => window.removeEventListener(e, actualizar));
      clearInterval(intervalo);
    };
  }, [user]);
  // El empacador entra directo a su módulo (pedidos por empacar y despacho) al iniciar sesión
  useEffect(() => { if (user?.rol === "empacador") setView("admin"); /* eslint-disable-next-line */ }, [user?.email, user?.rol]);
  // El mensajero (delivery) entra directo a su pantalla de fotos de guías
  useEffect(() => { if (user?.es_mensajero && !user?.es_admin) setView("mensajero"); /* eslint-disable-next-line */ }, [user?.email, user?.es_mensajero]);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [registerPrefill, setRegisterPrefill] = useState(null); // datos para rellenar el registro (ej. al terminar una compra de invitado)
  const [showCart, setShowCart] = useState(false);
  const [quickView, setQuickView] = useState(null); // producto a mostrar en detalle
  const [pagoResultado, setPagoResultado] = useState(null); // resultado de un pago con tarjeta al volver de Powertranz
  const [catalogCat, setCatalogCat] = useState(0); // categoría a abrir en el catálogo (0 = todas)
  const [completeProfile, setCompleteProfile] = useState(null); // usuario de Google que debe completar sus datos
  const [googleMfaPaso, setGoogleMfaPaso] = useState(null); // pide el código 2FA cuando el login fue con Google
  const [recuperacionToken, setRecuperacionToken] = useState(null); // token del link de "olvidé mi contraseña", mientras el cliente escribe la nueva
  const [pendingCheckout, setPendingCheckout] = useState(false); // el cliente quería pagar y tuvo que loguearse
  const [products, setProducts] = useState([]);

  // En vivo: cuando el stock de un producto cambia (la sincronización con Odoo
  // corre cada 15 segundos), se actualiza solo en la pantalla de cualquier
  // cliente que ya tenga la página abierta -- sin que tenga que refrescar para
  // ver la disponibilidad real. "productos" es de lectura pública, así que esto
  // funciona para cualquier visitante, esté o no logueado.
  useEffect(() => {
    let cancelado = false;
    let limpiar = () => {};
    // La libreria "en vivo" es pesada: se descarga en segundo plano, ya mostrada la pagina.
    const t = setTimeout(async () => {
      try {
        const { supabaseRealtime } = await import("./clienteEnVivo.jsx");
        if (cancelado) return;
        const canal = supabaseRealtime
          .channel("productos_stock_en_vivo")
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "productos" }, (payload) => {
            setProducts(prev => prev.map(p => p.id === payload.new.id ? { ...p, ...payload.new } : p));
          })
          .subscribe();
        limpiar = () => supabaseRealtime.removeChannel(canal);
      } catch (e) { /* si no carga, el stock se actualiza igual al recargar */ }
    }, 1500);
    return () => { cancelado = true; clearTimeout(t); limpiar(); };
  }, []);

  const [categories, setCategories] = useState([]);
  const [flexpackGrupos, setFlexpackGrupos] = useState([]);
  const [gruposCategorias, setGruposCategorias] = useState([]); // grupos generales (ej. "Ropa de Dama"), cada uno con su propio ícono
  const [banners, setBanners] = useState([]); // banners promocionales del carrusel del inicio
  const [popups, setPopups] = useState([]); // pop-ups promocionales (descuentos, eventos, anuncios)
  const [empresas, setEmpresas] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [localesRetiro, setLocalesRetiro] = useState([]); // locales propios donde se puede retirar
  const [retiroLocalHabilitado, setRetiroLocalHabilitado] = useState(true); // si el cliente ve la opción en el checkout
  const [loading, setLoading] = useState(true);

  // Guarda el carrito en el navegador cada vez que cambia
  useEffect(() => {
    try { localStorage.setItem("oft_cart", JSON.stringify(cart)); } catch(e) {}
  }, [cart]);

  // Cuando el cliente inicia sesión teniendo un checkout pendiente, lo lleva directo a finalizar
  useEffect(() => {
    if (user && pendingCheckout) {
      setPendingCheckout(false);
      setShowLogin(false);
      setShowRegister(false);
      if (cart.length > 0) { setView("checkout"); showToast("¡Sesión iniciada! Continúa tu pedido"); }
    }
  }, [user, pendingCheckout]);

  const [cartPulse, setCartPulse] = useState(0);
  const [agregadoPanel, setAgregadoPanel] = useState(null); // último producto agregado desde el catálogo/ventana + sus sugerencias

  // ── OFERTAS: campaña activa + sus ofertas y combos ──
  const [campanaActiva, setCampanaActiva] = useState(null); // { campana, items, combos } | null
  const cargarOfertas = async () => {
    try {
      ultimaCargaOfertas = Date.now();
      // Pueden estar activas hasta 2 campañas a la vez (ej. Black Month + Día de la Madre).
      // `campana` = la principal (la que termina primero), `campanas` = todas las vigentes, `items` = ofertas de todas.
      const cs = (await sb.get("campanas_ofertas", "?activa=eq.true&limit=4")) || [];
      const ahora = Date.now();
      const vigentes = cs
        .filter(x => !(x.fecha_fin && new Date(x.fecha_fin).getTime() <= ahora) && !(x.fecha_inicio && new Date(x.fecha_inicio).getTime() > ahora))
        .sort((a, b) => {
          const fa = a.fecha_fin ? new Date(a.fecha_fin).getTime() : Infinity, fb = b.fecha_fin ? new Date(b.fecha_fin).getTime() : Infinity;
          return fa !== fb ? fa - fb : a.id - b.id;
        })
        .slice(0, 2);
      const c = vigentes[0];
      if (!c) { setCampanaActiva(null); return null; }
      const its = (await sb.get("ofertas_items", `?campana_id=in.(${vigentes.map(x => x.id).join(",")})&activo=eq.true&order=orden.asc,id.asc`)) || [];
      const ids = its.map(i => i.id);
      const cb = ids.length ? ((await sb.get("ofertas_combo_productos", `?oferta_id=in.(${ids.join(",")})`)) || []) : [];
      const data = { campana: c, campanas: vigentes, items: its, combos: cb };
      setCampanaActiva(data);
      return data;
    } catch (e) { console.warn("Ofertas no cargadas:", e.message); return null; }
  };

  // Piezas de un producto que ya están en el carrito (sueltas, en Flex Pack o dentro de ofertas/combos)
  const piezasEnCarritoDe = (productId, excluirOfertaId = null, incluirFlex = true) => cart.reduce((s, i) => {
    if (i.esOferta) return i.ofertaId === excluirOfertaId ? s : s + i.lineas.filter(l => l.productId === productId).reduce((a, l) => a + l.piezas * i.unidades, 0);
    if (i.esFlexPack) return !incluirFlex ? s : s + i.items.filter(it => it.productId === productId).reduce((a, it) => a + it.cantidad, 0);
    return i.product.id === productId ? s + i.qty : s;
  }, 0);

  // Agrega `unidades` de una oferta/combo. Respeta stock real y el límite por pedido.
  const agregarOfertaAlCarrito = (info, unidades) => {
    const o = info.oferta;
    const yaUni = cart.filter(i => i.esOferta && i.ofertaId === o.id).reduce((s, i) => s + i.unidades, 0);
    let nuevas = unidades;
    if (o.limite_por_pedido && yaUni + nuevas > o.limite_por_pedido) {
      nuevas = o.limite_por_pedido - yaUni;
      if (nuevas <= 0) { showToast(`Esta oferta permite máximo ${o.limite_por_pedido} por pedido`); return false; }
      showToast(`Máximo ${o.limite_por_pedido} por pedido: se ajustó la cantidad`);
    }
    for (const l of info.lineas) {
      const p = l.product;
      if (!((!p.proveedor_id || p.tiene_stock_fisico) && p.stock_actualizado_at)) continue;
      const libre = Math.max(0, stockWeb(p) - piezasEnCarritoDe(p.id, o.id));
      const caben = Math.floor(libre / l.piezas) - yaUni;
      if (caben < nuevas) {
        if (caben <= 0) { showToast(`Ya no queda stock suficiente de "${p.nombre}" para esta oferta`); return false; }
        nuevas = caben; showToast(`Solo hay stock para ${caben} de esta oferta: se ajustó la cantidad`);
      }
    }
    const total = yaUni + nuevas;
    setCart(prev => {
      const sinEsta = prev.filter(i => !(i.esOferta && i.ofertaId === o.id));
      return [...sinEsta, ofertaALineaCarrito(info, total)];
    });
    setCartPulse(p => p + 1);
    registrarEvento("agregar_oferta", o.id, info.titulo, user?.id);
    trackAgregarCarrito({ id: `oferta-${o.id}`, nombre: info.titulo, precio: info.precioOferta, cantidad: nuevas });
    showToast(`${o.tipo === "combo" ? "Combo agregado" : "Oferta agregada"} a tu pedido`);
    return true;
  };

  // Vuelve a leer la campaña y deja el carrito con los precios/ofertas vigentes de verdad.
  const sincronizarOfertasCarrito = async () => {
    const data = await cargarOfertas();
    const porId = {}; products.forEach(p => { porId[p.id] = p; });
    setCart(prev => prev.flatMap(i => {
      if (!i.esOferta) return [i];
      const of = data?.items.find(x => x.id === i.ofertaId);
      const info = of ? ofertaInfo(of, porId, data.combos) : null;
      if (!info) return []; // la oferta ya no existe o terminó
      let uni = i.unidades;
      if (of.limite_por_pedido) uni = Math.min(uni, of.limite_por_pedido);
      if (Number.isFinite(info.stockMax)) uni = Math.min(uni, info.stockMax);
      return uni > 0 ? [ofertaALineaCarrito(info, uni)] : [];
    }));
  };

  // "origen" dice desde dónde se agregó (tarjeta del catálogo o ventana del producto): solo sirve para medir, no cambia nada del carrito
  const addToCart = (product, qty, pres = "pieza", count = qty, origen = null) => {
    // Sin precio en esa presentación = NO disponible: no entra al carrito (evita pedidos a $0).
    if (!presVendible(product, pres)) { showToast("Este producto no está disponible en esa presentación"); return; }
    let qtyFinal = qty, countFinal = count;
    // No dejar agregar más de lo que hay en stock real (cuando el stock está
    // sincronizado con Odoo) -- se suma lo que ya tiene el carrito de este
    // MISMO producto, sin importar en qué presentación, ya que el stock se
    // comparte entre pieza/media/docena de la misma referencia. Se ajusta
    // siempre a un número completo de la unidad elegida (no medias docenas
    // sueltas por quedar cortos de stock).
    if (product.stock_actualizado_at) {
      const stockDisponible = stockWeb(product);
      const yaEnCarrito = piezasEnCarritoDe(product.id, null, false);
      const disponibleParaAgregar = Math.max(0, stockDisponible - yaEnCarrito);
      const esPerfumeria = product.modalidad_presentacion === "perfumeria";
      const piezasPorUnidad = pres === "docena" ? (esPerfumeria ? 6 : 12) : pres === "media" ? (esPerfumeria ? 3 : 6) : 1;
      const unidadesQueCaben = Math.floor(disponibleParaAgregar / piezasPorUnidad);
      if (unidadesQueCaben <= 0) {
        showToast(`Ya no queda stock disponible de "${product.nombre}" (${stockDisponible} en total, ya está todo en tu carrito)`);
        return;
      }
      if (count > unidadesQueCaben) {
        countFinal = unidadesQueCaben;
        qtyFinal = unidadesQueCaben * piezasPorUnidad;
        const etiquetaUnidad = pres === "docena" ? (esPerfumeria ? "6 piezas" : `docena${unidadesQueCaben !== 1 ? "s" : ""}`) : pres === "media" ? (esPerfumeria ? "3 piezas" : `media${unidadesQueCaben !== 1 ? "s" : ""} docena`) : `pieza${unidadesQueCaben !== 1 ? "s" : ""}`;
        showToast(`Solo hay stock para ${unidadesQueCaben} ${etiquetaUnidad} de "${product.nombre}" -- se ajustó la cantidad`);
      }
    }
    setCart(prev => {
      // mismo producto Y misma presentación = se suman; si no, entrada nueva
      const existing = prev.find(i => !i.esFlexPack && !i.esOferta && i.product.id === product.id && i.pres === pres);
      if (existing) return prev.map(i => (!i.esFlexPack && !i.esOferta && i.product.id === product.id && i.pres === pres) ? { ...i, qty: i.qty + qtyFinal, count: (i.count || 0) + countFinal } : i);
      return [...prev, { product, qty: qtyFinal, pres, count: countFinal }];
    });
    setCartPulse(p => p + 1); // dispara animación del carrito
    registrarEvento("agregar_carrito", product.id, product.nombre, user?.id);
    if (origen) registrarEvento("agregar_origen", origen, product.nombre, user?.id);
    trackAgregarCarrito({ id: product.id, nombre: product.nombre, precio: product.precio_pieza, cantidad: qtyFinal });
    // Panel "Agregado al pedido + Combínalo con estos": solo cuando se agrega desde la tarjeta o la ventana del producto
    if (origen && descartesPanelAgregado < 2) {
      const sugerencias = sugerenciasPara(product, products, cart);
      if (sugerencias.length > 0) {
        precargarFotos(sugerencias.map(urlFotoSugerencia));
        registrarEvento("sugerencias_vistas", product.id, product.nombre, user?.id);
        setAgregadoPanel({ key: Date.now(), product, piezas: qtyFinal, total: presTotal(product, pres, countFinal), sugerencias });
      }
    }
  };

  // Un Flex Pack es una línea de carrito DISTINTA a un producto normal -- mezcla
  // varios productos del mismo grupo, y el precio se calculó ya (en el panel)
  // sumando lo que corresponde a cada producto según su propio precio de media
  // docena/docena -- no hay un precio fijo de grupo.
  const agregarFlexPackAlCarrito = (grupo, cantidades, productosDelGrupo, precioTotal, totalPiezas) => {
    if (precioTotal == null || !totalPiezas) return;
    if (!Number.isFinite(Number(precioTotal)) || Number(precioTotal) <= 0) { showToast("Este Flex Pack no está disponible por ahora"); return; }
    const items = Object.entries(cantidades)
      .filter(([, cantidad]) => cantidad > 0)
      .map(([productId, cantidad]) => {
        const prod = productosDelGrupo.find(p => p.id === Number(productId));
        return { productId: Number(productId), nombre: prod?.nombre || "Producto", imagen_url: prod?.imagen_url || "", referencia: prod?.referencia || "", cantidad };
      });
    setCart(prev => [...prev, {
      esFlexPack: true,
      flexpackLineId: `fp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      grupoId: grupo.id, grupoNombre: grupo.nombre,
      totalPiezas, precioTotal, items,
      qty: totalPiezas, // para que el contador del carrito (que suma "qty" de cada línea) cuente bien
    }]);
    setCartPulse(p => p + 1);
    registrarEvento("agregar_carrito", null, `Flex Pack ${grupo.nombre}`, user?.id);
    showToast(`Flex Pack de ${grupo.nombre} agregado al pedido`);
  };

  // El producto abierto tiene su propio link (/producto/ID) que se queda en la barra del navegador:
  // así se puede copiar/compartir desde la barra, y el botón "atrás" (o el gesto de volver en el celular)
  // cierra la ventana del producto en vez de sacar al cliente de la tienda.
  // Las ofertas (que tienen su propia ventana) no cambian la dirección.
  const productoAbiertoAntes = useRef(null);
  useEffect(() => {
    const antes = productoAbiertoAntes.current;
    productoAbiertoAntes.current = quickView;
    if (!quickView) sugerenciaAbiertaId = null; // al cerrar la ventana, ya no cuenta como "venido de una sugerencia"
    try {
      const enProducto = /^\/producto\/\d+/.test(window.location.pathname);
      if (quickView && !quickView.__oferta) {
        const destino = `/producto/${quickView.id}`;
        if (window.location.pathname !== destino) {
          if (enProducto) window.history.replaceState(window.history.state, "", destino);
          else window.history.pushState({ oftProd: true }, "", destino);
        }
      } else if (!quickView && antes && !antes.__oferta && enProducto) {
        // (solo cuando acaba de cerrarse un producto: al entrar por un link directo todavía no hay producto abierto y la dirección no se toca)
        // Si el link lo agregamos nosotros al abrir, "cerrar" = volver un paso; si el cliente llegó directo por un link, solo se limpia la dirección
        if (window.history.state && window.history.state.oftProd) window.history.back();
        else window.history.replaceState(null, "", "/");
      }
    } catch (e) {}
  }, [quickView]);

  // Botón "atrás"/"adelante" del navegador: abre o cierra la ventana del producto según la dirección
  useEffect(() => {
    const alNavegar = () => {
      try {
        const m = window.location.pathname.match(/^\/producto\/(\d+)/);
        if (m) {
          const prod = products.find(p => String(p.id) === m[1]);
          if (prod) setQuickView(prod);
        } else {
          setQuickView(q => (q && !q.__oferta ? null : q));
        }
      } catch (e) {}
    };
    window.addEventListener("popstate", alNavegar);
    return () => window.removeEventListener("popstate", alNavegar);
  }, [products]);

  // Asistente virtual (Sofi): al tocar un producto dentro del chat, se lleva al cliente a la categoría de ese producto
  // (por ejemplo, un paraguas lleva a «Paraguas») y se abre la ventana del producto para agregarlo al pedido.
  // Si el producto no se encuentra, no se marca como atendido y el chat abre el enlace normal.
  useEffect(() => {
    const alVerProducto = (e) => {
      const d = e.detail || {};
      const prod = products.find(p => String(p.id) === String(d.id));
      if (!prod) return;
      d.handled = true;
      const cat = categories.find(c => c.id === prod.categoria_id && !c.solo_admin);
      setShowCart(false); setAgregadoPanel(null);
      setCatalogCat(cat ? cat.id : 0);
      setView("catalogo");
      setQuickView(prod);
      if (cat) registrarEvento("click_categoria", cat.id, cat.nombre, user?.id);
      try { window.scrollTo({ top: 0 }); } catch (err) {}
    };
    window.addEventListener("ofertodo:ver-producto", alVerProducto);
    return () => window.removeEventListener("ofertodo:ver-producto", alVerProducto);
  }, [products, categories, user]);

  // Cargar datos de Supabase al iniciar
  useEffect(() => {
    // Si volvemos de iniciar sesión con Google, la URL trae el token
    const procesarRetornoGoogle = async () => {
      const hash = window.location.hash || "";
      const query = window.location.search || "";

      // Link de "olvidé mi contraseña" -- también trae #access_token, pero con
      // type=recovery. Hay que distinguirlo ANTES de que se trate como login de
      // Google, o entraría a la cuenta directo sin dejar poner la contraseña nueva.
      if (hash.includes("type=recovery") && hash.includes("access_token")) {
        const hashParams = new URLSearchParams(hash.substring(1));
        const tokenRecuperacion = hashParams.get("access_token");
        window.history.replaceState(null, "", window.location.origin + window.location.pathname);
        if (tokenRecuperacion) setRecuperacionToken(tokenRecuperacion);
        return;
      }

      let token = null, refreshToken = null, expiresIn = null;

      // ¿Hubo un error devuelto por Google/Supabase?
      if (hash.includes("error") || query.includes("error=")) {
        const params = new URLSearchParams((hash || query).replace(/^[#?]/, ""));
        const desc = params.get("error_description") || params.get("error") || "Error desconocido";
        alert("Google devolvió un error: " + decodeURIComponent(desc));
        window.history.replaceState(null, "", window.location.origin + window.location.pathname);
        return;
      }

      // Formato 1 (implicit): #access_token=...
      if (hash.includes("access_token")) {
        const hashParams = new URLSearchParams(hash.substring(1));
        token = hashParams.get("access_token");
        refreshToken = hashParams.get("refresh_token");
        expiresIn = hashParams.get("expires_in");
      }
      // Formato 2 (PKCE): ?code=...
      else if (query.includes("code=")) {
        const code = new URLSearchParams(query).get("code");
        const verifier = localStorage.getItem("oft_pkce_verifier");
        if (code) {
          try {
            const body = { auth_code: code };
            if (verifier) body.code_verifier = verifier;
            const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=pkce`, {
              method: "POST",
              headers: { "apikey": SUPABASE_KEY, "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            const data = await r.json();
            token = data.access_token || null;
            refreshToken = data.refresh_token || null;
            expiresIn = data.expires_in || null;
            if (!token) alert("No se pudo completar el inicio con Google (código). Detalle: " + (data.error_description || data.msg || JSON.stringify(data)).toString().slice(0, 200));
          } catch(e) { alert("Error de conexión al validar Google: " + e.message); }
        }
      }

      if (token) {
        // Activa la sesión YA, antes de buscar el perfil, para que esa consulta salga autenticada
        sb.setSession({ access_token: token, refresh_token: refreshToken, expires_in: expiresIn });
        try {
          const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { "apikey": SUPABASE_KEY, "Authorization": `Bearer ${token}` } });
          const gUser = await r.json();
          window.history.replaceState(null, "", window.location.origin + window.location.pathname);
          if (gUser && gUser.email) {
            const nombre = gUser.user_metadata?.full_name || gUser.user_metadata?.name || gUser.email.split("@")[0];
            let perfil = [];
            try { perfil = await sb.get("usuarios", `?email=eq.${encodeURIComponent(gUser.email)}&limit=1`); } catch(e) {}
            if (perfil && perfil.length > 0) {
              let factorVerificado = null;
              try {
                const factores = await sb.mfaListFactors();
                factorVerificado = factores.find(f => f.status === "verified") || null;
              } catch(e) {}
              if (factorVerificado) {
                // Esta cuenta tiene 2FA activado: pide el código antes de terminar de entrar
                setGoogleMfaPaso({ factorId: factorVerificado.id, gUser, perfil, token, refresh_token: refreshToken, expires_at: sb.session?.expires_at });
              } else {
                setUser({ ...gUser, ...perfil[0], token, refresh_token: refreshToken, expires_at: sb.session?.expires_at });
                showToast(`¡Bienvenido de vuelta, ${perfil[0].nombre?.split(" ")[0] || ""}!`);
              }
            } else {
              setCompleteProfile({ email: gUser.email, nombre, token, refresh_token: refreshToken, expires_at: sb.session?.expires_at, gUser });
            }
          } else {
            alert("Google no devolvió un correo válido. Intenta de nuevo.");
          }
        } catch(e) { alert("Error obteniendo tu perfil de Google: " + e.message); }
      }
    };
    procesarRetornoGoogle();

    const init = async () => {
      // Registra la visita apenas entra a la página (no bloquea nada, es "fire and forget")
      registrarEvento("visita");
      registrarOrigenSesion(); // fuente (Facebook, Google, directo…) y dispositivo, una vez por sesión

      // Los banners se piden desde este mismo instante, en paralelo con todo lo
      // demás -- así el carrusel del inicio no tiene que esperar a que termine de
      // cargar categorías, productos, ni nada más. Apenas responda, se muestra.
      sb.get("banners_promocionales", "?order=orden.asc")
        .then(data => setBanners(data || []))
        .catch(e => console.warn("Banners promocionales no cargados:", e.message));

      // Los pop-ups también se piden desde ya, en paralelo -- así el que corresponda
      // puede aparecer apenas cargue la página, sin esperar a nada más.
      sb.get("popups_promocionales", "?order=orden.asc")
        .then(data => setPopups(data || []))
        .catch(e => console.warn("Pop-ups promocionales no cargados:", e.message));

      // Píxeles de marketing (Meta/Google) -- solo se cargan si el admin puso un ID
      // en el panel. Se piden desde ya, en paralelo, para que empiecen a medir apenas
      // sea posible (incluye la primera "visita" de la sesión, si cargan a tiempo).
      sb.get("configuracion", "?clave=in.(meta_pixel_id,google_pixel_id)")
        .then(data => {
          const mapa = {};
          (data || []).forEach(c => { mapa[c.clave] = c.valor; });
          if (mapa.meta_pixel_id) cargarMetaPixel(mapa.meta_pixel_id);
          if (mapa.google_pixel_id) cargarGooglePixel(mapa.google_pixel_id);
        })
        .catch(e => console.warn("Píxeles de marketing no cargados:", e.message));

      try {
        const [cats, prods] = await Promise.all([
          sb.get("categorias", "?activa=eq.true&order=orden.asc,id.asc"),
          sb.get("productos", "?activo=eq.true&order=id"),
        ]);
        setCategories(cats);
        setProducts(prods);
        cargarOfertas();
        sb.get("flexpack_grupos", "?activo=eq.true").then(d => setFlexpackGrupos(d || [])).catch(() => {});

        // Link directo a un producto — reconoce tanto el formato nuevo y limpio
        // (/producto/ID, el que ahora genera el botón de Compartir) como el formato
        // viejo (?producto=ID, por si alguien todavía tiene guardado un link de esos).
        // Al abrirlo, se muestra ese producto directo.
        const coincideRutaLimpia = window.location.pathname.match(/^\/producto\/(\d+)/);
        const idProductoLink = coincideRutaLimpia ? coincideRutaLimpia[1] : new URLSearchParams(window.location.search).get("producto");
        if (idProductoLink) {
          const prodEncontrado = prods.find(p => String(p.id) === idProductoLink);
          if (prodEncontrado) {
            setQuickView(prodEncontrado);
          } else {
            showToast("Ese producto ya no está disponible");
          }
          // El link del producto se queda en la barra (ver el efecto de arriba); solo se limpia si el producto ya no existe
          if (!prodEncontrado) window.history.replaceState(null, "", window.location.origin + "/");
          else if (!coincideRutaLimpia) window.history.replaceState(null, "", `/producto/${prodEncontrado.id}`);
        }

        // Resultado de un pago con tarjeta (Powertranz redirige aquí tras el 3D-Secure)
        const paramsPago = new URLSearchParams(window.location.search);
        const resultadoPago = paramsPago.get("pago");
        if (resultadoPago) {
          const codigoPago = paramsPago.get("codigo");
          if (resultadoPago === "exito" && codigoPago) {
            // El pago con tarjeta se confirmó de verdad (llegamos hasta aquí porque el
            // banco redirigió con éxito) -- se vacía el carrito, igual que ya se hacía
            // para Yappy y para el modo de prueba, que antes se quedaba sin vaciar aquí.
            setCart([]);
            // Trae los datos reales del pedido para mostrar una pantalla de confirmación completa
            try {
              const pedidosEncontrados = await sb.get("pedidos", `?codigo=eq.${encodeURIComponent(codigoPago)}&limit=1`);
              const pedido = pedidosEncontrados?.[0] || null;
              if (pedido) {
                const items = await sb.get("pedido_items", `?pedido_id=eq.${pedido.id}`).catch(() => []);
                setPagoResultado({ tipo: "exito", codigo: codigoPago, pedido: { ...pedido, items: items || [] } });
                trackCompra({
                  codigo: codigoPago, total: pedido.total,
                  items: (items || []).map(i => ({ id: i.producto_id, nombre: i.nombre_producto, precio: i.precio_unitario, cantidad: i.cantidad })),
                });
                try { localStorage.removeItem("oft_pago_tarjeta_pendiente"); } catch (e) {}
              } else {
                // Sin sesión (compra de invitado) el pedido no se puede leer desde aquí: se usa el resumen guardado al pagar
                let resp = null;
                try { const g = JSON.parse(localStorage.getItem("oft_pago_tarjeta_pendiente") || "null"); if (g && g.codigo === codigoPago) resp = g; } catch (e) {}
                if (resp) {
                  setPagoResultado({ tipo: "exito", codigo: codigoPago, pedido: resp.pedido, email: resp.email, nombre: resp.nombre, telefono: resp.telefono });
                  trackCompra({ codigo: codigoPago, total: resp.pedido.total, items: resp.itemsTrack || [] });
                  try { localStorage.removeItem("oft_pago_tarjeta_pendiente"); } catch (e) {}
                } else {
                  setPagoResultado({ tipo: "exito", codigo: codigoPago, pedido: null });
                }
              }
            } catch (e) {
              setPagoResultado({ tipo: "exito", codigo: codigoPago, pedido: null });
            }
            setView("pago-resultado");
          } else if (resultadoPago === "rechazado") {
            setPagoResultado({ tipo: "rechazado", codigo: codigoPago });
            setView("pago-resultado");
          } else {
            setPagoResultado({ tipo: "error", codigo: codigoPago });
            setView("pago-resultado");
          }
          window.history.replaceState(null, "", window.location.origin + window.location.pathname);
        }
        // Empresas de envío y sucursales (no críticas, si fallan se ignoran)
        try {
          const [emps, sucs] = await Promise.all([
            sb.get("empresas_envio", "?order=id"),
            sb.get("sucursales", "?order=id"),
          ]);
          setEmpresas(emps);
          setSucursales(sucs);
        } catch(e2) { console.warn("Empresas de envío no cargadas:", e2.message); }
        // Retiro en el local: locales disponibles + si está habilitado para clientes
        try {
          const [locales, config] = await Promise.all([
            sb.get("locales_retiro", "?activo=eq.true&order=id"),
            sb.get("configuracion", "?clave=eq.retiro_local_habilitado&limit=1"),
          ]);
          setLocalesRetiro(locales || []);
          if (config && config[0]) setRetiroLocalHabilitado(config[0].valor === true || config[0].valor === "true");
        } catch(e3) { console.warn("Config de retiro en local no cargada:", e3.message); }
        // Grupos de categorías (no crítico, si falla se ignora — los grupos simplemente no muestran ícono propio)
        try {
          const grupos = await sb.get("grupos_categorias", "?order=orden.asc,nombre.asc");
          setGruposCategorias(grupos || []);
        } catch(e4) { console.warn("Grupos de categorías no cargados:", e4.message); }
      } catch(e) {
        console.warn("⚠️ Supabase no configurado. Usando datos demo.", e.message);
        // DATOS DEMO cuando Supabase no está configurado
        setCategories([
          { id: 1, nombre: "Jeans Hombre", icono: "👖", activa: true },
          { id: 2, nombre: "Jeans Dama", icono: "👗", activa: true },
          { id: 3, nombre: "Polo / Camisas", icono: "👕", activa: true },
          { id: 4, nombre: "Calzado Dama", icono: "👠", activa: true },
          { id: 5, nombre: "Calzado Hombre", icono: "👟", activa: true },
          { id: 6, nombre: "Accesorios", icono: "🧢", activa: true },
        ]);
        setProducts([
          { id: 1, referencia: "JT-001", nombre: "Jean Tumi Hombre", categoria_id: 1, descripcion: "Jean recto denim premium, cómodo y duradero.", precio_pieza: 7, precio_media_docena: 36, precio_docena: 84, activo: true, imagen_url: null, badge: "TOP" },
          { id: 2, referencia: "JP-002", nombre: "Jean Pitbull Negro", categoria_id: 1, descripcion: "Stretch straight cut, ideal para reventa.", precio_pieza: 4, precio_media_docena: 21, precio_docena: 48, activo: true, imagen_url: null, badge: "" },
          { id: 3, referencia: "JB-003", nombre: "Jean Britney Dama", categoria_id: 2, descripcion: "Skinny stretch, varios lavados disponibles.", precio_pieza: 8, precio_media_docena: 42, precio_docena: 96, activo: true, imagen_url: null, badge: "NUEVO" },
          { id: 4, referencia: "PP-004", nombre: "Polo Piqué Hombre", categoria_id: 3, descripcion: "Polo clásico, varios colores, alta calidad.", precio_pieza: 7, precio_media_docena: 36, precio_docena: 84, activo: true, imagen_url: null, badge: "" },
          { id: 5, referencia: "SD-005", nombre: "Sandalia Dama", categoria_id: 4, descripcion: "Varios modelos y colores, moda actual.", precio_pieza: 6.5, precio_media_docena: 33, precio_docena: 78, activo: true, imagen_url: null, badge: "OFERTA" },
          { id: 6, referencia: "CH-006", nombre: "Chancla HPC Polo Club", categoria_id: 4, descripcion: "Marca reconocida, calidad premium.", precio_pieza: 9.17, precio_media_docena: 48, precio_docena: 110, activo: true, imagen_url: null, badge: "MARCA" },
        ]);
      }
      setLoading(false);
    };
    init();
  }, []);

  // "Latido" para saber quién sigue activo en el sitio ahora mismo (visitas en vivo,
  // panel de Analítica) -- uno cada 60 segundos mientras la pestaña siga abierta.
  // Además de "sigue activo", cada latido dice EN QUÉ sección está (inicio / catálogo / ofertas...),
  // así Analítica puede calcular cuánto tiempo pasan los clientes en cada una. Y cada vez que
  // el cliente entra a una sección se registra una "vista de sección".
  const vistaActualRef = useRef(view);
  useEffect(() => {
    vistaActualRef.current = view;
    if (["home", "catalogo", "ofertas"].includes(view)) registrarEvento("ver_seccion", view, view === "home" ? "Inicio" : view === "catalogo" ? "Catálogo" : "Ofertas", user?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  // Abrió su pedido (carrito) con productos adentro: paso del embudo de compra en Analítica Web
  useEffect(() => {
    if (showCart && cart.length > 0) registrarEvento("ver_carrito", cart.length, null, user?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCart]);
  useEffect(() => {
    const latido = setInterval(() => registrarEvento("heartbeat", vistaActualRef.current), 60000);
    // "salida" al cerrar/irse de la página y "activo" al volver: así el contador de visitas en
    // vivo del admin baja y sube al momento, sin esperar a los latidos de cada minuto.
    let ultimoActivo = 0;
    const alSalir = () => registrarEvento("salida", vistaActualRef.current);
    const alVolver = () => {
      if (document.visibilityState !== "visible" || Date.now() - ultimoActivo < 15000) return;
      ultimoActivo = Date.now();
      registrarEvento("activo", vistaActualRef.current);
    };
    window.addEventListener("pagehide", alSalir);
    window.addEventListener("pageshow", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(latido);
      window.removeEventListener("pagehide", alSalir);
      window.removeEventListener("pageshow", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  const isAdmin = view === "admin";
  const ctx = { view, setView, cart, setCart, addToCart, agregarFlexPackAlCarrito, campanaActiva, cargarOfertas, agregarOfertaAlCarrito, sincronizarOfertasCarrito, cartPulse, user, setUser, showLogin, setShowLogin, showRegister, setShowRegister, registerPrefill, setRegisterPrefill, showCart, setShowCart, quickView, setQuickView, pagoResultado, setPagoResultado, catalogCat, setCatalogCat, completeProfile, setCompleteProfile, googleMfaPaso, setGoogleMfaPaso, recuperacionToken, setRecuperacionToken, pendingCheckout, setPendingCheckout, products, setProducts, categories, setCategories, gruposCategorias, setGruposCategorias, banners, setBanners, popups, setPopups, empresas, setEmpresas, sucursales, setSucursales, localesRetiro, setLocalesRetiro, retiroLocalHabilitado, setRetiroLocalHabilitado, flexpackGrupos, loading, showToast, agregadoPanel, setAgregadoPanel };

  return (
    <AppCtx.Provider value={ctx}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 0.8s linear infinite; }
        /* Menú: Inicio · Catálogo · Ofertas se ven EXACTAMENTE igual (la página activa va en rojo con línea) */
        .oft-nav-link { font-weight: 700; font-size: 14px; cursor: pointer; color: ${BLACK}; border-bottom: 2px solid transparent; padding: 4px 0 3px; white-space: nowrap; transition: color .18s, border-color .18s; }
        .oft-nav-link:hover { color: ${RED}; }
        .oft-nav-link.on { color: ${RED}; border-bottom-color: ${RED}; }
        /* Encabezado de sección compartido: Inicio, Catálogo y Ofertas */
        .oft-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
        .oft-sec-head > span { width: 6px; height: 40px; border-radius: 4px; background: ${RED}; flex-shrink: 0; }
        .oft-sec-head h2 { margin: 0; font-size: 24px; font-weight: 900; line-height: 1.15; letter-spacing: -0.2px; }
        .oft-sec-head p { margin: 3px 0 0; font-size: 13px; color: ${GRAY3}; }
        .oft-sec-head em { margin-left: auto; font-style: normal; font-size: 12px; font-weight: 800; color: ${GRAY3}; white-space: nowrap; }
        /* Tarjeta de producto: misma cara que las ofertas (borde rojo + elevación al pasar el mouse o tocar) */
        .oft-pcard { background: #fff; border: 1px solid ${GRAY2}; border-radius: 18px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.05); transition: transform .25s, box-shadow .25s, border-color .25s; }
        .oft-pcard [data-prod-img] img { transition: transform .5s; }
        /* Aviso de oferta en el catálogo: tarjeta clara con botón "Ver oferta" bien visible para que se entienda que se toca */
        .oft-pcard-oferta { display: flex; flex-direction: column; width: 100%; margin: 0 0 10px; padding: 0; border: 1px solid #F4CDCF; border-radius: 12px; background: #FFF6F6; text-align: left; cursor: pointer; font-family: inherit; color: #1A1A1A; overflow: hidden; -webkit-tap-highlight-color: transparent; transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
        .oft-pcard-oferta:hover { border-color: #ED1C24; background: #FFF0F0; box-shadow: 0 0 0 3px rgba(237,28,36,0.10); }
        .oft-pcard-oferta:focus-visible { outline: 2px solid #ED1C24; outline-offset: 2px; }
        .oft-pcard-oferta .oft-pco-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 11px 0; }
        .oft-pcard-oferta .oft-pco-tag { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; font-size: 11.5px; font-weight: 700; letter-spacing: 0.02em; color: #ED1C24; line-height: 1; }
        .oft-pcard-oferta .oft-pco-sec { color: #1A1A1A; font-weight: 700; }
        .oft-pcard-oferta .oft-pco-dot { width: 6px; height: 6px; border-radius: 50%; background: #ED1C24; flex-shrink: 0; }
        .oft-pcard-oferta .oft-pco-pct { flex-shrink: 0; background: #fff; border: 1px solid #F4CDCF; color: #ED1C24; font-size: 10.5px; font-weight: 800; padding: 2px 7px; border-radius: 7px; line-height: 1.2; }
        .oft-pcard-oferta .oft-pco-precio { display: flex; flex-direction: column; gap: 3px; padding: 6px 11px 9px; }
        .oft-pcard-oferta .oft-pco-linea { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .oft-pcard-oferta .oft-pco-precio small { font-size: 11.5px; font-weight: 600; color: #7A7A82; line-height: 1.2; }
        .oft-pcard-oferta .oft-pco-precio b { font-size: 19px; font-weight: 800; letter-spacing: -0.01em; color: #1A1A1A; line-height: 1.1; }
        .oft-pcard-oferta .oft-pco-cta { display: flex; align-items: center; justify-content: space-between; padding: 8px 11px; border-top: 1px solid #F4CDCF; font-size: 12px; font-weight: 700; color: #ED1C24; }
        .oft-pcard-oferta .oft-pco-flecha { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; background: #ED1C24; color: #fff; font-style: normal; transition: transform .18s ease; }
        .oft-pcard-oferta:hover .oft-pco-flecha { transform: translateX(3px); }
        @media (prefers-reduced-motion: no-preference) { .oft-pcard-oferta .oft-pco-flecha { animation: oftPcoNudge 2.6s ease-in-out infinite; } }
        @keyframes oftPcoNudge { 0%, 70%, 100% { transform: translateX(0); } 82% { transform: translateX(3px); } }
        .oft-pcard:active { border-color: ${RED}; }
        @media (hover: hover) {
          .oft-pcard:hover { transform: translateY(-6px); box-shadow: 0 14px 30px rgba(0,0,0,0.13); border-color: ${RED}; }
          .oft-pcard:hover [data-prod-img] img { transform: scale(1.06); }
        }
        .oft-pcard-name { font-size: 16px; font-weight: 900; line-height: 1.25; }
        .oft-pcard-total { font-size: 26px; font-weight: 900; color: ${RED}; line-height: 1; letter-spacing: -0.5px; }
        .oft-pcard-add { flex: 1; border: none; border-radius: 12px; background: ${RED}; color: #fff; font-weight: 800; font-size: 14px; min-height: 44px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; transition: background .2s, filter .2s; }
        .oft-pcard-add:hover:not(:disabled) { filter: brightness(1.08); }
        .oft-pcard-sq { width: 44px; min-height: 44px; border: none; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; background: #25D366; color: #fff; }
        .oft-pcard-sq.gray { background: ${GRAY2}; color: ${BLACK}; }
        /* Barra de búsqueda del catálogo (igual a la de ofertas) */
        .oft-tool { position: sticky; top: 60px; z-index: 40; background: #fff; border-top: 1px solid ${GRAY2}; border-bottom: 1px solid ${GRAY2}; padding: 12px 16px; box-shadow: 0 4px 14px rgba(0,0,0,0.05); }
        .oft-tool-in { max-width: 1152px; margin: 0 auto; display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .oft-busq-chips { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 6px; margin: 0 -2px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
        .oft-busq-chips::-webkit-scrollbar { display: none; }
        .oft-busq-chip { flex: 0 0 auto; border: 1.5px solid ${GRAY2}; background: #fff; color: ${BLACK}; border-radius: 100px; padding: 7px 14px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; transition: border-color .15s, background .15s, color .15s, transform .12s; }
        .oft-busq-chip:hover { border-color: ${RED}; }
        .oft-busq-chip:active { transform: scale(.96); }
        .oft-busq-chip.on { border-color: ${RED}; background: #FFF5F5; color: ${RED}; }
        .oft-tool-search { flex: 1 1 280px; position: relative; }
        .oft-tool-search input { width: 100%; border: 2px solid ${GRAY2}; border-radius: 30px; padding: 11px 40px 11px 42px; font-size: 15px; outline: none; transition: border-color .2s, box-shadow .2s; }
        .oft-tool-search input:focus { border-color: ${RED}; box-shadow: 0 0 0 4px ${RED}22; }
        .oft-tool-search .ic { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: ${GRAY3}; }
        .oft-tool-search .x { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: ${GRAY2}; border: none; width: 24px; height: 24px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .oft-tool .oft-cat-trigger { border-radius: 30px !important; border-width: 2px !important; padding: 5px 14px 5px 8px !important; width: auto !important; min-width: 230px; max-width: 320px; transition: border-color .2s; }
        .oft-tool .oft-cat-trigger:hover { border-color: ${RED} !important; }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; overflow-x: hidden; overflow-x: clip; max-width: 100%; font-family: Helvetica, Arial, sans-serif; }
        input, button, textarea, select { font-family: inherit; }
        img { max-width: 100%; }
        /* La tabla nunca desborda: scroll horizontal dentro de su marco (web y celular) */
        .oft-table-wrap { max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .oft-admin-main { max-width: 100%; }
        /* Mostrar/ocultar según dispositivo */
        .oft-only-mobile { display: none; }
        /* Bloques de presentación: tamaño base (escritorio) */
        .oft-pres-label { font-size: 12px; }
        .oft-pres-price { font-size: 18px; letter-spacing: -0.3px; }
        .oft-pres-big .oft-pres-label { font-size: 14px; }
        .oft-pres-big .oft-pres-price { font-size: 22px; }
        .oft-only-desktop { display: block; }
        @media (max-width: 768px) {
          .oft-only-mobile { display: flex; }
          .oft-only-desktop { display: none !important; }
        }
        /* Evita el zoom automático del celular al tocar campos (iOS hace zoom si la fuente es <16px) */
        @media (max-width: 768px) {
          input, select, textarea { font-size: 16px !important; }
        }

        /* ── ANIMACIONES ── */
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.92); } 60% { opacity: 1; transform: scale(1.02); } 100% { transform: scale(1); } }
        @keyframes cartBounce { 0%,100% { transform: scale(1); } 30% { transform: scale(1.35); } 60% { transform: scale(0.9); } }
        @keyframes flyToCart { 0% { opacity: 1; transform: scale(1) translate(0,0); } 100% { opacity: 0; transform: scale(0.3) translate(var(--fly-x), var(--fly-y)); } }
        @keyframes checkPop { 0% { opacity: 0; transform: scale(0.4); } 50% { opacity: 1; transform: scale(1.15); } 100% { opacity: 0; transform: scale(1); } }
        @keyframes badgePulse { 0% { box-shadow: 0 0 0 0 rgba(227,30,36,0.5); } 100% { box-shadow: 0 0 0 10px rgba(227,30,36,0); } }
        @keyframes toastIn { from { opacity: 0; transform: translateX(-50%) translateY(-16px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        .oft-toast-in { animation: toastIn 0.3s ease both; }
        @keyframes oftAgregadoIn { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @media (prefers-reduced-motion: no-preference) { .oft-agregado-in { animation: oftAgregadoIn 0.28s cubic-bezier(0.16,1,0.3,1) both; } }
        @keyframes qvPop { 0% { opacity: 0; transform: scale(0.88); } 100% { opacity: 1; transform: scale(1); } }
        .oft-qv-pop { animation: qvPop 0.28s cubic-bezier(0.34,1.4,0.5,1) both; }
        @keyframes fadeInUp { 0% { opacity: 0; transform: translateY(8px); } 100% { opacity: 1; transform: translateY(0); } }
        .oft-fade-in { animation: fadeInUp 0.4s cubic-bezier(0.16,1,0.3,1) both; }
        @keyframes sheetSlideUp { 0% { opacity: 0; transform: translateY(40px); } 100% { opacity: 1; transform: translateY(0); } }
        .oft-sheet-slide { animation: sheetSlideUp 0.32s cubic-bezier(0.16,1,0.3,1) both; }
        @keyframes flexpackLogoIn { 0% { opacity: 0; transform: scale(0.5) rotate(-8deg); } 60% { opacity: 1; transform: scale(1.08) rotate(3deg); } 100% { opacity: 1; transform: scale(1) rotate(0deg); } }
        .oft-flexpack-logo-intro { animation: flexpackLogoIn 0.7s cubic-bezier(0.34,1.4,0.5,1) both; }
        @keyframes flexpackBarGlow { 0%,100% { box-shadow: 0 0 0 0 rgba(10,157,79,0.35); } 50% { box-shadow: 0 0 0 5px rgba(10,157,79,0); } }
        .oft-flexpack-bar-completo { animation: flexpackBarGlow 1.1s ease-out 1; }
        .oft-flexpack-badge { transition: transform 0.15s ease, box-shadow 0.15s ease; }
        .oft-flexpack-badge:hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(227,30,36,0.2); background: #FDECEC; }
        @keyframes flexpackTrackIn { 0% { opacity: 0; transform: translateY(10px) scale(0.97); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
        .oft-flexpack-track-card {
          display: flex; align-items: center; gap: 14px; width: 100%; padding: 16px; border-radius: 16px;
          border: 1.5px solid ${GRAY2}; background: ${WHITE}; cursor: pointer; text-align: left;
          animation: flexpackTrackIn 0.4s cubic-bezier(0.16,1,0.3,1) both;
          transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
        }
        .oft-flexpack-track-card:hover { border-color: ${BLACK}; box-shadow: 0 8px 20px rgba(0,0,0,0.1); transform: translateY(-2px); }
        .oft-flexpack-track-num {
          flex-shrink: 0; width: 56px; height: 56px; border-radius: 14px; background: linear-gradient(135deg, ${RED}, ${RED_D});
          color: ${WHITE}; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 15px; letter-spacing: -0.5px;
          box-shadow: 0 4px 12px rgba(227,30,36,0.3);
        }
        .oft-flexpack-track-num span { opacity: 0.5; margin: 0 1px; font-weight: 500; }
        @keyframes catChipPop { 0% { opacity: 0; transform: scale(0.85) translateY(6px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        .oft-cat-sheet-chip { animation: catChipPop 0.26s cubic-bezier(0.34,1.4,0.5,1) both; transition: border-color 0.15s, background 0.15s; }
        .oft-cat-trigger { transition: border-color 0.15s, box-shadow 0.15s; }
        .oft-cat-trigger:hover { border-color: ${RED}; box-shadow: 0 2px 10px rgba(227,30,36,0.12); }
        @keyframes groupCardIn { 0% { opacity: 0; transform: translateY(16px); } 100% { opacity: 1; transform: translateY(0); } }
        .oft-group-card {
          position: relative; background: ${WHITE}; border: 1.5px solid ${GRAY2}; border-radius: 16px; padding: 18px 16px;
          cursor: pointer; animation: groupCardIn 0.45s cubic-bezier(0.16,1,0.3,1) both;
          transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
        }
        .oft-group-card:hover { border-color: ${RED}; box-shadow: 0 8px 20px rgba(227,30,36,0.12); transform: translateY(-2px); }
        .oft-group-card-icon {
          width: 44px; height: 44px; border-radius: 12px; background: ${GRAY};
          display: flex; align-items: center; justify-content: center; transition: background 0.2s ease;
        }
        .oft-group-card:hover .oft-group-card-icon { background: #FFF0EF; }
        .oft-group-card-chevron { position: absolute; top: 16px; right: 14px; }
        .oft-banner-thumb:hover .oft-banner-hover-overlay { opacity: 1 !important; }

        /* ── "COMPRAR OTRA VEZ" / "TUS INTERESES" (Mi Cuenta) ── */
        .oft-mini-row { display: flex; gap: 12px; overflow-x: auto; padding: 2px 2px 8px; scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; }
        .oft-mini-row::-webkit-scrollbar { height: 5px; }
        .oft-mini-row::-webkit-scrollbar-thumb { background: ${GRAY2}; border-radius: 10px; }
        .oft-mini-card { flex: 0 0 116px; scroll-snap-align: start; cursor: pointer; transition: transform 0.18s ease; }
        .oft-mini-card:hover { transform: translateY(-3px); }
        .oft-mini-card-img { width: 116px; height: 116px; border-radius: 12px; background: ${GRAY}; display: flex; align-items: center; justify-content: center; overflow: hidden; margin-bottom: 8px; border: 1px solid ${GRAY2}; }
        .oft-mini-card-img img { width: 100%; height: 100%; object-fit: contain; }
        .oft-mini-card-name { font-size: 12px; font-weight: 600; color: ${BLACK}; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }

        /* ── ANALÍTICA WEB (panel de admin) ── */
        @keyframes analyticsBarGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .oft-analytics-bar { transform-origin: left; animation: analyticsBarGrow 0.7s cubic-bezier(0.16,1,0.3,1) both; }
        @keyframes lineChartDraw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        .oft-linechart-line { stroke-dasharray: 1; animation: lineChartDraw 1.1s cubic-bezier(0.16,1,0.3,1) both; }
        @keyframes areaFadeIn { from { opacity: 0; } to { opacity: 1; } }
        .oft-linechart-area { animation: areaFadeIn 0.8s 0.35s ease both; }
        @keyframes deltaPop { from { opacity: 0; transform: scale(0.7); } to { opacity: 1; transform: scale(1); } }
        .oft-delta { display: inline-flex; align-items: center; gap: 2px; font-weight: 800; padding: 2px 7px; border-radius: 20px; animation: deltaPop 0.4s 0.3s cubic-bezier(0.34,1.4,0.5,1) both; }
        .oft-delta-up { color: #0F6E56; background: #E6F7F1; }
        .oft-delta-down { color: #B01519; background: #FDECEC; }
        @keyframes kpiFadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .oft-kpi-card { animation: kpiFadeUp 0.45s ease both; }
        @keyframes livePulse { 0% { box-shadow: 0 0 0 0 rgba(176,21,25,0.5); } 70% { box-shadow: 0 0 0 6px rgba(176,21,25,0); } 100% { box-shadow: 0 0 0 0 rgba(176,21,25,0); } }
        .oft-live-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #B01519; animation: livePulse 1.8s infinite; }
        /* Oculta la insignia flotante de reCAPTCHA -- a cambio, Google exige mostrar el
           aviso de texto en algún lugar visible (ya está agregado en el checkout). */
        .grecaptcha-badge { visibility: hidden; }
        @keyframes overlayFade { from { opacity: 0; } to { opacity: 1; } }
        .oft-overlay { animation: overlayFade 0.22s ease both; }
        @keyframes authPop { 0% { opacity: 0; transform: translateY(18px) scale(0.94); } 60% { opacity: 1; transform: translateY(0) scale(1.015); } 100% { transform: translateY(0) scale(1); } }
        .oft-auth-pop { animation: authPop 0.4s cubic-bezier(0.34,1.45,0.5,1) both; }
        @keyframes qtyBump { 0% { transform: scale(1); } 40% { transform: scale(1.3); color: ${RED}; } 100% { transform: scale(1); } }
        .oft-qty-bump { animation: qtyBump 0.28s ease; }
        @keyframes chipPop { 0% { opacity: 0; transform: scale(0.6); } 100% { opacity: 1; transform: scale(1); } }
        .oft-chip-pop { animation: chipPop 0.22s cubic-bezier(0.34,1.5,0.5,1) both; }
        @keyframes totalPop { 0% { transform: scale(1); } 35% { transform: scale(1.18); } 100% { transform: scale(1); } }
        .oft-total-pop { display: inline-block; animation: totalPop 0.3s ease; }
        @keyframes calPop { 0% { opacity: 0; transform: translateY(-8px) scale(0.97); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
        .oft-cal-pop { animation: calPop 0.22s cubic-bezier(0.34,1.4,0.5,1) both; }
        @keyframes widgetIn { 0% { opacity: 0; transform: translateY(14px) scale(0.98); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
        .oft-widget { animation: widgetIn 0.5s cubic-bezier(0.22,1,0.36,1) both; }
        .oft-widget:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,0.10); }
        @keyframes heroFadeUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
        .oft-infobar > div { animation: heroFadeUp 0.5s ease both; }

        /* ── CARRUSEL DE PROMOCIONES ── */
        .oft-carousel-section { background: #F5F4F0; }
        .oft-carousel-wrap { max-width: 1320px; margin: 0 auto; padding: 24px 24px 0; }
        @media (max-width: 640px) { .oft-carousel-wrap { padding: 14px 12px 0; } }
        .oft-carousel { position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; background: ${GRAY}; border-radius: 16px; box-shadow: 0 12px 32px -12px rgba(0,0,0,0.18); }
        @media (max-width: 640px) { .oft-carousel { border-radius: 12px; box-shadow: 0 8px 20px -10px rgba(0,0,0,0.16); } }
        @media (min-width: 641px) { .oft-carousel { max-height: 430px; } }
        .oft-carousel-track { display: flex; height: 100%; transition: transform 0.55s cubic-bezier(0.65,0,0.35,1); touch-action: pan-y; }
        .oft-carousel-slide { flex: 0 0 100%; height: 100%; position: relative; cursor: pointer; }
        .oft-carousel-slide img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .oft-carousel-caption { position: absolute; left: 0; right: 0; bottom: 0; padding: 28px 28px 22px; background: linear-gradient(0deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 100%); color: ${WHITE}; pointer-events: none; }
        .oft-carousel-title { font-size: 22px; font-weight: 800; margin-bottom: 4px; letter-spacing: -0.2px; }
        .oft-carousel-subtitle { font-size: 13px; color: rgba(255,255,255,0.82); }
        .oft-carousel-dots { position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); display: flex; gap: 6px; }
        .oft-carousel-dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,0.4); border: none; cursor: pointer; padding: 0; transition: all 0.25s ease; }
        .oft-carousel-dot.active { width: 20px; border-radius: 3px; background: ${WHITE}; }

        /* ── BARRA DE MARCA + BOTONES (debajo del carrusel) ── */
        .oft-cta-bar { background: #F5F4F0; color: ${BLACK}; padding: 30px 24px 34px; text-align: center; position: relative; overflow: hidden; border-bottom: 1px solid ${GRAY2}; }
        .oft-cta-bar::before { content: ""; position: absolute; top: 0; left: 50%; transform: translateX(-50%); width: 220px; height: 2px; background: linear-gradient(90deg, transparent, ${RED}, transparent); }
        .oft-cta-tag { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: ${RED}; margin-bottom: 10px; }
        .oft-cta-title { font-size: 22px; font-weight: 800; letter-spacing: -0.3px; margin-bottom: 22px; color: ${BLACK}; }
        .oft-cta-title span { color: ${RED}; }
        .oft-cta-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
        .oft-cta-btn-primary { background: ${RED}; color: ${WHITE}; border: none; padding: 13px 30px; border-radius: 100px; font-weight: 700; font-size: 14px; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease; font-family: inherit; }
        .oft-cta-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(227,30,36,0.35); }
        .oft-cta-btn-whatsapp { background: #25D366; color: ${WHITE}; border: none; padding: 12px 26px; border-radius: 100px; font-weight: 700; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: transform 0.15s ease, box-shadow 0.15s ease; font-family: inherit; }
        .oft-cta-btn-whatsapp:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(37,211,102,0.35); }

        @keyframes barGrow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        .oft-bar-grow { transform-origin: bottom; animation: barGrow 0.7s cubic-bezier(0.22,1,0.36,1) both; }
        @keyframes lineDraw { from { stroke-dashoffset: 1000; } to { stroke-dashoffset: 0; } }
        .oft-line-draw { stroke-dasharray: 1000; animation: lineDraw 1.4s ease forwards; }
        @keyframes rowIn { from { opacity: 0; transform: translateX(-8px); } to { opacity: 1; transform: translateX(0); } }
        .oft-row-in { animation: rowIn 0.45s ease both; }
        .oft-cal-day { transition: background 0.15s ease, transform 0.1s ease; }
        .oft-cal-day:hover { background: #FFE5E6 !important; }
        .oft-cal-day:active { transform: scale(0.88); }
        .oft-color-chip { transition: transform 0.15s ease, border-color 0.15s ease; }
        .oft-color-chip:active { transform: scale(0.92) !important; }
        .oft-qty-btn { transition: transform 0.12s ease, box-shadow 0.15s ease; }
        .oft-qty-btn:active { transform: scale(0.88); }
        .oft-qty-chip:active { transform: scale(0.93); }
        @keyframes liveDot { 0%,100% { opacity: 1; box-shadow: 0 0 0 0 rgba(34,197,94,0.5); } 50% { opacity: 0.6; box-shadow: 0 0 0 6px rgba(34,197,94,0); } }
        .oft-live-dot { animation: liveDot 1.5s ease-in-out infinite; }
        @keyframes stepPulse { 0%,100% { box-shadow: 0 0 0 4px rgba(227,30,36,0.18); } 50% { box-shadow: 0 0 0 8px rgba(227,30,36,0.05); } }
        .oft-step-pulse { animation: stepPulse 1.6s ease-in-out infinite; }
        @keyframes progressGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .oft-progress-fill { transform-origin: left; animation: progressGrow 0.8s ease both; }
        @keyframes detailOpen { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 2000px; } }
        .oft-detail-open { animation: detailOpen 0.4s ease both; overflow: hidden; }
        @keyframes tabAnim { 0% { opacity: 0; transform: translateY(10px); } 100% { opacity: 1; transform: translateY(0); } }
        .oft-tab-anim { animation: tabAnim 0.35s cubic-bezier(0.22,1,0.36,1) both; }

        .oft-prod-anim { animation: fadeInUp 0.45s ease both; }
        .oft-cart-bounce { animation: cartBounce 0.5s ease; }
        .oft-fly { position: fixed; z-index: 9999; pointer-events: none; animation: flyToCart 0.7s cubic-bezier(0.5,-0.3,0.7,1) forwards; }
        .oft-check-pop { animation: checkPop 0.9s ease forwards; }
        .oft-btn-press:active { transform: scale(0.94); }
        .oft-card-hover { transition: transform 0.18s ease, box-shadow 0.18s ease; }
        .oft-card-hover:hover { transform: translateY(-4px); box-shadow: 0 10px 28px rgba(0,0,0,0.12); }
        .oft-cat-chip { transition: transform 0.15s ease, background 0.2s ease, border-color 0.2s ease; }
        .oft-cat-chip:active { transform: scale(0.95); }

        @media (max-width: 768px) {
          .oft-nav { padding: 0 14px !important; }
          .oft-nav-links { gap: 18px !important; }
          .oft-nav-link { font-size: 13px; }
          /* Con campaña de ofertas activa, el menú se reparte en dos filas en el celular: logo y botones arriba,
             Inicio · Catálogo · Ofertas abajo, con el mismo espacio entre cada uno (nada queda apretado) */
          .oft-nav-conofertas { height: auto !important; flex-wrap: wrap !important; row-gap: 0 !important; }
          .oft-nav-conofertas > :nth-child(1) { order: 1; min-height: 54px; }
          .oft-nav-conofertas > :nth-child(3) { order: 2; min-height: 54px; }
          .oft-nav-conofertas .oft-nav-links { order: 3; flex: 0 0 100%; justify-content: space-evenly !important; gap: 0 !important; padding: 7px 0 8px; border-top: 1px solid #EEE; }
          .oft-nav-conofertas .oft-nav-link { font-size: 14px; }
          .oft-hero-title { font-size: 30px !important; }
          .oft-hero { padding: 40px 18px 48px !important; }
          .oft-infobar-item { border-right: none !important; border-bottom: 1px solid #E0E0E0; padding: 12px 16px !important; }
          .oft-section { padding: 28px 16px !important; }
          .oft-infobar { gap: 14px !important; font-size: 11px !important; padding: 10px 14px !important; }
          .oft-admin-main { margin-left: 0 !important; padding: 18px 14px 80px !important; }
          .oft-admin-sidebar { position: fixed !important; bottom: 0 !important; top: auto !important; left: 0 !important; right: 0 !important; width: 100% !important; min-height: auto !important; height: 62px !important; flex-direction: row !important; padding: 0 !important; z-index: 200 !important; border-right: none !important; border-top: 1px solid ${GRAY2} !important; box-shadow: 0 -2px 12px rgba(0,0,0,0.06); }
          .oft-admin-brand { display: none !important; }
          .oft-admin-tabs { display: flex !important; flex-direction: row !important; padding: 6px 4px !important; margin: 0 !important; width: 100%; justify-content: space-between; overflow-x: auto; gap: 2px; }
          .oft-admin-tab { flex-direction: column !important; gap: 3px !important; padding: 6px 8px !important; margin-bottom: 0 !important; font-size: 9.5px !important; border-radius: 10px !important; text-align: center; justify-content: center; flex: 0 0 auto; min-width: 56px; white-space: nowrap; }
          .oft-admin-tab.active { background: ${RED} !important; }
          .oft-admin-bottom-btns { display: flex !important; flex-direction: row !important; border-top: none !important; margin-top: 0 !important; padding: 6px 4px !important; }
          .oft-admin-divider { display: none !important; }
          .oft-dash-grid-2 { grid-template-columns: 1fr !important; }
          .oft-btn-text-hide { display: none !important; }
          /* Admin: tablas con scroll horizontal y formularios apilados */
          .oft-admin-main table { min-width: 540px; }
          .oft-table-wrap { overflow-x: auto !important; -webkit-overflow-scrolling: touch; border-radius: 12px; }
          .oft-form-grid { grid-template-columns: 1fr !important; }
          .oft-admin-head { flex-direction: column !important; align-items: stretch !important; gap: 12px !important; }
          .oft-admin-head > div:last-child { display: flex; gap: 8px; flex-wrap: wrap; }
          .oft-admin-head button { flex: 1; justify-content: center; }
          .oft-modal { padding: 22px 18px !important; max-width: 100% !important; border-radius: 16px !important; }
          .oft-prod-grid { grid-template-columns: 1fr 1fr !important; gap: 10px !important; width: 100% !important; }
          .oft-prod-grid > * { min-width: 0 !important; }
          .oft-prod-grid > * > div { min-width: 0 !important; }
          .oft-cat-grid { grid-template-columns: repeat(3, 1fr) !important; }
          table { font-size: 12px !important; }
          .oft-overlay { align-items: flex-end !important; padding: 0 !important; }
          .oft-modal-sheet { border-radius: 18px 18px 0 0 !important; max-width: 100% !important; max-height: 92vh !important; }
          /* Modales de documentos (factura, guía, editar cotización): centrados arriba, NO hoja inferior */
          .oft-overlay-doc { align-items: flex-start !important; padding: 12px !important; overflow-y: auto !important; }
          .oft-overlay-doc > div { margin: auto !important; width: 96% !important; max-width: 96% !important; }
          /* PRECIOS más legibles en celular */
          .oft-prod-body { padding: 12px !important; }
          body.oft-has-campaign .oft-tool, body.oft-has-campaign .oft-of-bar { top: 97px; }
          .oft-tool { padding: 10px 12px; position: static; box-shadow: none; }
          .oft-tool .oft-cat-trigger { min-width: 0; width: 100% !important; max-width: none !important; }
          .oft-pcard { border-radius: 16px; }
          /* Etiquetas sobre la foto (Nuevo, Original, Pocas unidades...) más chicas en celular para no tapar el producto */
          .oft-ptag { font-size: 9px !important; padding: 2px 6px !important; border-radius: 7px !important; line-height: 1.25 !important; gap: 3px !important; max-width: 62%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .oft-ptag svg { width: 8px !important; height: 8px !important; }
          .oft-ptag-badge { top: 6px !important; left: 6px !important; }
          .oft-ptag-stock { top: 6px !important; right: 6px !important; }
          .oft-ptag-ver { bottom: 6px !important; right: 6px !important; padding: 2px 5px !important; font-size: 8.5px !important; }
          .oft-pcard-name { font-size: 14px; }
          .oft-pcard-total { font-size: 22px; }
          .oft-pcard-add { font-size: 13px; }
          .oft-pcard-actions { gap: 6px !important; }
          .oft-pcard-sq { width: 36px; }
          .oft-pcard-add { padding: 0 6px; }
          .oft-sec-head h2 { font-size: 21px; }
          .oft-sec-head > span { height: 36px; }
          .oft-price-table { padding: 10px 10px !important; }
          .oft-price-row { font-size: 12px !important; padding: 4px 0 !important; gap: 6px !important; line-height: 1.25 !important; }
          .oft-price-label { font-size: 12px !important; }
          .oft-price-big { font-size: 14px !important; }
          .oft-qty-row { flex-wrap: wrap !important; gap: 6px !important; }
          /* Bloques de presentación: mismo tamaño de número y misma altura */
          .oft-pres-chip { padding: 9px 1px !important; }
          .oft-pres-label { font-size: 10.5px !important; }
          .oft-pres-price { font-size: 14px !important; letter-spacing: -0.4px !important; }
          .oft-pres-grid { gap: 4px !important; }
          /* En el modal (vista detalle) hay más espacio: números más grandes */
          .oft-pres-big .oft-pres-label { font-size: 12px !important; }
          .oft-pres-big .oft-pres-price { font-size: 18px !important; letter-spacing: 0 !important; }
        }
        @media (max-width: 380px) {
          /* En pantallas muy chicas, baja un poco pero TODOS por igual */
          .oft-pres-price { font-size: 12.5px !important; }
          .oft-pres-label { font-size: 9.5px !important; }
        }
        @media (max-width: 420px) {
          .oft-cat-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .oft-pcard-add svg:not(.oft-check-pop) { display: none; }
          .oft-prod-grid { gap: 8px !important; }
          .oft-prod-body { padding: 10px !important; }
          .oft-price-row { font-size: 11px !important; }
          .oft-price-label { font-size: 11px !important; }
        }
      `}</style>
      <div style={S.app}>
        {!isAdmin && <NavBar />}
        {view === "home" && <HomeView />}
        {view === "catalogo" && <CatalogoView />}
        {view === "ofertas" && <OfertasView />}
        <Suspense fallback={
          <div style={{ ...S.section, textAlign: "center", padding: "80px 24px" }}>
            <RefreshCw size={32} color={GRAY3} className="spin" style={{ margin: "0 auto 12px" }} />
          </div>
        }>
          {(view === "terminos" || view === "devoluciones" || view === "privacidad") && <LegalPageView />}
          {view === "checkout" && <CheckoutView />}
          {view === "pago-resultado" && <PagoResultadoView />}
          {view === "dashboard" && user && <DashboardView />}
        </Suspense>
        {view === "mensajero" && user?.es_mensajero && !user?.es_admin && (
          <Suspense fallback={
            <div style={{ ...S.section, textAlign: "center", padding: "80px 24px" }}>
              <RefreshCw size={32} color={GRAY3} className="spin" style={{ margin: "0 auto 12px" }} />
            </div>
          }>
            <MensajeroView />
          </Suspense>
        )}
        {view === "admin" && user?.es_admin && (
          <Suspense fallback={
            <div style={{ ...S.section, textAlign: "center", padding: "80px 24px" }}>
              <RefreshCw size={32} color={GRAY3} className="spin" style={{ margin: "0 auto 12px" }} />
              <p style={{ color: GRAY3 }}>Cargando panel de administrador...</p>
            </div>
          }>
            <AdminView />
          </Suspense>
        )}
        {view === "admin" && !user?.es_admin && (
          <div style={{ ...S.section, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Lock size={48} color={GRAY3} strokeWidth={1.5} /></div>
            <p>Acceso restringido. <span style={{ color: RED, cursor: "pointer" }} onClick={() => setShowLogin(true)}>Iniciar sesión como admin</span></p>
          </div>
        )}
        {view === "crm" && (user?.es_admin || user?.rol === "operador") && user?.rol !== "empacador" && (
          <Suspense fallback={
            <div style={{ ...S.section, textAlign: "center", padding: "80px 24px" }}>
              <RefreshCw size={32} color={GRAY3} className="spin" style={{ margin: "0 auto 12px" }} />
              <p style={{ color: GRAY3 }}>Cargando CRM...</p>
            </div>
          }>
            <CrmView />
          </Suspense>
        )}
        {view === "crm" && (!(user?.es_admin || user?.rol === "operador") || user?.rol === "empacador") && (
          <div style={{ ...S.section, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Lock size={48} color={GRAY3} strokeWidth={1.5} /></div>
            <p>Acceso restringido. <span style={{ color: RED, cursor: "pointer" }} onClick={() => setShowLogin(true)}>Iniciar sesión</span></p>
          </div>
        )}
        {showCart && <CartModal />}
        {showLogin && <LoginModal />}
        {showRegister && <RegisterModal />}
        {completeProfile && <CompleteProfileModal />}
        {googleMfaPaso && <GoogleMfaModal />}
        {recuperacionToken && <ResetPasswordModal />}
        {quickView && <ProductModal />}
        {!isAdmin && <PopupPromocional />}
        {!isAdmin && <FloatingCart />}
        {!isAdmin && <PanelAgregado />}
        <Toast msg={toastMsg} />
      </div>
    </AppCtx.Provider>
  );
}
