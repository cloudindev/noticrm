import { LEAD_SOURCES, LEAD_STAGES } from "@/features/leads/constants";
import { COMPANY_STATUS, FIELDS_BY_ENTITY } from "@/features/records/fields";

// Tool definitions for the CRM assistant (JSON Schema, shared by the three providers). Pure data:
// the implementations live in tools.ts.

export type AgentTool = { name: string; description: string; parameters: Record<string, unknown> };
export type AiChange = { label: string; href: string | null };
export type PendingDeletion = { type: "COMPANY" | "PERSON" | "LEAD" | "TASK" | "NOTE"; id: string; label: string };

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
      "Prepara la eliminación de uno o varios registros (empresas, personas, oportunidades, tareas o notas). NO los borra: el usuario verá un botón para confirmarlo una sola vez. Después de llamarla, di en una frase qué se va a eliminar y que lo confirme con el botón.",
    parameters: obj(
      {
        items: {
          type: "array",
          minItems: 1,
          maxItems: 50,
          items: obj({ type: { type: "string", enum: ["COMPANY", "PERSON", "LEAD", "TASK", "NOTE"] }, id: str }, ["type", "id"]),
        },
      },
      ["items"]
    ),
  },
];

