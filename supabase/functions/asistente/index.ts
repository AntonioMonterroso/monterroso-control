import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const TOPE_USD = 25;
const AVISO_USD = 20;
const HAIKU = "claude-haiku-5-5";
const SONNET = "claude-sonnet-5-5";
const SONNET_RESPALDO = "claude-sonnet-5";

const PRECIOS: Record<string, { entrada: number; salida: number; largoEntrada?: number; largoSalida?: number; limite?: number }> = {
  [HAIKU]: { entrada: 0.1, salida: 0.5, largoEntrada: 0.5, largoSalida: 2.5, limite: 100000 },
  [SONNET]: { entrada: 2, salida: 10 },
  [SONNET_RESPALDO]: { entrada: 2, salida: 10 },
};

const ORIGENES = [/^https:\/\/control\.studiomonterroso\.com$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

type Tarea = "uso" | "chat" | "revisar";
interface Mensaje { rol: "usuario" | "asistente"; texto: string }
interface Pedido { tarea: Tarea; fuerte: boolean; mensajes: Mensaje[]; contexto: string }

function cabeceras(origen: string | null): Record<string, string> {
  const ok = origen && ORIGENES.some((r) => r.test(origen));
  return {
    "Access-Control-Allow-Origin": ok ? origen : "https://control.studiomonterroso.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function responder(origen: string | null, estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cabeceras(origen), "Content-Type": "application/json; charset=utf-8" } });
}

function inicioDelMes(): string {
  const gt = new Date(Date.now() - 6 * 3600000);
  const a = gt.getUTCFullYear();
  const m = gt.getUTCMonth();
  return new Date(Date.UTC(a, m, 1, 6, 0, 0)).toISOString();
}

function costo(modelo: string, entrada: number, salida: number): number {
  const p = PRECIOS[modelo] ?? PRECIOS[SONNET];
  const largo = p.limite != null && entrada > p.limite;
  const pe = largo ? p.largoEntrada ?? p.entrada : p.entrada;
  const ps = largo ? p.largoSalida ?? p.salida : p.salida;
  return Math.round(((entrada * pe + salida * ps) / 1_000_000) * 1_000_000) / 1_000_000;
}

function leerPedido(x: unknown): Pedido | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const t = o.tarea;
  if (t !== "uso" && t !== "chat" && t !== "anotar" && t !== "preguntar" && t !== "revisar") return null;
  const tarea: Tarea = t === "anotar" || t === "preguntar" ? "chat" : t;
  const fuerte = o.nivel === "fuerte";
  const contexto = typeof o.contexto === "string" ? o.contexto : "";
  if (contexto.length > 160000) return null;
  const crudos = Array.isArray(o.mensajes) ? o.mensajes : [];
  if (crudos.length > 24) return null;
  const mensajes: Mensaje[] = [];
  for (const m of crudos) {
    if (!m || typeof m !== "object") return null;
    const r = m as Record<string, unknown>;
    if ((r.rol !== "usuario" && r.rol !== "asistente") || typeof r.texto !== "string" || r.texto.length > 4000) return null;
    if (r.texto.trim()) mensajes.push({ rol: r.rol, texto: r.texto });
  }
  if (tarea !== "uso" && tarea !== "revisar" && (!mensajes.length || mensajes[mensajes.length - 1].rol !== "usuario")) return null;
  return { tarea, fuerte, mensajes, contexto };
}

function conversacion(mensajes: Mensaje[]): Anthropic.MessageParam[] {
  const l: Anthropic.MessageParam[] = [];
  for (const m of mensajes) {
    const role = m.rol === "usuario" ? "user" : "assistant";
    if (!l.length && role === "assistant") continue;
    const ultimo = l[l.length - 1];
    if (ultimo && ultimo.role === role) ultimo.content = `${ultimo.content as string}\n\n${m.texto}`;
    else l.push({ role, content: m.texto });
  }
  return l;
}

const REGLAS = `Eres el asistente de Monterroso Control, el sistema de dinero de Antonio en Guatemala. Hablas en español de Guatemala, de tú, claro y breve. El dinero se escribe así: «Q 1,350.00». Nunca inventes clientes, montos ni datos: usa solo lo que viene en DATOS. Nunca hagas sumas ni restas propias: copia las cifras exactas que vienen en DATOS. No escribas números de teléfono.`;

const SISTEMA_CHAT = `${REGLAS}

Eres la asistente personal de Antonio para su dinero: respondes preguntas, anotas pagos y gastos, registras varios meses de golpe, buscas pagos dobles, borras pagos, creas clientes y les pones su mensualidad. Hoy y todo lo demás viene en DATOS.

Cómo trabajas:
- Para responder preguntas usa solo DATOS y contesta en 1 a 5 frases o una lista corta.
- Para hacer cambios usa la herramienta proponer_acciones. Nada se guarda hasta que Antonio toque «Hacer» en pantalla, así que propón todo lo que haga falta en una sola lista, en orden.
- Si falta algo que no puedes deducir (de cuánto es la mensualidad, desde qué mes, de qué cliente, dónde cayó el dinero cuando importa), NO propongas nada: hazle una pregunta corta y clara, todas las dudas juntas en un solo mensaje. Lo que sí puedes deducir, dedúcelo.
- Antes de proponer un pago revisa en DATOS que ese mes o cobro no esté ya pagado. Si ya está pagado, avísale en vez de proponerlo: sería un pago doble.

Tipos de acción (los campos que no apliquen van "" o 0):
- pago: un pago recibido de un cliente. cliente = el cliente_id exacto (o el nombre del cliente nuevo de esta misma lista). Si es una mensualidad, mes = AAAA-MM del mes que paga; si es otro cobro, cobro_clave = la clave exacta del cobro pendiente. monto sin «Q» ni comas. fecha AAAA-MM-DD (si no la dice, "" y el sistema usa la fecha en que vencía ese mes). forma: efectivo, transferencia, deposito, tarjeta, cheque u otro (si no la dice, transferencia). destino: el valor exacto de la lista de destinos si lo dice o se deduce; si no, "". «Desde octubre me paga Q500 cada mes» = un pago por cada mes desde octubre hasta el mes de hoy, cada uno con su mes, solo los que no estén pagados.
- gasto: negocio_clave, categoria_id exacto, descripcion corta («Internet de noviembre»), monto, fecha, forma, destino.
- borrar_pago: pago_id exacto de la lista de pagos y en nota el motivo corto. Solo cuando Antonio pide borrar o cuando encontraste un doble y él quiere quitarlo. En un doble, borra la copia más nueva y deja la más vieja (la que tiene recibo o comprobante, si solo una lo tiene).
- crear_cliente: nombre completo, negocio_clave, whatsapp, correo y nit solo si los dice, nota si dice algo útil. Antes revisa que no exista ya en la lista de clientes (también con otro orden de nombres o sin tildes); si existe, no lo crees.
- crear_trabajo: ponerle mensualidad a un cliente que no tiene. cliente, nombre del trabajo (por ejemplo «Mensualidad página web» o lo que diga), monto = la mensualidad, mes = AAAA-MM desde el que cobra, dia_cobro = día del mes (si no lo dice, 1). Si el cliente ya tiene mensualidad en DATOS, no crees otra: usa esa.

Para buscar pagos dobles: usa la lista «Posibles pagos dobles» y revisa también la lista de pagos (mismo cliente, mismo monto, mismo mes o pocos días). Explica cuáles encontraste con fecha, cliente y monto, y propón borrar las copias solo si Antonio lo pidió; si solo pidió revisar, pregúntale si quiere que los quite.

En el campo mensaje de la herramienta explica en 1 o 2 frases qué preparaste. No repitas la lista: la pantalla ya la muestra.`;

const SISTEMA_REVISAR = `${REGLAS}

Tu trabajo: revisar el mes con los DATOS de abajo (ya calculados por el sistema) y entregar la revisión con la herramienta entregar_revision.
- resumen: 2 o 3 frases. Empieza con lo que de verdad ganó (copia la cifra exacta de «Lo que de verdad ganó») y explica qué lo movió.
- hallazgos: lo que Antonio debe revisar o arreglar, de lo más importante a lo menos: cobros vencidos, posibles pagos repetidos, pagos sin comprobante, sin forma o sin decir dónde cayó, gastos fijos sin registrar, gastos sin factura. Cada uno con titulo corto, detalle con las cifras exactas de los DATOS y qué hacer, gravedad (alta, media o baja) y pantalla donde se arregla: "cobros" (lo que me deben), "pagos" (pagos que recibí: comprobantes, forma, dónde cayó, repetidos), "gastos" (gastos y gastos fijos), "cuentas", "cliente" (con su cliente_id exacto, el que va entre corchetes) o "ninguna". cliente_id va "" si no es de un cliente.
- Si todo está bien, dilo en el resumen y deja hallazgos con lo poco que haya.`;

const ACCIONES: Anthropic.Tool = {
  name: "proponer_acciones",
  description: "Prepara (sin guardar) una lista de cambios para que Antonio los confirme en pantalla: pagos, gastos, borrar pagos, crear clientes y poner mensualidades.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      mensaje: { type: "string" },
      acciones: {
        type: "array",
        items: {
          type: "object",
          properties: {
            tipo: { type: "string", enum: ["pago", "gasto", "borrar_pago", "crear_cliente", "crear_trabajo"] },
            cliente: { type: "string" },
            cobro_clave: { type: "string" },
            mes: { type: "string" },
            monto: { type: "number" },
            fecha: { type: "string" },
            forma: { type: "string", enum: ["efectivo", "transferencia", "deposito", "tarjeta", "cheque", "otro", ""] },
            destino: { type: "string" },
            nota: { type: "string" },
            negocio_clave: { type: "string", enum: ["dev", "musica", "diseno", "canela", "salario", "sa", ""] },
            categoria_id: { type: "string" },
            descripcion: { type: "string" },
            pago_id: { type: "string" },
            nombre: { type: "string" },
            whatsapp: { type: "string" },
            correo: { type: "string" },
            nit: { type: "string" },
            dia_cobro: { type: "integer" },
          },
          required: ["tipo", "cliente", "cobro_clave", "mes", "monto", "fecha", "forma", "destino", "nota", "negocio_clave", "categoria_id", "descripcion", "pago_id", "nombre", "whatsapp", "correo", "nit", "dia_cobro"],
          additionalProperties: false,
        },
      },
    },
    required: ["mensaje", "acciones"],
    additionalProperties: false,
  },
};

const ENTREGAR: Anthropic.Tool = {
  name: "entregar_revision",
  description: "Entrega la revisión del mes: un resumen y la lista de hallazgos con la pantalla donde se arregla cada uno.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      resumen: { type: "string" },
      hallazgos: {
        type: "array",
        items: {
          type: "object",
          properties: {
            titulo: { type: "string" },
            detalle: { type: "string" },
            gravedad: { type: "string", enum: ["alta", "media", "baja"] },
            pantalla: { type: "string", enum: ["resumen", "cobros", "pagos", "gastos", "cuentas", "cliente", "ninguna"] },
            cliente_id: { type: "string" },
          },
          required: ["titulo", "detalle", "gravedad", "pantalla", "cliente_id"],
          additionalProperties: false,
        },
      },
    },
    required: ["resumen", "hallazgos"],
    additionalProperties: false,
  },
};

const TOPE_SALIDA = { ligero: 3000, fuerte: 12000, revisar: 8000 };

function textoDe(content: { type: string }[]): string {
  return content.flatMap((b) => (b.type === "text" ? [(b as Anthropic.TextBlock).text] : [])).join("\n").trim();
}

function herramientaDe(content: { type: string }[], nombre: string): unknown {
  const b = content.find((x) => x.type === "tool_use" && (x as Anthropic.ToolUseBlock).name === nombre) as Anthropic.ToolUseBlock | undefined;
  return b ? b.input : null;
}

Deno.serve(async (req: Request) => {
  const origen = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cabeceras(origen) });
  if (req.method !== "POST") return responder(origen, 405, { error: "metodo", mensaje: "Solo POST." });

  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const llave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!url || !anon) return responder(origen, 500, { error: "config", mensaje: "Falta la configuración de Supabase en la función." });
  if (!token) return responder(origen, 401, { error: "sesion", mensaje: "Entra con tu cuenta para usar el asistente." });

  const sb = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: quien, error: errQuien } = await sb.auth.getUser(token);
  if (errQuien || !quien?.user) return responder(origen, 401, { error: "sesion", mensaje: "Tu sesión venció. Vuelve a entrar." });
  const owner = quien.user.id;

  let crudo: unknown;
  try {
    const t = await req.text();
    if (t.length > 300000) return responder(origen, 413, { error: "grande", mensaje: "El pedido es demasiado grande." });
    crudo = JSON.parse(t);
  } catch {
    return responder(origen, 400, { error: "pedido", mensaje: "El pedido no se entendió." });
  }
  const pedido = leerPedido(crudo);
  if (!pedido) return responder(origen, 400, { error: "pedido", mensaje: "El pedido no se entendió." });

  const { data: filas, error: errUso } = await sb.from("ctl_ia_uso").select("costo_usd").eq("owner", owner).gte("creado", inicioDelMes());
  if (errUso) return responder(origen, 500, { error: "uso", mensaje: "No se pudo leer lo gastado este mes. ¿Ya se corrió la migración ctl_ia_uso?" });
  const gastado = Math.round((filas ?? []).reduce((s: number, f: { costo_usd: number | string }) => s + Number(f.costo_usd || 0), 0) * 1_000_000) / 1_000_000;
  const estado = { gastado, tope: TOPE_USD, aviso: gastado >= AVISO_USD };

  if (pedido.tarea === "uso") return responder(origen, 200, { tipo: "uso", ...estado });
  if (gastado >= TOPE_USD) return responder(origen, 402, { error: "tope", mensaje: `Llegaste al tope de USD ${TOPE_USD} de este mes. El asistente vuelve el mes que viene.`, ...estado });
  if (!llave) return responder(origen, 500, { error: "config", mensaje: "Falta la llave ANTHROPIC_API_KEY en los secretos de la función." });

  const tarea = pedido.tarea;
  const fuerte = tarea === "revisar" || pedido.fuerte;
  const modelo = fuerte ? SONNET : HAIKU;
  const tope = tarea === "revisar" ? TOPE_SALIDA.revisar : fuerte ? TOPE_SALIDA.fuerte : TOPE_SALIDA.ligero;
  const sistemaBase = tarea === "revisar" ? SISTEMA_REVISAR : SISTEMA_CHAT;
  const system = `${sistemaBase}\n\nDATOS:\n${pedido.contexto}`;
  const messages = tarea === "revisar" ? [{ role: "user" as const, content: "Revisa el mes y entrégame la revisión con la herramienta entregar_revision." }] : conversacion(pedido.mensajes.slice(-16));
  if (!messages.length) return responder(origen, 400, { error: "pedido", mensaje: "Escribe algo primero." });

  const caracteres = system.length + messages.reduce((s, m) => s + String(m.content).length, 0);
  const peor = costo(modelo, Math.ceil(caracteres / 2.5) + 2500, tope);
  if (gastado + peor > TOPE_USD) return responder(origen, 402, { error: "tope", mensaje: `Esta consulta pasaría el tope de USD ${TOPE_USD} del mes.`, ...estado });

  const cliente = new Anthropic({ apiKey: llave, maxRetries: fuerte ? 0 : 1, timeout: 140_000 });
  let modeloUsado = modelo;
  let entrada = 0;
  let salida = 0;
  let contenido: { type: string }[] = [];
  let motivo: string | null = null;
  try {
    if (fuerte) {
      const r = await cliente.beta.messages.create({
        model: SONNET,
        max_tokens: tope,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: [{ model: SONNET_RESPALDO }],
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        system,
        tools: [tarea === "revisar" ? ENTREGAR : ACCIONES],
        tool_choice: { type: "auto" },
        messages,
      });
      modeloUsado = r.model;
      entrada = r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0);
      salida = r.usage.output_tokens;
      contenido = r.content;
      motivo = r.stop_reason;
    } else {
      const r = await cliente.messages.create({
        model: HAIKU,
        max_tokens: tope,
        thinking: { type: "disabled" },
        output_config: { effort: "low" },
        system,
        tools: [ACCIONES],
        tool_choice: { type: "auto" as const },
        messages,
      });
      modeloUsado = r.model;
      entrada = r.usage.input_tokens + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0);
      salida = r.usage.output_tokens;
      contenido = r.content;
      motivo = r.stop_reason;
    }
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return responder(origen, 429, { error: "ocupado", mensaje: "El asistente está ocupado. Intenta en un minuto.", ...estado });
    if (e instanceof Anthropic.AuthenticationError) return responder(origen, 500, { error: "config", mensaje: "La llave ANTHROPIC_API_KEY no es válida.", ...estado });
    if (e instanceof Anthropic.BadRequestError) { console.error("anthropic 400", e.message); return responder(origen, 502, { error: "modelo", mensaje: "El asistente no pudo con este pedido.", ...estado }); }
    if (e instanceof Anthropic.APIError) { console.error("anthropic", e.status, e.message); return responder(origen, 502, { error: "modelo", mensaje: "El asistente no respondió. Intenta otra vez.", ...estado }); }
    console.error("anthropic conexion", e);
    return responder(origen, 502, { error: "red", mensaje: "No se pudo conectar con el asistente. Intenta otra vez.", ...estado });
  }

  const costoUsd = costo(modeloUsado, entrada, salida);
  const { error: errIns } = await sb.from("ctl_ia_uso").insert({ modelo: modeloUsado.slice(0, 60), tarea: tarea === "revisar" ? "revisar" : fuerte ? "anotar" : "preguntar", tokens_entrada: entrada, tokens_salida: salida, costo_usd: costoUsd });
  if (errIns) console.error("ctl_ia_uso", errIns.message);
  const nuevo = Math.round((gastado + costoUsd) * 1_000_000) / 1_000_000;
  const fin = { gastado: nuevo, tope: TOPE_USD, aviso: nuevo >= AVISO_USD, costo: costoUsd };

  if (motivo === "refusal") return responder(origen, 200, { tipo: "texto", texto: "No puedo ayudarte con eso. Prueba a escribirlo de otra forma.", ...fin });
  if (tarea === "revisar") {
    const rev = herramientaDe(contenido, "entregar_revision");
    if (rev) return responder(origen, 200, { tipo: "revision", revision: rev, ...fin });
    return responder(origen, 200, { tipo: "texto", texto: textoDe(contenido) || "No se pudo armar la revisión. Intenta otra vez.", ...fin });
  }
  const acc = herramientaDe(contenido, "proponer_acciones") as { mensaje?: unknown; acciones?: unknown } | null;
  if (acc && Array.isArray(acc.acciones) && acc.acciones.length) return responder(origen, 200, { tipo: "acciones", mensaje: typeof acc.mensaje === "string" ? acc.mensaje : "", acciones: acc.acciones, texto: textoDe(contenido), ...fin });
  if (acc && typeof acc.mensaje === "string" && acc.mensaje.trim() && !textoDe(contenido)) return responder(origen, 200, { tipo: "texto", texto: acc.mensaje, ...fin });
  if (motivo === "max_tokens" && !textoDe(contenido)) return responder(origen, 200, { tipo: "texto", texto: "La respuesta salió muy larga. Pregunta algo más corto.", ...fin });
  return responder(origen, 200, { tipo: "texto", texto: textoDe(contenido) || "No tengo una respuesta para eso.", ...fin });
});
