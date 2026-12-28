/**
 * Spanish (Español) extraction rules — Latin script.
 *
 * Latin-script language with its own table: a Spanish request must never be run
 * through the English rules (that produced English words from Spanish input in
 * earlier versions). Detection selects the table; extraction stays deterministic.
 */
import type { LocaleRules } from './rules';

export const es: LocaleRules = {
  code: 'es',
  label: 'Spanish',
  roles: [
    'cliente', 'clientes', 'usuario', 'usuarios', 'profesor', 'profesora',
    'estudiante', 'estudiantes', 'alumno', 'alumnos', 'administrador', 'gerente',
    'empleado', 'desarrollador', 'dueño', 'propietario', 'equipo', 'padre'
  ],
  need: /necesita|necesitan|necesito|necesitamos|requiere|requieren|debe|deben|tiene que|tienen que|quiero|queremos|hace falta|se necesita/i,
  addVerb: /añadir|añade|añadan|incluir|incluye|incorporar|incorpora/i,
  responsibilityVerbs: /gestiona|gestionan|administra|administran|actualiza|actualizan|aprueba|aprueban|envía|envían|escribe|escriben|supervisa|supervisan|mantiene|mantienen/i,
  permissionVerbs: /puede|pueden|tiene permiso|tienen permiso|está autorizado|están autorizados/i,
  budgetWords: /presupuesto|coste|costo|precio|importe|euros|euro|dólares|pesos|tarifa/i,
  paymentWords: /pago contra reembolso|pago con tarjeta|pasarela de pago|pago en línea|suscripción mensual|cuota mensual|cuota anual/i,
  hostingInBudget: /(?:alojamiento|hosting)[^.\n]*(?:presupuesto)|(?:presupuesto)[^.\n]*(?:alojamiento|hosting)/i,
  amount: /(?:₹|€|\$)\s?[\d.,\s]+|\d[\d.,\s]*\s*(?:₹|€|euros?|dólares?|pesos|mil|millones)/i,
  dates: [
    /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/,
    /\b\d{1,2}\s*(?:de\s*)?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s*(?:de\s*)?\d{4})?/i,
    /(?:fecha|plazo|entrega)[^.\n]{0,24}\d{1,2}(?:[\/.\-]\d{1,2})?(?:[\/.\-]\d{2,4})?/i
  ],
  relativeTime: /(?:en\s*)?(?:dos|tres|cuatro|cinco|seis|siete|ocho|\d+)\s*(?:semanas|días|meses)/i,
  months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  objects: [
    { re: /formulario/i, category: 'features' },
    { re: /blog|artículo|artículos/i, category: 'features' },
    { re: /perfil|perfiles|equipo/i, category: 'features' },
    { re: /horario|horarios|cita|citas/i, category: 'features' },
    { re: /inicio de sesión|iniciar sesión|contraseña|OTP/i, category: 'features' },
    { re: /búsqueda|buscar|filtro|filtrar/i, category: 'features' },
    { re: /carrito|pago|pedidos|pedido/i, category: 'features' },
    { re: /informe|panel|gráfico|métricas/i, category: 'features' },
    { re: /notificación|notificaciones|WhatsApp|correo electrónico/i, category: 'features' },
    { re: /asistencia|inasistencia/i, category: 'functional' },
    { re: /inventario|stock|existencias/i, category: 'features' },
    { re: /reserva|reservas|cita|citas/i, category: 'features' },
    { re: /chat|mensajes|mensajería/i, category: 'features' },
    { re: /cupón|descuento|reembolso|monedero/i, category: 'commercial' },
    { re: /factura|recibo/i, category: 'features' },
    { re: /aplicación móvil|aplicación|app/i, category: 'features' },
    { re: /página|pantalla/i, category: 'pages' },
    { re: /móvil|escritorio|navegador|web/i, category: 'platform' },
    { re: /React|Vue|Angular|Python|Node\.js|API|Flutter|WordPress|Firebase|MySQL|PostgreSQL/i, category: 'technology' },
    { re: /diseño|logotipo|logo|tema|marca|colores/i, category: 'design' },
    { re: /contenido|textos|fotos|imágenes|vídeo/i, category: 'content' },
    { re: /seguridad|privacidad|cifrado/i, category: 'nonfunctional' },
    { re: /velocidad|tiempo de carga|tiempo de respuesta/i, category: 'nonfunctional' },
    { re: /integración|conexión|conectar/i, category: 'integrations' }
  ],
  audience: /(?:para|dirigido a)\s+(?:los|las|el|la)?\s*(?:estudiantes|alumnos|universitarios|usuarios|clientes|pacientes|administradores|profesores)|(?:estudiantes|clientes|pacientes|administradores)[^.]*\b(?:usan|pueden|gestionan|reservan)\b|(?:lo usan|la usan|los usan)/i,
  objective: /objetivo|meta|propósito|finalidad/i,
  constraints: /solo|únicamente|limitado|obligatorio|restringido|prohibido/i,
  /* `no ` matched the tail of `teléfono` and `sin ` the tail of ordinary words;
     ASCII word boundaries keep these to whole words. */
  negation: /\bno\b|\bsin\b|\bnunca\b|no incluye|no debe|excluir|eliminar|quitar|no se necesita|no hace falta/i,
  vague: [
    { re: /moderno|moderna/i, phrase: 'moderno' },
    { re: /rápido|rápida|rápidamente/i, phrase: 'rápido' },
    { re: /fácil de usar|amigable|intuitivo/i, phrase: 'fácil de usar' },
    { re: /bonito|atractivo|elegante/i, phrase: 'bonito' },
    { re: /profesional/i, phrase: 'profesional' }
  ],
  epistemic: /quizá|quizás|tal vez|posiblemente|aproximadamente|alrededor de/i,
  optional: /opcional|si es necesario|si hace falta|alternativa/i,
  conditional: /si |cuando |después de|condición|condicional/i,
  approval: /tras la aprobación|aprobación|aprobado|approval/i,
  operational: /después de iniciar sesión|al empezar|después de actualizar|cada vez/i,
  recurring: /diario|diariamente|semanal|semanalmente|mensual|mensualmente|cada semana|cada mes/i,
  deferred: /en el futuro|más adelante|próxima fase|no ahora/i,
  proposed: /estamos pensando|en estudio|propuesto|en discusión/i,
  deliverables: /entrega|archivos finales|archivos fuente|entrega final/i,
  acceptance: /aceptación|criterios de aceptación|informe de pruebas|se considera completo/i,
  design: /diseño|logotipo|tema|guía de marca|colores/i,
  content: /contenido|textos|imágenes|fotos|vídeo/i,
  pages: /página principal|inicio|página|pantalla/i,
  platform: /móvil|escritorio|navegador|aplicación web/i,
  commercial: /pago contra reembolso|reembolso|descuento|suscripción|pasarela de pago|tarjeta/i,
  technology: /\b(?:React|Vue|Angular|Python|Node\.js|Next\.js|Flutter|WordPress|Firebase|Stripe|Shopify|API|SDK|OTP|WhatsApp|PostgreSQL|MySQL|MongoDB|AWS)\b/i,
  listIntro: /\bincluye\b|\bcon\b|\bque incluye\b|\bademás de\b|\bcomo\b/i
};
