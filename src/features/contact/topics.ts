/** Contact form topics (value → label). Shared by the form and the server action. */
export const CONTACT_TOPICS = [
  { value: "ventas", label: "Información comercial o una demo" },
  { value: "soporte", label: "Ayuda con NotiCRM" },
  { value: "facturacion", label: "Suscripción y pagos" },
  { value: "privacidad", label: "Privacidad y datos" },
  { value: "otro", label: "Otro tema" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];

export const isContactTopic = (v: string): v is ContactTopic => CONTACT_TOPICS.some((t) => t.value === v);

export const topicLabel = (v: string) => CONTACT_TOPICS.find((t) => t.value === v)?.label ?? v;

export const CONTACT_LIMITS = { name: 120, email: 254, company: 160, message: 5000, minMessage: 10 } as const;
