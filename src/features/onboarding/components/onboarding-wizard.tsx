"use client";

import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NotiLogo, authPrimaryButtonClass } from '@/features/auth/components/auth-ui';
import { toast } from 'sonner';
import { updateProfileAction, createWorkspaceAction, inviteUsersAction } from '../actions';

type Props = {
  /** 1 = profile, 2 = workspace (used for `?new=1` when the user already has a workspace). */
  initialStep?: 1 | 2;
  initialName?: string;
  /** Where "Cancelar" goes when creating an additional workspace. */
  cancelHref?: string | null;
  pendingInvites?: { token: string; tenantName: string }[];
};

export function OnboardingWizard({ initialStep = 1, initialName = "", cancelHref = null, pendingInvites = [] }: Props) {
  const [step, setStep] = useState<number>(initialStep);
  const [isLoading, setIsLoading] = useState(false);
  const [tenantSlug, setTenantSlug] = useState("");
  const steps = initialStep === 2 ? [2, 3] : [1, 2, 3];

  // Step 1 State
  const [profile, setProfile] = useState(() => {
    const [firstName = "", ...rest] = initialName.trim().split(/\s+/);
    return { firstName, lastName: rest.join(" ") };
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  
  // Step 2 State
  const [workspace, setWorkspace] = useState({ companyName: "", handle: "", billingCountry: "ES" });
  const [handleTouched, setHandleTouched] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Step 3 State
  const [invites, setInvites] = useState([{ email: "", role: "MEMBER" }]);

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile.firstName.trim()) {
      return toast.error("Introduce tu nombre");
    }
    setIsLoading(true);
    const fd = new FormData();
    fd.append("firstName", profile.firstName);
    fd.append("lastName", profile.lastName);
    if (avatarFile) {
      fd.append("avatar", avatarFile);
    }
    
    const res = await updateProfileAction(fd);
    setIsLoading(false);
    
    if ("error" in res) {
      toast.error(res.error);
    } else {
      setStep(2);
    }
  }

  async function handleWorkspaceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!workspace.companyName || !workspace.handle) {
      return toast.error("Completa los datos del espacio de trabajo");
    }
    setIsLoading(true);
    const fd = new FormData();
    fd.append("companyName", workspace.companyName);
    fd.append("workspaceHandle", workspace.handle);
    fd.append("billingCountry", workspace.billingCountry);
    if (logoFile) {
      fd.append("logo", logoFile);
    }
    
    const res = await createWorkspaceAction(fd);
    setIsLoading(false);

    if ("error" in res) {
      toast.error(res.error);
    } else {
      setTenantSlug(res.slug);
      setStep(3);
    }
  }

  function finish() {
    toast.success("¡Bienvenido/a a NotiCRM!");
    window.location.assign(`/${tenantSlug}/home`);
  }

  async function handleInvitesSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const validInvites = invites.filter(i => i.email.trim().includes("@"));

    if (validInvites.length === 0) return finish();

    setIsLoading(true);
    const res = await inviteUsersAction(tenantSlug, validInvites);
    setIsLoading(false);
    if ("error" in res) {
      return toast.error(res.error);
    }
    if (res.failed.length > 0) {
      res.failed.forEach(f => toast.error(f.error));
      // Keep only the rows that failed so the user can fix them or skip.
      const failedEmails = new Set(res.failed.map(f => f.email));
      setInvites(invites.filter(i => failedEmails.has(i.email.trim().toLowerCase())));
      if (res.sent.length > 0) toast.success(`${res.sent.length} invitación(es) enviada(s)`);
      return;
    }
    toast.success(res.sent.length === 1 ? "Invitación enviada" : `${res.sent.length} invitaciones enviadas`);
    finish();
  }

  // Animated mock UI based on the current step
  const renderMockup = () => {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F7F7F8] overflow-hidden -mt-10 lg:mt-0 p-8 lg:p-16">
        <div className="relative w-full max-w-[600px] aspect-video bg-white rounded-xl shadow-2xl overflow-hidden border border-zinc-200 transition-all duration-700 ease-in-out">
          {/* Header Mock */}
          <div className="h-10 border-b border-zinc-100 flex items-center px-4 gap-2">
             <div className="w-3 h-3 rounded-full bg-red-400"></div>
             <div className="w-3 h-3 rounded-full bg-amber-400"></div>
             <div className="w-3 h-3 rounded-full bg-green-400"></div>
          </div>
          <div className="flex h-[calc(100%-40px)]">
             {/* Sidebar Mock */}
             <div className="w-48 bg-zinc-50 border-r border-zinc-100 p-4 space-y-3">
                <div className="w-full h-6 bg-zinc-200 rounded-md animate-pulse"></div>
                <div className="w-3/4 h-4 bg-zinc-200 rounded-md animate-pulse delay-75"></div>
                <div className="w-5/6 h-4 bg-zinc-200 rounded-md animate-pulse delay-150"></div>
                
                {step >= 2 && (
                   <div className="mt-8 p-3 bg-white border border-zinc-100 rounded-lg shadow-sm flex items-center gap-2 animate-in slide-in-from-left-4 duration-500">
                     <div className="w-6 h-6 rounded-md bg-rose-600 flex-shrink-0"></div>
                     <div className="w-20 h-4 bg-zinc-800 rounded"></div>
                   </div>
                )}
             </div>
             {/* Content Mock */}
             <div className="flex-1 p-6 space-y-4">
                <div className="flex items-center gap-4 border-b border-zinc-100 pb-4">
                  {step === 1 ? (
                    <div className="w-12 h-12 rounded-full border-2 border-dashed border-zinc-300 flex items-center justify-center animate-in fade-in zoom-in duration-500">
                      <div className="w-6 h-6 bg-zinc-200 rounded-full"></div>
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold animate-in fade-in zoom-in duration-500">
                      {profile.firstName?.[0] || 'U'}
                    </div>
                  )}
                  <div className="space-y-2 flex-1">
                    <div className="w-1/3 h-5 bg-zinc-200 rounded-md animate-pulse"></div>
                    <div className="w-1/4 h-3 bg-zinc-100 rounded-md"></div>
                  </div>
                </div>

                {step === 3 && (
                  <div className="grid grid-cols-2 gap-4 mt-6 animate-in slide-in-from-bottom-8 duration-700">
                     {invites.filter(i=>i.email).concat({email: "mock@user", role: "1"}).slice(0, 4).map((i, idx) => (
                       <div key={idx} className="p-3 border border-zinc-100 rounded-lg bg-zinc-50 flex items-center gap-3">
                         <div className="w-8 h-8 rounded-full bg-zinc-200"></div>
                         <div className="w-1/2 h-3 bg-zinc-300 rounded"></div>
                       </div>
                     ))}
                  </div>
                )}
             </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white">
      {/* Left side: Flow */}
      <div className="w-full lg:w-[480px] flex-shrink-0 flex flex-col px-8 py-12 lg:px-16 overflow-y-auto z-10 border-r border-zinc-100 shadow-[20px_0_40px_rgba(0,0,0,0.02)]">
         <div className="mb-12">
           <NotiLogo />
         </div>

         <div className="flex-1 flex flex-col justify-center max-w-sm w-full mx-auto">
            {step < 3 && pendingInvites.length > 0 && (
              <div className="mb-8 rounded-lg border border-[#2f6bff]/30 bg-[#2f6bff]/5 p-4 space-y-2">
                <p className="text-[13px] font-medium text-zinc-900">Tienes invitaciones pendientes</p>
                <ul className="space-y-1">
                  {pendingInvites.map((i) => (
                    <li key={i.token} className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="text-zinc-600 truncate">{i.tenantName}</span>
                      <a href={`/invite?token=${i.token}`} className="font-medium text-[#2f6bff] hover:underline shrink-0">Ver invitación</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {step === 1 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Cuéntanos sobre ti</h1>
                  <p className="text-zinc-500 text-sm">Usaremos estos datos para personalizar tu perfil.</p>
                </div>
                
                <form onSubmit={handleProfileSubmit} className="space-y-6">
                  <div className="flex items-center gap-6">
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={avatarInputRef}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setAvatarFile(file);
                      }}
                    />
                    <div 
                      onClick={() => avatarInputRef.current?.click()}
                      className="w-20 h-20 rounded-full border-2 border-dashed border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-400 cursor-pointer overflow-hidden hover:bg-zinc-100 transition-colors"
                    >
                      {avatarFile ? (
                        // Local blob: preview of the picked file; next/image can't optimise blob URLs.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={URL.createObjectURL(avatarFile)} alt="Vista previa del avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-medium">Añadir foto</span>
                      )}
                    </div>
                    <div className="flex-1 text-sm text-zinc-500">
                      Sube una imagen cuadrada, idealmente de 500×500 px o más (opcional).
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Nombre</Label>
                      <Input id="firstName" value={profile.firstName} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setProfile({...profile, firstName: e.target.value})} autoFocus placeholder="Ana" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Apellidos</Label>
                      <Input id="lastName" value={profile.lastName} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setProfile({...profile, lastName: e.target.value})} placeholder="García" />
                    </div>
                  </div>

                  <Button type="submit" disabled={isLoading} className={authPrimaryButtonClass}>
                    {isLoading ? "Guardando..." : "Continuar"}
                  </Button>
                </form>
              </div>
            )}

            {step === 2 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">{initialStep === 2 ? "Nuevo espacio de trabajo" : "Crea tu espacio de trabajo"}</h1>
                  <p className="text-zinc-500 text-sm">El entorno compartido de tu empresa en NotiCRM.</p>
                </div>
                
                <form onSubmit={handleWorkspaceSubmit} className="space-y-6">
                  <div className="flex items-center gap-6">
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={logoInputRef}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setLogoFile(file);
                      }}
                    />
                    <div 
                      onClick={() => logoInputRef.current?.click()}
                      className="w-16 h-16 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-400 cursor-pointer shadow-sm overflow-hidden hover:bg-zinc-100 transition-colors"
                    >
                      {logoFile ? (
                        // Local blob: preview of the picked file; next/image can't optimise blob URLs.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={URL.createObjectURL(logoFile)} alt="Vista previa del logo" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl">+</span>
                      )}
                    </div>
                    <div className="flex-1 text-sm text-zinc-500">
                      Logo de la empresa (opcional)
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="companyName">Nombre de la empresa</Label>
                      <Input id="companyName" value={workspace.companyName} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>{
                        const companyName = e.target.value;
                        const suggested = companyName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
                        setWorkspace({...workspace, companyName, handle: handleTouched ? workspace.handle : suggested});
                      }} autoFocus placeholder="Acme S.L." />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="handle">Identificador</Label>
                      <div className="flex items-center">
                        <span className="bg-zinc-100 border border-r-0 border-zinc-200 text-zinc-500 px-3 h-10 flex items-center rounded-l-md text-sm">noticrm.com/</span>
                        <Input id="handle" className="rounded-l-none" value={workspace.handle} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>{ setHandleTouched(true); setWorkspace({...workspace, handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30)}); }} placeholder="acme" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>País de facturación</Label>
                      <select 
                        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        value={workspace.billingCountry} 
                        onChange={(e) => setWorkspace({...workspace, billingCountry: e.target.value})}
                      >
                        <option value="ES">España</option>
                        <option value="PT">Portugal</option>
                        <option value="FR">Francia</option>
                        <option value="DE">Alemania</option>
                        <option value="IT">Italia</option>
                        <option value="GB">Reino Unido</option>
                        <option value="US">Estados Unidos</option>
                        <option value="MX">México</option>
                        <option value="AR">Argentina</option>
                        <option value="CO">Colombia</option>
                        <option value="CL">Chile</option>
                        <option value="OTHER">Otro</option>
                      </select>
                    </div>
                  </div>

                  <Button type="submit" disabled={isLoading} className={authPrimaryButtonClass}>
                    {isLoading ? "Creando..." : "Crear espacio de trabajo"}
                  </Button>
                  {cancelHref && (
                    <a href={cancelHref} className="block text-center text-sm text-zinc-500 hover:underline">Cancelar</a>
                  )}
                </form>
              </div>
            )}

            {step === 3 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Invita a tu equipo</h1>
                  <p className="text-zinc-500 text-sm">Invita a tus compañeros a {workspace.companyName || 'tu espacio de trabajo'}. Recibirán un email con el enlace para unirse.</p>
                </div>
                
                <form onSubmit={handleInvitesSubmit} className="space-y-6">
                  <div className="space-y-3">
                    {invites.map((invite, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input 
                          placeholder="compañero@empresa.com" 
                          type="email"
                          value={invite.email}
                          autoFocus={idx === 0}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                            const newInvites = [...invites];
                            newInvites[idx].email = e.target.value;
                            setInvites(newInvites);
                          }}
                        />
                        <select 
                           className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm text-zinc-600 focus:outline-none focus:ring-2 focus:ring-ring w-[120px]"
                           value={invite.role}
                           onChange={(e) => {
                             const newInvites = [...invites];
                             newInvites[idx].role = e.target.value;
                             setInvites(newInvites);
                           }}
                        >
                          <option value="ADMIN">Admin</option>
                          <option value="MEMBER">Miembro</option>
                        </select>
                      </div>
                    ))}
                    
                    <button 
                      type="button" 
                      onClick={() => setInvites([...invites, { email: "", role: "MEMBER" }])}
                      className="text-sm font-medium text-[#2f6bff] hover:text-[#1a55e8] flex items-center gap-1 mt-2"
                    >
                      + Añadir otro
                    </button>
                  </div>

                  <div className="pt-4 flex flex-col gap-3">
                    <Button type="submit" disabled={isLoading} className={authPrimaryButtonClass}>
                      {isLoading ? "Enviando..." : "Enviar invitaciones y terminar"}
                    </Button>
                    <Button type="button" variant="ghost" disabled={isLoading} onClick={finish} className="w-full hover:bg-transparent hover:underline text-zinc-500">
                      Lo haré más tarde
                    </Button>
                  </div>
                </form>
              </div>
            )}
         </div>

         {/* Steps indicator */}
         <div className="mt-12 flex gap-2 w-full max-w-sm mx-auto justify-center">
            {steps.map((s) => (
              <div key={s} className={`h-1.5 rounded-full transition-all duration-300 ${step === s ? 'w-8 bg-zinc-900' : step > s ? 'w-8 bg-zinc-200' : 'w-4 bg-zinc-100'}`}></div>
            ))}
         </div>
      </div>

      {/* Right side: App UI Mockup Visualizer */}
      <div className="flex-1 relative hidden lg:block overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-50 to-zinc-100/50"></div>
        <div className="absolute inset-0 pointer-events-none">
          {renderMockup()}
        </div>
      </div>
    </div>
  );
}
