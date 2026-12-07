import { LEAD_SOURCES, LEAD_STAGES } from "@/features/leads/constants";
import { COMPANY_STATUS, FIELDS_BY_ENTITY } from "@/features/records/fields";

// Tool definitions for the CRM assistant (JSON Schema, shared by the three providers). Pure data:
// the implementations live in tools.ts.

export type AgentTool = { name: string; description: string; parameters: Record<string, unknown> };
export type AiChange = { label: string; href: string | null };
export const DELETABLE_TYPES = ["COMPANY", "PERSON", "LEAD", "TASK", "NOTE", "DOCUMENT", "EMAIL"] as const;
export type DeletableType = (typeof DELETABLE_TYPES)[number];

/**
 * Actions the assistant can only propose: they run when the user presses the confirmation button
 * (deleting, issuing an invoice, emailing someone outside the CRM). Stored items without `kind`
 * (older messages) are deletions.
 */
export type PendingAction =
  | { kind?: "delete"; type: DeletableType; id: string; label: string }
  | { kind: "issue_invoice"; id: string; label: string }
  | { kind: "send_email"; label: string; to: string; subject: string; body: string; personId: string | null; companyId: string | null; leadId: string | null }
  | { kind: "send_document"; id: string; label: string; to: string; subject: string; body: string; attachPdf?: boolean };
/** @deprecated name kept for older imports */
export type PendingDeletion = PendingAction;

export const RECORD_TYPES = ["COMPANY", "PERSON", "LEAD"] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
export const isRecordType = (t: unknown): t is RecordType => RECORD_TYPES.includes(t as RecordType);

const str = { type: "string" } as const;
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });

const updatableFields = (t: RecordType) =>
  FIELDS_BY_ENTITY[t]
    .map((f) => `${f.key}${f.options ? ` (${f.options.map((o) => o.value).join("|")})` : ""}`)
    .join(", ");

export const AI_TOOLS: AgentTool[] = [
  {
    name: "search_crm",
    description:
      "Busca empresas, personas, oportunidades y tareas por texto (nombre, email, teléfono, empresa…). Úsalo siempre para encontrar el id de un registro antes de vincularlo, modificarlo o eliminarlo.",
    parameters: obj({ query: { ...str, description: "Texto a buscar, p. ej. «Zanotta» o «chiara@zanotta.it»" }, types: { type: "array", items: { type: "string", enum: ["COMPANY", "PERSON", "LEAD", "TASK"] } } }, ["query"]),
  },
  {
    name: "get_record",
    description: "Devuelve todos los datos de una empresa, persona u oportunidad, con sus contactos, oportunidades, notas recientes y tareas abiertas.",
    parameters: obj({ type: { type: "string", enum: RECORD_TYPES }, id: str }, ["type", "id"]),
  },
  {
    name: "list_records",
    description: "Lista empresas, personas u oportunidades con filtros opcionales. Para preguntas como «oportunidades en negociación», «empresas de Valencia», «contactos de X».",
    parameters: obj(
      {
        type: { type: "string", enum: RECORD_TYPES },
        text: { ...str, description: "Texto que debe aparecer (nombre, ciudad, sector…)" },
        stage: { type: "string", enum: LEAD_STAGES.map((s) => s.id), description: "Solo oportunidades" },
        company_id: { ...str, description: "Personas u oportunidades de esta empresa" },
        owner: { ...str, description: "«me» o el id de un miembro" },
        order: { type: "string", enum: ["recent", "value", "due"] },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
      ["type"]
    ),
  },
  {
    name: "list_tasks",
    description: "Lista tareas. Por defecto las abiertas del usuario.",
    parameters: obj({
      scope: { type: "string", enum: ["mine", "all"] },
      status: { type: "string", enum: ["open", "done", "all"] },
      due_before: { ...str, description: "YYYY-MM-DD" },
      related_id: { ...str, description: "Tareas vinculadas a este registro" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    }),
  },
  { name: "list_members", description: "Miembros del equipo (id, nombre, email) para asignar responsables o tareas.", parameters: obj({}) },
  {
    name: "create_company",
    description: "Crea una empresa.",
    parameters: obj(
      {
        name: str,
        email: str,
        phone: str,
        website: str,
        sector: str,
        city: str,
        province: str,
        country: str,
        legal_name: str,
        tax_id: str,
        status: { type: "string", enum: COMPANY_STATUS.map((s) => s.value) },
        notes: str,
      },
      ["name"]
    ),
  },
  {
    name: "create_person",
    description: "Crea un contacto (persona). Vincúlalo a su empresa con company_id si la conoces (búscala antes).",
    parameters: obj({ first_name: str, last_name: str, email: str, phone: str, job_title: str, city: str, company_id: str, notes: str }, ["first_name"]),
  },
  {
    name: "create_opportunity",
    description: "Crea una oportunidad de venta.",
    parameters: obj(
      {
        name: str,
        company_id: str,
        person_id: str,
        value: { type: "number", description: "Importe en euros" },
        stage: { type: "string", enum: LEAD_STAGES.map((s) => s.id) },
        due_date: { ...str, description: "Cierre previsto, YYYY-MM-DD" },
        source: { type: "string", enum: LEAD_SOURCES },
        notes: str,
      },
      ["name"]
    ),
  },
  {
    name: "create_task",
    description:
      "Crea una tarea (llamada, reunión, recordatorio…). La fecha es solo el día; si el usuario da una hora o modalidad, inclúyela en el título o la descripción. Por defecto se asigna al usuario.",
    parameters: obj(
      {
        title: str,
        due_date: { ...str, description: "YYYY-MM-DD" },
        description: str,
        assignee_id: str,
        related_type: { type: "string", enum: RECORD_TYPES },
        related_id: str,
      },
      ["title"]
    ),
  },
  {
    name: "add_note",
    description: "Añade una nota a una empresa, persona u oportunidad.",
    parameters: obj({ type: { type: "string", enum: RECORD_TYPES }, id: str, content: str }, ["type", "id", "content"]),
  },
  {
    name: "update_record",
    description:
      `Modifica campos de una empresa, persona u oportunidad. Fechas YYYY-MM-DD, importes en número, null para vaciar. Cambiar la fase de una oportunidad es status. ` +
      `Campos de COMPANY: ${updatableFields("COMPANY")}. Campos de PERSON: ${updatableFields("PERSON")}. Campos de LEAD: ${updatableFields("LEAD")}.`,
    parameters: obj(
      {
        type: { type: "string", enum: RECORD_TYPES },
        id: str,
        fields: { type: "object", description: "Pares campo → nuevo valor", additionalProperties: true },
      },
      ["type", "id", "fields"]
    ),
  },
  {
    name: "update_task",
    description: "Modifica una tarea: título, fecha, responsable, o la marca como completada / pendiente.",
    parameters: obj({ id: str, title: str, due_date: { ...str, description: "YYYY-MM-DD, o vacío para quitarla" }, assignee_id: str, completed: { type: "boolean" } }, ["id"]),
  },
  {
    name: "delete_records",
    description:
      "Prepara la eliminación de uno o varios registros (empresas, personas, oportunidades, tareas, notas, facturas o presupuestos en borrador (DOCUMENT) o emails registrados (EMAIL)). NO los borra: el usuario verá un botón para confirmarlo una sola vez. Después de llamarla, di en una frase qué se va a eliminar y que lo confirme con el botón.",
    parameters: obj(
      {
        items: {
          type: "array",
          minItems: 1,
          maxItems: 50,
          items: obj({ type: { type: "string", enum: DELETABLE_TYPES }, id: str }, ["type", "id"]),
        },
      },
      ["items"]
    ),
  },
];

const DOC_KINDS = ["INVOICE", "QUOTE"] as const;
const lineSchema = obj(
  {
    description: str,
    quantity: { type: "number" },
    unit_price: { type: "number", description: "Precio unitario sin IVA, en euros" },
    discount_pct: { type: "number", description: "0-100" },
    vat_rate: { type: "number", enum: [21, 10, 4, 0], description: "IVA %. Si no se indica, el del ajuste por defecto" },
  },
  ["description", "quantity", "unit_price"]
);
const docFields = {
  company_id: { ...str, description: "Cliente (empresa del CRM): rellena los datos fiscales del cliente desde la empresa" },
  lead_id: { ...str, description: "Oportunidad relacionada" },
  title: str,
  notes: { ...str, description: "Observaciones visibles en el documento" },
  lines: { type: "array", items: lineSchema, maxItems: 200 },
  irpf_rate: { type: "number", enum: [0, 7, 15, 19] },
  due_date: { ...str, description: "Vencimiento (facturas), YYYY-MM-DD" },
  valid_until: { ...str, description: "Validez (presupuestos), YYYY-MM-DD" },
  client_email: { ...str, description: "Email del cliente en el documento" },
};

/** Billing (Facturación module) and email tools. */
export const BILLING_TOOLS: AgentTool[] = [
  {
    name: "list_documents",
    description:
      "Lista facturas y presupuestos con filtros: tipo, estado, cliente, oportunidad, fechas de emisión, pendientes de cobro o vencidas. Facturas: DRAFT (borrador), ISSUED (emitida), PAID (cobrada), CANCELLED. Presupuestos: DRAFT, SENT (enviado), ACCEPTED, REJECTED, INVOICED (facturado).",
    parameters: obj({
      kind: { type: "string", enum: DOC_KINDS },
      status: str,
      company_id: str,
      lead_id: str,
      text: { ...str, description: "Número, cliente o título" },
      issued_from: { ...str, description: "YYYY-MM-DD" },
      issued_to: { ...str, description: "YYYY-MM-DD" },
      unpaid: { type: "boolean", description: "Solo facturas emitidas con importe pendiente" },
      overdue: { type: "boolean", description: "Solo facturas vencidas sin cobrar" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    }),
  },
  {
    name: "get_document",
    description: "Devuelve una factura o presupuesto completo: cliente, líneas, totales, cobros, estado, firma.",
    parameters: obj({ id: str }, ["id"]),
  },
  {
    name: "create_document",
    description:
      "Crea una factura (en borrador, sin número hasta emitirla) o un presupuesto (numerado al crearlo). Pasa company_id para que los datos fiscales del cliente se copien de la empresa.",
    parameters: obj({ kind: { type: "string", enum: DOC_KINDS }, ...docFields }, ["kind", "lines"]),
  },
  {
    name: "update_document",
    description:
      "Modifica una factura en borrador o un presupuesto no aceptado. Solo cambia lo que pases; si pasas lines, sustituyen a todas las líneas actuales.",
    parameters: obj({ id: str, ...docFields }, ["id"]),
  },
  {
    name: "set_quote_status",
    description: "Marca un presupuesto como borrador, enviado, aceptado o rechazado.",
    parameters: obj({ id: str, status: { type: "string", enum: ["DRAFT", "SENT", "ACCEPTED", "REJECTED"] } }, ["id", "status"]),
  },
  {
    name: "convert_quote_to_invoice",
    description: "Crea una factura en borrador a partir de un presupuesto (que queda como facturado).",
    parameters: obj({ id: str }, ["id"]),
  },
  {
    name: "register_payment",
    description: "Registra un cobro (total o parcial) en una factura emitida.",
    parameters: obj({ id: str, amount: { type: "number" }, date: { ...str, description: "YYYY-MM-DD, por defecto hoy" }, method: str, notes: str }, ["id", "amount"]),
  },
  {
    name: "issue_invoice",
    description:
      "Prepara la emisión de una factura en borrador (le asigna número definitivo y ya no se podrá modificar). NO la emite: el usuario la confirma con un botón. Di en una frase qué factura se emitirá.",
    parameters: obj({ id: str }, ["id"]),
  },
  {
    name: "send_document_email",
    description:
      "Prepara el envío por email de una factura emitida o un presupuesto al cliente (queda marcado como enviado). NO lo envía: el usuario lo revisa y confirma con un botón. Redacta asunto y mensaje completos. attach_pdf adjunta el PDF del documento: ponlo a true SOLO si el usuario pide adjuntarlo.",
    parameters: obj(
      { id: str, to: str, subject: str, body: str, attach_pdf: { type: "boolean", description: "Adjuntar el PDF (solo si el usuario lo pide)" } },
      ["id", "to", "subject", "body"]
    ),
  },
  {
    name: "list_emails",
    description: "Lista emails enviados o registrados en el CRM, por contacto, empresa, oportunidad o texto.",
    parameters: obj({ person_id: str, company_id: str, lead_id: str, text: str, limit: { type: "integer", minimum: 1, maximum: 50 } }),
  },
  { name: "get_email", description: "Devuelve un email completo (cuerpo incluido).", parameters: obj({ id: str }, ["id"]) },
  {
    name: "send_email",
    description:
      "Prepara un email a un contacto o cliente. NO lo envía: el usuario verá el borrador y lo confirma con un botón. Redacta asunto y mensaje completos y vincúlalo a la persona, empresa u oportunidad si las conoces.",
    parameters: obj({ to: str, subject: str, body: str, person_id: str, company_id: str, lead_id: str }, ["to", "subject", "body"]),
  },
  {
    name: "log_email",
    description: "Registra en el CRM un email ya enviado o recibido fuera de NotiCRM (no envía nada).",
    parameters: obj(
      { direction: { type: "string", enum: ["OUTBOUND", "INBOUND"] }, to: { ...str, description: "El otro interlocutor (destinatario o remitente)" }, subject: str, body: str, person_id: str, company_id: str, lead_id: str },
      ["direction", "to", "subject", "body"]
    ),
  },
];
