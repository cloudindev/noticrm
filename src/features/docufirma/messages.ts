// All user-facing strings of the DocuFirma (firma electrónica) module, in Spanish.
// The app has no i18n framework: keeping them here makes a future translation a one-file job.

export const DF = {
  moduleName: "Firma electrónica",
  provider: "DocuFirma",
  tagline: "Firma electrónica avanzada con sello de tiempo cualificado, integrada en tus presupuestos.",
  notConfigured: "No configurado",
  partnerUnavailable:
    "DocuFirma todavía no tiene disponible la conexión para NotiCRM. Podrás activar la firma electrónica en cuanto esté lista; no tienes que hacer nada.",
  notConfiguredHelp:
    "La firma electrónica todavía no está disponible en este servidor (faltan las credenciales de partner de DocuFirma). Contacta con el soporte de NotiCRM.",
  adminOnly: "Solo los administradores del espacio de trabajo pueden gestionar este módulo.",
  verifyUrl: "https://docufirma.es/es/verificar",
  pricingUrl: "https://docufirma.es/es/precios",

  // Activation
  whatIs: [
    "Envía presupuestos a firmar por email (o en persona) con un clic, sin salir de NotiCRM.",
    "Firma electrónica avanzada con sello de tiempo cualificado e informe de evidencias.",
    "El PDF firmado y el informe se guardan automáticamente en el presupuesto.",
    "Cada espacio de trabajo tiene su propia cuenta DocuFirma con 5 firmas de bienvenida.",
  ],
  billingNote:
    "Pagas directamente a DocuFirma (pago seguro con Stripe): el Plan Pro es necesario para enviar y puedes comprar packs de firmas y de SMS cuando los necesites. NotiCRM no cobra ni intermedia estos pagos.",
  planProLabel: "Plan Pro",
  planProHelp: "Suscripción de DocuFirma necesaria para enviar documentos. El precio se muestra en la página de pago.",
  activate: "Activar firma electrónica",
  activating: "Activando…",
  activated: "Firma electrónica activada. Tienes 5 firmas de bienvenida.",
  emailInUseTitle: "Ese email ya tiene una cuenta de DocuFirma",
  emailInUseHelp:
    "Cada espacio de trabajo necesita su propia cuenta DocuFirma y ese email ya está registrado en DocuFirma. Indica otro email de contacto (por ejemplo, uno genérico de la empresa) para crear la cuenta.",

  // Panel
  plan: "Plan",
  planActive: "Plan Pro activo",
  planInactive: "Sin Plan Pro",
  renewsOn: (d: string) => `Se renueva el ${d}`,
  endsOn: (d: string) => `Se cancela el ${d}`,
  signatures: "Firmas disponibles",
  reserved: (n: number) => `${n} reservadas en envíos pendientes`,
  sms: "SMS disponibles",
  syncedAt: (d: string) => `Actualizado ${d}`,
  refresh: "Actualizar",
  activatePro: "Activar Plan Pro",
  buySignatures: "Comprar firmas",
  buySms: "Comprar SMS",
  billingPortal: "Facturas y tarjeta",
  autoRecharge: "Recarga automática",
  autoRechargeHelp: "Compra un pack automáticamente cuando el saldo baje del mínimo (se cobra en la tarjeta guardada en DocuFirma).",
  autoRechargeSaved: "Recarga automática guardada",
  minimum: "Mínimo",
  pack: "Pack",
  behaviour: "Al terminar la firma",
  autoAccept: "Marcar el presupuesto como aceptado cuando se firma",
  autoReject: "Marcar el presupuesto como rechazado cuando se rechaza la firma",
  deactivate: "Desactivar módulo",
  deactivateWarning:
    "Se borrará la cuenta de DocuFirma de este espacio de trabajo, con todos sus envíos y documentos en DocuFirma, y se cancelará su acceso. Descarga antes los documentos firmados que necesites. Las copias que NotiCRM ya guardó en cada presupuesto se conservan.",
  deactivateConfirmWord: "DESACTIVAR",
  deactivated: "Firma electrónica desactivada y cuenta DocuFirma eliminada",
  checkoutSuccess: "Pago completado. Actualizando tu cuenta de DocuFirma…",
  checkoutSuccessDone: "Pago completado. Tu cuenta de DocuFirma está actualizada.",
  checkoutCancel: "Has cancelado el pago. No se ha realizado ningún cargo.",
  payTitle: "Completar el pago",
  embeddedNote: "Pago seguro con Stripe, cobrado por DocuFirma. NotiCRM no ve ni guarda los datos de tu tarjeta.",
  welcome: "Incluye 5 firmas de bienvenida",

  // Send dialog
  sendToSign: "Enviar a firmar",
  sendDialogTitle: "Enviar a firmar con DocuFirma",
  signer: "Firmante",
  firstName: "Nombre",
  lastName: "Apellidos",
  email: "Email",
  phone: "Móvil (opcional)",
  phoneHint: "Formato internacional, p. ej. +34600123456",
  requireSms: "Verificar con código SMS",
  inPerson: "Firma presencial (en este dispositivo)",
  inPersonHint: "El firmante firma ahora en tu dispositivo en lugar de recibir un email.",
  message: "Mensaje",
  expiry: "Caduca en",
  days: (n: number) => (n === 1 ? "1 día" : `${n} días`),
  reminders: "Recordatorios",
  remindEvery: (n: number) => (n === 0 ? "Sin recordatorios automáticos" : `Cada ${n === 1 ? "día" : `${n} días`}`),
  contactPick: "Contacto",
  contactManual: "Otro firmante",
  defaultMessage: (name: string, number: string, issuer: string) =>
    `Hola${name ? ` ${name}` : ""}, te envío el presupuesto ${number} para tu firma.${issuer ? `\n\nUn saludo,\n${issuer}` : ""}`,
  balanceLine: (sig: number | null, sms: number | null) =>
    `Saldo: ${sig ?? "—"} firmas${sms !== null ? ` · ${sms} SMS` : ""}`,
  sending: "Enviando…",
  sent: "Presupuesto enviado a firmar",
  pendingChangesFirst: "Guarda los cambios del presupuesto antes de enviarlo a firmar.",
  activeRequestExists: "Este presupuesto ya tiene una firma en curso. Cancélala antes de enviar otra.",
  lockedWhileSigning: "El presupuesto está pendiente de firma: cancela la solicitud de firma para modificarlo.",

  // Payment-needed dialogs
  needProTitle: "Necesitas el Plan Pro de DocuFirma",
  needProBody: "Para enviar documentos a firmar, la cuenta DocuFirma de este espacio de trabajo debe tener el Plan Pro activo. Se paga directamente a DocuFirma.",
  needCreditsTitle: "No quedan firmas suficientes",
  needCreditsBody: (needed: number | null, available: number | null) =>
    needed !== null && available !== null
      ? `Este envío necesita ${needed} ${needed === 1 ? "firma" : "firmas"} y tienes ${available}. Compra un pack para continuar.`
      : "No tienes firmas suficientes para este envío. Compra un pack para continuar.",
  needSmsTitle: "No quedan SMS",
  needSmsBody: "La verificación por SMS necesita saldo de SMS. Compra un pack o envía sin verificación por SMS.",
  askAdminToPay: "Pide a un administrador del espacio de trabajo que lo active en Ajustes → Módulos → Firma electrónica.",
  goToCheckout: "Ir al pago",
  close: "Cerrar",

  // Status panel
  panelTitle: "Firma electrónica",
  verificationCode: "Código de verificación",
  verify: "Verificar",
  remind: "Recordar",
  reminded: "Recordatorio enviado a los firmantes pendientes",
  cancel: "Cancelar firma",
  cancelConfirm: "¿Cancelar la solicitud de firma? Los firmantes ya no podrán firmar y se devolverán las firmas reservadas.",
  canceled: "Solicitud de firma cancelada",
  history: "Historial",
  historyTitle: "Historial de la firma",
  historyEmpty: "Sin eventos todavía.",
  downloadSigned: "PDF firmado",
  downloadEvidence: "Informe de evidencias",
  filesPending: "Guardando el PDF firmado y el informe de evidencias…",
  filesRetry: "Recuperar documentos firmados",
  filesError: "No se pudieron guardar los documentos firmados.",
  sync: "Actualizar estado",
  synced: "Estado actualizado",
  openInPerson: "Abrir firma presencial",
  previous: "Envíos anteriores",
  sentOn: (d: string) => `Enviado el ${d}`,
  expiresOn: (d: string) => `Caduca el ${d}`,
  completedOn: (d: string) => `Firmado el ${d}`,
  declinedReason: (r: string) => `Motivo: ${r}`,
  downloadPdf: "Descargar PDF",
} as const;

export const SIGNATURE_STATUS_META: Record<string, { label: string; cls: string }> = {
  draft: { label: "Borrador de firma", cls: "bg-muted text-muted-foreground" },
  sent: { label: "Enviado a firmar", cls: "bg-[#2f6bff]/10 text-[#2f6bff]" },
  partial: { label: "Firmado parcialmente", cls: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  completed: { label: "Firmado", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" },
  declined: { label: "Firma rechazada", cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400" },
  expired: { label: "Firma caducada", cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400" },
  canceled: { label: "Firma cancelada", cls: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300" },
};

export const SIGNER_STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  sent: "Enviado",
  viewed: "Visto",
  signed: "Firmado",
  declined: "Rechazado",
};

export const EVENT_LABEL: Record<string, string> = {
  "envelope.created": "Envío creado",
  "envelope.sent": "Enviado a los firmantes",
  "envelope.viewed": "Documento abierto",
  "envelope.signed": "Firma completada por un firmante",
  "envelope.completed": "Todas las firmas completadas y selladas",
  "envelope.declined": "Firma rechazada",
  "envelope.expired": "Envío caducado",
  "envelope.canceled": "Envío cancelado",
  "envelope.reminded": "Recordatorio enviado",
  "signer.sent": "Email de firma enviado",
  "signer.viewed": "El firmante abrió el documento",
  "signer.signed": "El firmante firmó",
  "signer.declined": "El firmante rechazó firmar",
  "signer.reminded": "Recordatorio enviado al firmante",
  "signer.otp_sent": "Código SMS enviado",
  "signer.otp_verified": "Código SMS verificado",
  "document.timestamped": "Sello de tiempo cualificado aplicado",
};

export const eventLabel = (type: string) => EVENT_LABEL[type] ?? type.replace(/[._]/g, " ");

// ---------------------------------------------------------------------------
// Error codes → Spanish messages
// ---------------------------------------------------------------------------

const ERROR_MESSAGES: Record<string, string> = {
  not_configured: DF.notConfiguredHelp,
  module_disabled: "La firma electrónica no está activada en este espacio de trabajo.",
  subscription_required: "La cuenta de DocuFirma no tiene el Plan Pro activo. Actívalo para enviar documentos a firmar.",
  insufficient_credits: "No tienes firmas suficientes para este envío. Compra un pack de firmas para continuar.",
  sms_no_credits: "No te quedan SMS para la verificación por SMS. Compra un pack de SMS o envía sin SMS.",
  sms_unavailable: "La verificación por SMS no está disponible para ese número de teléfono.",
  validation_error: "Hay datos no válidos en el envío. Revisa el firmante y el mensaje.",
  no_documents: "El envío no tiene ningún documento.",
  no_signers: "Añade al menos un firmante.",
  email_in_use: "Ese email ya tiene una cuenta de DocuFirma. Usa otro email de contacto.",
  already_subscribed: "Esta cuenta ya tiene el Plan Pro activo.",
  invalid_return_url: "DocuFirma ha rechazado la dirección de vuelta (debe ser HTTPS en noticrm.com). Revisa DOCUFIRMA_RETURN_BASE_URL.",
  envelope_not_draft: "Este envío ya se ha enviado y no se puede modificar.",
  not_cancelable: "Este envío ya no se puede cancelar.",
  not_active: "Este envío ya no está pendiente de firma.",
  envelope_not_active: "Este envío ya no está pendiente de firma.",
  remind_too_soon: "Ya se envió un recordatorio hace poco. Puedes recordar como máximo una vez por hora.",
  not_your_turn: "Todavía no es el turno de este firmante.",
  payload_too_large: "El documento es demasiado grande para enviarlo.",
  invalid_document: "DocuFirma no ha podido procesar el PDF del presupuesto.",
  invalid_pack: "El pack seleccionado no existe.",
  unauthorized: "La conexión de NotiCRM con DocuFirma no es válida (clave de partner). Contacta con el soporte de NotiCRM.",
  forbidden: "DocuFirma no permite esta operación para la cuenta (plan inactivo o email sin confirmar).",
  not_found: "No se ha encontrado el recurso en DocuFirma.",
  account_not_found: "No se ha encontrado la cuenta de DocuFirma de este espacio de trabajo.",
  rate_limited: "Demasiadas peticiones a DocuFirma. Inténtalo de nuevo en unos segundos.",
  timeout: "DocuFirma está tardando demasiado en responder. Inténtalo de nuevo.",
  network_error: "No se ha podido conectar con DocuFirma. Inténtalo de nuevo.",
  server_error: "DocuFirma no está disponible en este momento. Inténtalo de nuevo en unos minutos.",
  invalid_response: "DocuFirma ha devuelto una respuesta inesperada. Inténtalo de nuevo.",
  bad_request: "La petición a DocuFirma no es válida.",
  conflict: "El estado actual no permite esta operación.",
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Field names in validation details → Spanish. */
const FIELD_LABEL: Record<string, string> = {
  email: "email",
  phone: "teléfono",
  first_name: "nombre",
  last_name: "apellidos",
  title: "título",
  message: "mensaje",
  expiry_days: "caducidad",
  reminder_days: "recordatorios",
  tax_id: "NIF",
  company_name: "razón social",
};

function validationField(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;
  const d = details as Record<string, unknown>;
  const raw = typeof d.field === "string" ? d.field : typeof d.path === "string" ? d.path : Array.isArray(d.path) ? d.path.join(".") : null;
  if (!raw) return null;
  const last = raw.split(".").pop() ?? raw;
  return FIELD_LABEL[last] ?? last;
}

/** Maps a DocuFirma error (code/status/details) to a clear Spanish message for the UI. */
export function docufirmaErrorMessage(err: { code?: string | null; status?: number | null; details?: unknown }): string {
  const code = err.code ?? "";
  if (code === "insufficient_credits") {
    const d = (err.details ?? {}) as Record<string, unknown>;
    const needed = num(d.needed);
    const available = num(d.available);
    if (needed !== null && available !== null) return DF.needCreditsBody(needed, available);
  }
  if (code === "validation_error") {
    const field = validationField(err.details);
    if (field) return `Hay un dato no válido en el envío: ${field}.`;
  }
  if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  const s = err.status ?? 0;
  if (s === 401) return ERROR_MESSAGES.unauthorized;
  if (s === 402) return ERROR_MESSAGES.insufficient_credits;
  if (s === 403) return ERROR_MESSAGES.forbidden;
  if (s === 404) return ERROR_MESSAGES.not_found;
  if (s === 409) return ERROR_MESSAGES.conflict;
  if (s === 413) return ERROR_MESSAGES.payload_too_large;
  if (s === 422) return ERROR_MESSAGES.validation_error;
  if (s === 429) return ERROR_MESSAGES.rate_limited;
  if (s >= 500) return ERROR_MESSAGES.server_error;
  return "No se ha podido completar la operación con DocuFirma.";
}
