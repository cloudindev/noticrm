export type StageId = "LEAD" | "PROSPECTING" | "QUALIFIED" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";

export const LEAD_STAGES: { id: StageId; label: string; color: string; probability: number }[] = [
  // Incoming, not yet worked (e.g. web form submissions).
  { id: "LEAD", label: "Lead", color: "bg-sky-400", probability: 5 },
  { id: "PROSPECTING", label: "Prospección", color: "bg-blue-500", probability: 10 },
  { id: "QUALIFIED", label: "Cualificada", color: "bg-purple-500", probability: 30 },
  { id: "PROPOSAL", label: "Propuesta enviada", color: "bg-orange-500", probability: 50 },
  { id: "NEGOTIATION", label: "Negociación", color: "bg-pink-500", probability: 75 },
  { id: "WON", label: "Ganada", color: "bg-green-500", probability: 100 },
  { id: "LOST", label: "Perdida", color: "bg-zinc-400", probability: 0 },
];

export const PIPELINE_STAGES: StageId[] = LEAD_STAGES.map((s) => s.id);
export const OPEN_STAGES: StageId[] = ["LEAD", "PROSPECTING", "QUALIFIED", "PROPOSAL", "NEGOTIATION"];

export const stageLabel = (id: string) => LEAD_STAGES.find((s) => s.id === id)?.label ?? id;
export const stageColor = (id: string) => LEAD_STAGES.find((s) => s.id === id)?.color ?? "bg-zinc-400";
export const stageProbability = (id: string) => LEAD_STAGES.find((s) => s.id === id)?.probability ?? 0;
export const isStage = (id: string): id is StageId => PIPELINE_STAGES.includes(id as StageId);

export const LEAD_SOURCES = ["Inbound", "Outbound", "Referido", "Web", "Evento", "Partner", "Otro"];
