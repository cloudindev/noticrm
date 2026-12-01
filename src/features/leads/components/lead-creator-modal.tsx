"use client";

import React, { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { createLead } from "../actions";
import { LEAD_SOURCES, LEAD_STAGES } from "../constants";
import { toast } from "sonner";
import { Target, Loader2, Building, User, Calendar as CalendarIcon, Euro } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { createCompany } from "@/features/companies/actions";
import { createPerson } from "@/features/people/actions";
import { CreatableCombobox, type ComboCreateInput, type ComboOption } from "./creatable-combobox";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";

interface LeadCreatorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantSlug: string;
  companies: { id: string; name: string; logoUrl?: string | null }[];
  people: { id: string; name: string; lastName: string | null; companyId: string | null }[];
  defaultCompanyId?: string;
  defaultPersonId?: string;
  /** Lets the pickers create a company / contact inline (member has the "create" permission). */
  canCreate?: boolean;
}

type CompanyOpt = LeadCreatorModalProps["companies"][number];
type PersonOpt = LeadCreatorModalProps["people"][number];

const fullName = (p: { name: string; lastName: string | null }) => [p.name, p.lastName].filter(Boolean).join(" ");

/** Props first, then records created inline that the (refreshed) props don't include yet. */
function mergeById<T extends { id: string }>(base: T[], extra: T[]) {
  const ids = new Set(base.map((x) => x.id));
  return [...base, ...extra.filter((x) => !ids.has(x.id))];
}

export function LeadCreatorModal({ open, onOpenChange, tenantSlug, companies, people, defaultCompanyId, defaultPersonId, canCreate = false }: LeadCreatorModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(defaultCompanyId ?? null);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(defaultPersonId ?? null);
  const [createdCompanies, setCreatedCompanies] = useState<CompanyOpt[]>([]);
  const [createdPeople, setCreatedPeople] = useState<PersonOpt[]>([]);
  const [date, setDate] = useState<Date | undefined>();
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);

  // Bumped on close to remount the <form>, which resets its uncontrolled inputs.
  const [formKey, setFormKey] = useState(0);

  // Reset on close / apply defaults on open (adjust state during render, no effect).
  const [synced, setSynced] = useState({ open, defaultCompanyId, defaultPersonId });
  if (synced.open !== open || synced.defaultCompanyId !== defaultCompanyId || synced.defaultPersonId !== defaultPersonId) {
    setSynced({ open, defaultCompanyId, defaultPersonId });
    if (!open) {
      setIsSubmitting(false);
      setSelectedCompanyId(defaultCompanyId ?? null);
      setSelectedPersonId(defaultPersonId ?? null);
      setDate(undefined);
      setFormKey((k) => k + 1);
    } else {
      if (defaultCompanyId) setSelectedCompanyId(defaultCompanyId);
      if (defaultPersonId) setSelectedPersonId(defaultPersonId);
    }
  }

  const allCompanies = mergeById(companies, createdCompanies);
  const allPeople = mergeById(people, createdPeople);

  // With a company selected, its contacts come first; everyone else stays reachable below.
  const selectedCompany = allCompanies.find((c) => c.id === selectedCompanyId);
  const selectedPerson = allPeople.find((p) => p.id === selectedPersonId);
  const personOptions: ComboOption[] = selectedCompany
    ? [
        ...allPeople.filter((p) => p.companyId === selectedCompany.id).map((p) => ({ id: p.id, label: fullName(p), group: `Contactos de ${selectedCompany.name}` })),
        ...allPeople.filter((p) => p.companyId !== selectedCompany.id).map((p) => ({ id: p.id, label: fullName(p), group: "Otros contactos" })),
      ]
    : allPeople.map((p) => ({ id: p.id, label: fullName(p) }));

  function selectPerson(id: string | null) {
    setSelectedPersonId(id);
    // Picking a contact first fills in their company.
    const person = allPeople.find((p) => p.id === id);
    if (person?.companyId && !selectedCompanyId && allCompanies.some((c) => c.id === person.companyId)) {
      setSelectedCompanyId(person.companyId);
    }
  }

  async function handleCreateCompany({ name }: ComboCreateInput) {
    const fd = new FormData();
    fd.append("name", name.trim());
    const res = await createCompany(tenantSlug, fd);
    if ("error" in res) {
      toast.error(res.error);
      return false;
    }
    setCreatedCompanies((list) => [...list, { id: res.companyId, name: name.trim(), logoUrl: null }]);
    setSelectedCompanyId(res.companyId);
    toast.success(`Empresa «${name.trim()}» creada`);
    return true;
  }

  async function handleCreatePerson({ name, lastName, email }: ComboCreateInput) {
    const fd = new FormData();
    fd.append("name", name.trim());
    if (lastName?.trim()) fd.append("lastName", lastName.trim());
    if (email?.trim()) fd.append("email", email.trim());
    if (selectedCompanyId) fd.append("companyId", selectedCompanyId);
    const res = await createPerson(tenantSlug, fd);
    if ("error" in res) {
      toast.error(res.error);
      return false;
    }
    const person = { id: res.personId, name: name.trim(), lastName: lastName?.trim() || null, companyId: selectedCompanyId };
    setCreatedPeople((list) => [...list, person]);
    setSelectedPersonId(res.personId);
    toast.success(`Contacto «${fullName(person)}» creado`);
    return true;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    if (selectedCompanyId) formData.append("companyId", selectedCompanyId);
    if (selectedPersonId) formData.append("personId", selectedPersonId);
    if (date) formData.append("dueDate", date.toISOString());

    const res = await createLead(tenantSlug, formData);

    if ("error" in res) {
      toast.error(res.error);
    } else {
      toast.success("Oportunidad creada con éxito");
      onOpenChange(false);
    }

    setIsSubmitting(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-w-2xl p-0 overflow-hidden bg-background">
        <DialogHeader className="px-8 py-5 border-b border-border/40 bg-muted/20">
          <DialogTitle className="text-lg font-semibold flex items-center gap-2">
            <Target className="text-muted-foreground w-5 h-5" />
            Nueva Oportunidad
          </DialogTitle>
        </DialogHeader>

        <form key={formKey} onSubmit={handleSubmit} className="flex flex-col max-h-[85vh]">
          <div className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide">
            
            <div className="space-y-1.5">
              <Label htmlFor="name">Nombre de la Oportunidad <span className="text-red-500">*</span></Label>
              <Input id="name" name="name" placeholder="Ej. Renovación de software" required />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <Label htmlFor="status">Fase</Label>
                <select id="status" name="status" defaultValue="PROSPECTING" className="w-full h-9 rounded-lg border border-input bg-background px-2 text-sm">
                  {LEAD_STAGES.filter((s) => s.id !== "WON" && s.id !== "LOST").map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source">Origen</Label>
                <select id="source" name="source" defaultValue="" className="w-full h-9 rounded-lg border border-input bg-background px-2 text-sm">
                  <option value="">Sin especificar</option>
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-1.5">
                <Label>Empresa Cliente</Label>
                <CreatableCombobox
                  kind="company"
                  options={allCompanies.map((c) => ({ id: c.id, label: c.name }))}
                  selectedId={selectedCompanyId}
                  onSelect={setSelectedCompanyId}
                  canCreate={canCreate}
                  onCreate={handleCreateCompany}
                  selectedContent={
                    selectedCompany && (
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-5 h-5 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0 border border-border/40 shadow-sm">
                          {selectedCompany.logoUrl ? (
                            // Arbitrary stored logo URL (uploaded or external favicon); next/image would need remotePatterns for every host.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={selectedCompany.logoUrl} alt={selectedCompany.name} className="w-full h-full object-cover" />
                          ) : (
                            <Building size={10} className="text-muted-foreground" />
                          )}
                        </div>
                        <span className="truncate">{selectedCompany.name}</span>
                      </div>
                    )
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>Contacto Principal</Label>
                <CreatableCombobox
                  kind="person"
                  options={personOptions}
                  selectedId={selectedPersonId}
                  onSelect={selectPerson}
                  canCreate={canCreate}
                  onCreate={handleCreatePerson}
                  selectedContent={
                    selectedPerson && (
                      <div className="flex items-center gap-2 min-w-0">
                        <User size={14} className="text-muted-foreground shrink-0" />
                        <span className="truncate">{fullName(selectedPerson)}</span>
                      </div>
                    )
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="value">Presupuesto / Valor (€)</Label>
                <div className="relative">
                  <Euro className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="value" name="value" type="number" min="0" step="0.01" placeholder="5000" className="pl-9" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Fecha de Cierre Estimada</Label>
                <Popover open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
                  <PopoverTrigger className={cn(buttonVariants({ variant: "outline" }), "w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP", { locale: es }) : <span>Seleccionar fecha</span>}
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={(d) => { setDate(d); setDatePopoverOpen(false); }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <Label htmlFor="notes">Notas Internas</Label>
              <textarea 
                id="notes" 
                name="notes" 
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 min-h-[100px]"
                placeholder="Detalla contexto inicial, necesidades del cliente, competidores involucrados, etc."
              />
            </div>

          </div>

          <DialogFooter className="px-8 py-5 border-t border-border/40 bg-muted/10 shrink-0">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-[130px]">
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Crear Oportunidad"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
