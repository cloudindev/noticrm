"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { 
  MapPin, 
  FileText,
  Building,
  Mail,
  Phone,
  Globe,
  Loader2
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createCompany } from '../actions';
import { categoryTree, toggleCategory, type CategoryDTO } from '../categories';
import { CategoryChips, CategoryPicker } from './company-categories';
import { ChevronDown } from 'lucide-react';
import { COUNTRIES, provincesFor } from '@/lib/geo';
import { toast } from 'sonner';

/** Clearbit autocomplete hit. */
interface CompanySuggestion {
  name: string;
  domain?: string | null;
  logo?: string | null;
}

interface CompanyCreatorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantSlug: string;
  /** Workspace company types: shows the "Tipo" picker when there are any. */
  categories?: CategoryDTO[];
  onSuccess?: () => void;
}

export function CompanyCreatorModal({ open, onOpenChange, tenantSlug, categories = [], onSuccess }: CompanyCreatorModalProps) {
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [isCompany, setIsCompany] = useState(true);
  const [useSameAddress, setUseSameAddress] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [nameVal, setNameVal] = useState("");
  const [websiteVal, setWebsiteVal] = useState("");
  const [logoUrlVal, setLogoUrlVal] = useState("");
  const [suggestions, setSuggestions] = useState<CompanySuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Bumped on close to remount the <form>, which resets its uncontrolled inputs.
  const [formKey, setFormKey] = useState(0);

  // Reset everything when the modal closes (adjust state during render, no effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setIsCompany(true);
      setUseSameAddress(true);
      setNameVal("");
      setWebsiteVal("");
      setLogoUrlVal("");
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSubmitting(false);
      setCategoryIds([]);
      setFormKey((k) => k + 1);
    }
  }

  // Hiding the dropdown also drops its stale hits.
  const hideSuggestions = () => {
    setShowSuggestions(false);
    setSuggestions([]);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        hideSuggestions();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    // Stale hits are cleared by the handlers that hide the dropdown / empty the name / switch type.
    if (!nameVal || !isCompany || !showSuggestions) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(nameVal)}`);
        if (res.ok) {
          const data: CompanySuggestion[] | null = await res.json();
          setSuggestions(data || []);
        }
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [nameVal, isCompany, showSuggestions]);

  const selectSuggestion = (s: CompanySuggestion) => {
    setNameVal(s.name);
    if (s.domain) {
      setWebsiteVal(s.domain);
      setLogoUrlVal(`https://icon.horse/icon/${s.domain}`);
    }
    hideSuggestions();
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    
    const formData = new FormData(e.currentTarget);
    formData.append('entityType', isCompany ? 'COMPANY' : 'INDIVIDUAL');
    formData.append('useSameAddress', useSameAddress ? 'true' : 'false');
    formData.append('categoryIds', JSON.stringify(categoryIds));
    
    // Validate required fields
    if (isCompany) {
      if (!formData.get('name')) {
        toast.error("El nombre comercial es obligatorio");
        setIsSubmitting(false);
        return;
      }
    } else {
      if (!formData.get('firstName')) {
        toast.error("El nombre es obligatorio");
        setIsSubmitting(false);
        return;
      }
    }

    const res = await createCompany(tenantSlug, formData);

    if ("error" in res) {
      toast.error(res.error);
    } else {
      toast.success(isCompany ? "Empresa creada con éxito" : "Contacto creado con éxito");
      onOpenChange(false);
      if (onSuccess) onSuccess();
    }
    
    setIsSubmitting(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-w-4xl p-0 overflow-hidden bg-background">
        <DialogHeader className="px-8 py-5 border-b border-border/40 bg-muted/20">
          <DialogTitle className="text-lg font-semibold flex items-center gap-2">
            <Building className="text-muted-foreground w-5 h-5" />
            Nuevo Registro
          </DialogTitle>
        </DialogHeader>

        <form key={formKey} onSubmit={handleSubmit} className="flex flex-col max-h-[85vh]">
          <input type="hidden" name="logoUrl" value={logoUrlVal} />
          <div className="flex-1 overflow-y-auto p-8 space-y-10 scrollbar-hide">
            
            {/* 1. Toggle Tipo Entidad */}
            <div className="flex justify-center mb-4">
              <div className="inline-flex items-center p-1.5 bg-muted/60 rounded-full border border-border/60 shadow-sm relative">
                <div 
                  role="button"
                  tabIndex={0}
                  className={`flex items-center justify-center px-5 py-2 text-sm font-semibold rounded-full cursor-pointer transition-all z-10 w-[180px] ${isCompany ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  onClick={() => setIsCompany(true)}
                >
                  Empresa
                </div>
                <div 
                  role="button"
                  tabIndex={0}
                  className={`flex items-center justify-center px-5 py-2 text-sm font-semibold rounded-full cursor-pointer transition-all z-10 w-[180px] ${!isCompany ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  onClick={() => {
                    setIsCompany(false);
                    setSuggestions([]);
                  }}
                >
                  Persona Física
                </div>
                <div className={`absolute top-1.5 bottom-1.5 w-[180px] bg-background rounded-full shadow border border-border/40 transition-transform duration-300 ease-in-out z-0 ${!isCompany ? 'translate-x-[180px]' : 'translate-x-0'}`}></div>
              </div>
            </div>

            {/* 2. IDENTIFICACIÓN */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <FileText size={14} />
                Identificación Fiscal
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {isCompany ? (
                  <>
                    <div className="space-y-1.5 relative" ref={wrapperRef}>
                      <Label htmlFor="name">Nombre Comercial <span className="text-red-500">*</span></Label>
                      <Input 
                        key="company-name"
                        id="name" 
                        name="name" 
                        placeholder="Acme" 
                        required 
                        value={nameVal}
                        onChange={(e) => {
                          setNameVal(e.target.value);
                          if (!e.target.value) setSuggestions([]);
                          setShowSuggestions(true);
                        }}
                        onFocus={() => setShowSuggestions(true)}
                        autoComplete="off"
                      />
                      {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute z-50 top-[calc(100%+4px)] left-0 w-full bg-background border border-border/40 rounded-md shadow-md overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                          {suggestions.map((s, idx) => (
                            <div 
                              key={idx} 
                              className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted transition-colors"
                              onClick={() => selectSuggestion(s)}
                            >
                              <div className="w-6 h-6 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0 border border-border/40 shadow-sm">
                                {s.domain ? (
                                  // External favicon from a third-party autocomplete; next/image would need remotePatterns for arbitrary domains.
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={`https://icon.horse/icon/${s.domain}`} alt={s.name} className="w-full h-full object-cover" />
                                ) : <Building size={12} className="text-muted-foreground" />}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-medium leading-tight">{s.name}</span>
                                {s.domain && <span className="text-[10px] text-muted-foreground">{s.domain}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="legalName">Razón Social</Label>
                      <Input id="legalName" name="legalName" placeholder="Acme Corporation S.L." />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="taxId">CIF / NIF</Label>
                      <Input id="taxId" name="taxId" placeholder="B12345678" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="firstName">Nombre <span className="text-red-500">*</span></Label>
                      <Input key="individual-first-name" id="firstName" name="firstName" placeholder="Juan" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="lastName">Primer Apellido</Label>
                      <Input id="lastName" name="lastName" placeholder="Pérez" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="secondLastName">Segundo Apellido</Label>
                      <Input id="secondLastName" name="secondLastName" placeholder="García" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="taxId">DNI / NIE</Label>
                      <Input id="taxId" name="taxId" placeholder="12345678Z" />
                    </div>
                  </>
                )}
                
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email principal</Label>
                  <div className="relative">
                    <Mail className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input id="email" name="email" type="email" placeholder="hola@ejemplo.com" className="pl-9" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Teléfono</Label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input id="phone" name="phone" placeholder="+34 600 000 000" className="pl-9" />
                  </div>
                </div>
                {isCompany && (
                  <div className="space-y-1.5">
                    <Label htmlFor="website">Web</Label>
                    <div className="relative">
                      <Globe className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input 
                        id="website" 
                        name="website" 
                        placeholder="www.acme.com" 
                        className="pl-9" 
                        value={websiteVal}
                        onChange={(e) => setWebsiteVal(e.target.value)}
                      />
                    </div>
                  </div>
                )}
                {categories.length > 0 && (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label>Tipo</Label>
                    <CategoryPicker
                      categories={categories}
                      value={categoryIds}
                      onToggle={(id) => setCategoryIds((ids) => toggleCategory(categories, ids, id))}
                      triggerClassName="flex min-h-9 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 py-1 text-left text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      trigger={
                        <>
                          {categoryIds.length ? (
                            <CategoryChips tree={categoryTree(categories)} ids={categoryIds} />
                          ) : (
                            <span className="text-muted-foreground">Cliente, Proveedor…</span>
                          )}
                          <ChevronDown size={14} className="ml-auto shrink-0 text-muted-foreground" />
                        </>
                      }
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 4. DIRECCIÓN FISCAL */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <MapPin size={14} />
                Dirección Fiscal
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="address">Dirección completa</Label>
                  <Input id="address" name="address" placeholder="Calle Ejemplo 123, Piso 4A" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addressCity">Ciudad</Label>
                  <Input id="addressCity" name="addressCity" placeholder="Madrid" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addressZip">Código Postal</Label>
                  <Input id="addressZip" name="addressZip" placeholder="28001" />
                </div>
                <CountryProvinceFields countryName="addressCountry" provinceName="addressProvince" />
              </div>
            </div>

            {/* 5. DIRECCIÓN OPERATIVA */}
            <div className="space-y-4 p-4 border border-border/50 rounded-xl bg-muted/10">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-semibold">Dirección Operativa</Label>
                  <p className="text-xs text-muted-foreground">Donde se realiza la actividad principal</p>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="same-address" className="text-xs text-muted-foreground font-medium cursor-pointer">Usar misma dirección fiscal</Label>
                  <Switch id="same-address" checked={useSameAddress} onCheckedChange={setUseSameAddress} />
                </div>
              </div>

              {!useSameAddress && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border/50 mt-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="opAddress">Dirección completa operativa</Label>
                    <Input id="opAddress" name="opAddress" placeholder="Nave 4, Polígono Industrial..." />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opAddressCity">Ciudad</Label>
                    <Input id="opAddressCity" name="opAddressCity" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opAddressZip">Código Postal</Label>
                    <Input id="opAddressZip" name="opAddressZip" />
                  </div>
                  <CountryProvinceFields countryName="opAddressCountry" provinceName="opAddressProvince" />
                </div>
              )}
            </div>

          </div>

          <DialogFooter className="px-8 py-5 border-t border-border/40 bg-muted/10 shrink-0">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="min-w-[130px] bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Crear Registro"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * País + Provincia: the province list follows the selected country. Lives inside the form, so the
 * form's remount on close also resets the country back to España.
 */
function CountryProvinceFields({ countryName, provinceName }: { countryName: string; provinceName: string }) {
  const [country, setCountry] = useState<string>("España");
  const provinces = provincesFor(country);
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={countryName}>País</Label>
        <Select name={countryName} value={country} onValueChange={(v) => v && setCountry(v)}>
          <SelectTrigger id={countryName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COUNTRIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={provinceName}>Provincia</Label>
        {/* Keyed by country so switching country clears the previously chosen province. */}
        <Select key={country} name={provinceName}>
          <SelectTrigger id={provinceName}>
            <SelectValue placeholder="Seleccione provincia" />
          </SelectTrigger>
          <SelectContent>
            {provinces.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
