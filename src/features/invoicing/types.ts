// Shared (client-safe) shapes for the invoicing module.

export type LineInput = {
  description: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  vatRate: number;
};

export type ClientInput = {
  name: string;
  taxId: string;
  address: string;
  zip: string;
  city: string;
  province: string;
  country: string;
  email: string;
};

export type CoverInput = {
  showCover: boolean;
  title: string;
  subtitle: string;
  imageUrl: string;
  color: string;
  intro: string;
};

export type DocInput = {
  companyId: string | null;
  leadId: string | null;
  client: ClientInput;
  title: string;
  notes: string;
  internalNotes: string;
  terms: string;
  paymentMethod: string;
  irpfRate: number;
  dueDate: string | null; // yyyy-mm-dd (invoices; empty = from settings on issue)
  validUntil: string | null; // yyyy-mm-dd (quotes)
  rectificationReason: string;
  cover: CoverInput;
  lines: LineInput[];
};

export type PaymentDTO = { id: string; amount: number; date: string; method: string | null; notes: string | null };

export type DocDTO = {
  id: string;
  kind: "INVOICE" | "QUOTE";
  type: "ORDINARY" | "RECTIFYING";
  status: string;
  series: string;
  fullNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  validUntil: string | null;
  sentAt: string | null;
  companyId: string | null;
  leadId: string | null;
  rectifies: { id: string; fullNumber: string | null; issueDate: string | null } | null;
  rectifiedBy: { id: string; fullNumber: string | null; status: string; total: number }[];
  sourceQuote: { id: string; fullNumber: string | null } | null;
  invoicesFromQuote: { id: string; fullNumber: string | null; status: string }[];
  rectificationReason: string | null;
  currency: string;
  total: number;
  paidAmount: number;
  hash: string | null;
  previousHash: string | null;
  verification: string | null;
  payments: PaymentDTO[];
  input: DocInput;
};

export type CompanyOption = {
  id: string;
  name: string;
  client: ClientInput;
};

export type LeadOption = { id: string; name: string; companyId: string | null };

export type DocListItem = {
  id: string;
  kind: "INVOICE" | "QUOTE";
  type: string;
  status: string;
  fullNumber: string | null;
  clientName: string | null;
  title: string | null;
  issueDate: string | null;
  dueDate: string | null;
  validUntil: string | null;
  createdAt: string;
  total: number;
  paidAmount: number;
  companyId: string | null;
  leadId: string | null;
};

export type EditorSettings = {
  defaultVatRate: number;
  paymentTermsDays: number;
  issuerReady: boolean;
  issuerName: string | null;
  logoUrl?: string | null;
  canManageSettings: boolean;
};
