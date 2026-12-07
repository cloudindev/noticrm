// Attribute definitions shared by the record UI (inline editing) and the
// server (validation/coercion). Only fields listed here can be edited inline.
import { LEAD_SOURCES, LEAD_STAGES } from "@/features/leads/constants";

export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "url"
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "select"
  | "country"
  | "province"
  | "company"
  | "person"
  | "user";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  /** `color`: Tailwind bg class of the option's dot (lead stages), shown like the table's chip. */
  options?: { value: string; label: string; color?: string }[];
  required?: boolean;
  group?: string;
  placeholder?: string;
};

const opts = (values: string[]) => values.map((v) => ({ value: v, label: v }));

export const COMPANY_STATUS = [
  { value: "ACTIVE", label: "Activa" },
  { value: "PROSPECT", label: "Prospecto" },
  { value: "CUSTOMER", label: "Cliente" },
  { value: "PARTNER", label: "Partner" },
  { value: "INACTIVE", label: "Inactiva" },
];

export const COMPANY_FIELDS: FieldDef[] = [
  { key: "name", label: "Nombre", type: "text", required: true, group: "Registro" },
  { key: "status", label: "Estado", type: "select", options: COMPANY_STATUS, group: "Registro" },
  { key: "ownerId", label: "Responsable", type: "user", group: "Registro" },
  { key: "website", label: "Web", type: "url", group: "Registro", placeholder: "empresa.com" },
  { key: "email", label: "Email", type: "email", group: "Registro" },
  { key: "phone", label: "Teléfono", type: "phone", group: "Registro" },
  { key: "sector", label: "Sector", type: "text", group: "Negocio" },
  {
    key: "companyType",
    label: "Forma jurídica",
    type: "select",
    options: opts(["Autónomo", "SL", "SA", "SLU", "Cooperativa", "Asociación", "Otro"]),
    group: "Negocio",
  },
  {
    key: "employeeCount",
    label: "Empleados",
    type: "select",
    options: opts(["1", "2-10", "11-50", "51-200", "201-500", "501-1000", "1000+"]),
    group: "Negocio",
  },
  {
    key: "revenueRange",
    label: "Facturación",
    type: "select",
    options: opts(["< 100K €", "100K-500K €", "500K-1M €", "1M-10M €", "10M-50M €", "> 50M €"]),
    group: "Negocio",
  },
  { key: "foundationYear", label: "Año fundación", type: "number", group: "Negocio" },
  { key: "legalName", label: "Razón social", type: "text", group: "Fiscal" },
  { key: "taxId", label: "CIF / NIF", type: "text", group: "Fiscal" },
  { key: "address", label: "Dirección", type: "text", group: "Dirección" },
  { key: "addressCity", label: "Ciudad", type: "text", group: "Dirección" },
  // Province: a dropdown of the country's provinces (lib/geo), free text for other countries.
  { key: "addressProvince", label: "Provincia", type: "province", group: "Dirección" },
  { key: "addressZip", label: "C.P.", type: "text", group: "Dirección" },
  { key: "addressCountry", label: "País", type: "country", group: "Dirección" },
  { key: "iban", label: "IBAN", type: "text", group: "Banco" },
  { key: "bankName", label: "Banco", type: "text", group: "Banco" },
  { key: "bankOwner", label: "Titular", type: "text", group: "Banco" },
  { key: "notes", label: "Descripción", type: "textarea", group: "Descripción" },
];

export const PERSON_FIELDS: FieldDef[] = [
  { key: "name", label: "Nombre", type: "text", required: true, group: "Registro" },
  { key: "lastName", label: "Apellidos", type: "text", group: "Registro" },
  { key: "jobTitle", label: "Cargo", type: "text", group: "Registro" },
  { key: "companyId", label: "Empresa", type: "company", group: "Registro" },
  { key: "ownerId", label: "Responsable", type: "user", group: "Registro" },
  { key: "email", label: "Email", type: "email", group: "Contacto" },
  { key: "phone", label: "Teléfono", type: "phone", group: "Contacto" },
  { key: "linkedinUrl", label: "LinkedIn", type: "url", group: "Contacto" },
  { key: "city", label: "Ciudad", type: "text", group: "Contacto" },
  { key: "notes", label: "Descripción", type: "textarea", group: "Descripción" },
];

export const LEAD_FIELDS: FieldDef[] = [
  { key: "name", label: "Nombre", type: "text", required: true, group: "Registro" },
  {
    key: "status",
    label: "Fase",
    type: "select",
    options: LEAD_STAGES.map((s) => ({ value: s.id, label: s.label, color: s.color })),
    group: "Registro",
  },
  { key: "value", label: "Valor", type: "currency", group: "Registro" },
  { key: "probability", label: "Probabilidad", type: "percent", group: "Registro" },
  { key: "dueDate", label: "Cierre previsto", type: "date", group: "Registro" },
  { key: "source", label: "Origen", type: "select", options: opts(LEAD_SOURCES), group: "Registro" },
  { key: "ownerId", label: "Responsable", type: "user", group: "Registro" },
  { key: "companyId", label: "Empresa", type: "company", group: "Relaciones" },
  { key: "personId", label: "Contacto principal", type: "person", group: "Relaciones" },
  { key: "lostReason", label: "Motivo de pérdida", type: "text", group: "Cierre" },
  { key: "notes", label: "Descripción", type: "textarea", group: "Descripción" },
];

export const FIELDS_BY_ENTITY = {
  COMPANY: COMPANY_FIELDS,
  PERSON: PERSON_FIELDS,
  LEAD: LEAD_FIELDS,
} as const;
