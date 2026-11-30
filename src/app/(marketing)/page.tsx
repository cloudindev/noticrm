import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, MessageCircle, Zap, Mail, Blocks, Scale, Hammer, Briefcase, Receipt, FileText, PenTool, Megaphone, ClipboardList, Target, Users } from 'lucide-react';
import { PLAN, TRIAL_DAYS } from '@/features/billing/plans';

const MODULES = [
  { title: "WhatsApp API", category: "Integrations", icon: <MessageCircle size={24} className="text-zinc-400" /> },
  { title: "Google Workspace", category: "Integrations", icon: <Zap size={24} className="text-zinc-400" /> },
  { title: "Microsoft 365", category: "Integrations", icon: <Mail size={24} className="text-zinc-400" /> },
  { title: "Slack", category: "Integrations", icon: <Blocks size={24} className="text-zinc-400" /> },
  { title: "Lawyers & Attorneys", category: "Sectors", icon: <Scale size={24} className="text-zinc-400" /> },
  { title: "Field Installers", category: "Sectors", icon: <Hammer size={24} className="text-zinc-400" /> },
  { title: "Agency Toolkit", category: "Sectors", icon: <Briefcase size={24} className="text-zinc-400" /> },
  { title: "Invoicing & Billing", category: "Productivity", icon: <Receipt size={24} className="text-zinc-400" /> },
  { title: "Document Manager", category: "Productivity", icon: <FileText size={24} className="text-zinc-400" /> },
  { title: "Electronic Signature", category: "Productivity", icon: <PenTool size={24} className="text-zinc-400" /> },
  { title: "Meta Leads Manager", category: "Leads", icon: <Megaphone size={24} className="text-zinc-400" /> },
  { title: "Lead Form Builder", category: "Leads", icon: <ClipboardList size={24} className="text-zinc-400" /> }
];

export default function LandingPage() {
  return (
    <div className="flex flex-col w-full bg-[#fcfcfc] text-black pb-32">
      
      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center pt-32 pb-20 px-6 text-center">
        <h1 className="max-w-4xl text-6xl md:text-8xl font-bold tracking-tighter text-black md:leading-[1.05]">
          CRM con IA
        </h1>
        
        <p className="mt-8 max-w-2xl text-lg font-medium tracking-wide text-zinc-500">
          Noticrm es el CRM con IA para equipos modernos de alto crecimiento.<br className="hidden sm:block" />
          Construido para escalar, diseñado para la simplicidad.
        </p>
        
        <div className="mt-12 flex items-center justify-center">
          <Link 
            href="/register" 
            className="flex items-center gap-2 bg-black px-6 py-3.5 text-sm font-medium text-white shadow-lg transition hover:bg-black/90 tracking-wide rounded-sm"
          >
            Empezar gratis
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Hero Wireframe Graphic */}
        <div className="mt-20 w-full max-w-5xl mx-auto bg-zinc-100 p-4 md:p-8 rounded-sm group cursor-default">
          <div className="w-full aspect-[16/9] bg-white shadow-sm flex pt-1 px-1 transition-all duration-1000 group-hover:shadow-2xl group-hover:-translate-y-2">
             {/* Sidebar */}
             <div className="w-1/4 h-full border-r border-zinc-100 p-6 flex flex-col gap-6 relative overflow-hidden">
                <div className="w-1/2 h-3 bg-zinc-200 transition-colors duration-500 group-hover:bg-zinc-300"></div>
                <div className="flex flex-col gap-3">
                  <div className="w-full h-8 bg-zinc-100 animate-pulse [animation-duration:3s] group-hover:animate-none group-hover:bg-zinc-200 transition-colors duration-500"></div>
                  <div className="w-3/4 h-8 bg-zinc-100 animate-pulse [animation-duration:3s] [animation-delay:500ms] group-hover:animate-none group-hover:bg-zinc-200 transition-colors duration-500"></div>
                  <div className="w-5/6 h-8 bg-zinc-100 animate-pulse [animation-duration:3s] [animation-delay:1000ms] group-hover:animate-none group-hover:bg-zinc-200 transition-colors duration-500"></div>
                </div>
                <div className="w-full h-8 bg-zinc-100 mt-auto animate-pulse group-hover:animate-none group-hover:scale-105 transition-transform duration-500 origin-left"></div>
             </div>
             {/* Content Area */}
             <div className="w-3/4 h-full flex flex-col p-6 relative">
                <div className="flex gap-4">
                  <div className="h-16 flex-1 bg-zinc-200 flex flex-col justify-end p-3 animate-pulse [animation-duration:2.5s] group-hover:animate-none group-hover:-translate-y-1 group-hover:shadow-md transition-all duration-500 delay-100">
                    <div className="w-3/4 h-2 bg-black opacity-30 group-hover:opacity-100 transition-opacity duration-500"></div>
                  </div>
                  <div className="h-16 flex-1 bg-zinc-200 flex flex-col justify-end p-3 animate-pulse [animation-duration:2.5s] [animation-delay:400ms] group-hover:animate-none group-hover:-translate-y-1 group-hover:shadow-md transition-all duration-500 delay-200">
                    <div className="w-3/4 h-2 bg-black opacity-30 group-hover:opacity-100 transition-opacity duration-500"></div>
                  </div>
                  <div className="h-16 flex-1 bg-zinc-200 flex flex-col justify-end p-3 animate-pulse [animation-duration:2.5s] [animation-delay:800ms] group-hover:animate-none group-hover:-translate-y-1 group-hover:shadow-md transition-all duration-500 delay-300">
                    <div className="w-3/4 h-2 bg-black opacity-30 group-hover:opacity-100 transition-opacity duration-500"></div>
                  </div>
                </div>
                {/* Main Graph Area */}
                <div className="flex-1 mt-6 border-t border-zinc-100 pt-8 relative">
                   <div className="w-1/3 h-3 bg-zinc-300 mb-8 transition-all duration-700 group-hover:w-1/2"></div>
                   <div className="absolute right-0 top-6 w-8 h-8 bg-zinc-100 rounded-sm animate-pulse group-hover:animate-none group-hover:rotate-45 group-hover:bg-zinc-200 transition-all duration-700"></div>
                   <div className="flex items-end h-32 gap-2 mt-auto absolute bottom-0 w-full px-8 pb-4">
                      <div className="flex-1 h-2/5 bg-zinc-200 animate-pulse [animation-duration:2s] group-hover:animate-none group-hover:h-4/5 transition-all duration-700 ease-out"></div>
                      <div className="flex-1 h-3/5 bg-black animate-pulse [animation-duration:2.2s] group-hover:animate-none group-hover:h-full transition-all duration-700 ease-out delay-75"></div>
                      <div className="flex-1 h-1/4 bg-zinc-200 animate-pulse [animation-duration:1.8s] group-hover:animate-none group-hover:h-1/2 transition-all duration-700 ease-out delay-150"></div>
                      <div className="flex-1 h-1/6 bg-zinc-200 animate-pulse [animation-duration:2.5s] group-hover:animate-none group-hover:h-2/5 transition-all duration-700 ease-out delay-200"></div>
                      <div className="flex-1 h-4/5 bg-black animate-pulse [animation-duration:2s] group-hover:animate-none group-hover:h-[90%] transition-all duration-700 ease-out delay-300"></div>
                      <div className="flex-1 h-1/2 bg-zinc-200 animate-pulse [animation-duration:2.1s] group-hover:animate-none group-hover:h-3/4 transition-all duration-700 ease-out delay-500"></div>
                   </div>
                </div>
             </div>
          </div>
        </div>
      </section>

      {/* Funcionalidades Section (Bento Grid) */}
      <section id="features" className="py-32 px-6 md:px-12 max-w-6xl mx-auto w-full">
        
        <div className="mb-16 grid md:grid-cols-2 gap-12 items-end">
          <div>
            <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-400 mb-4">FUNCIONALIDADES NATIVAS</p>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-black leading-tight">
              Todo lo que necesitas.<br/>Y más inteligente.
            </h2>
          </div>
          <div className="hidden md:block pb-2">
            <p className="text-[14px] text-zinc-500 font-medium leading-relaxed max-w-sm">
              Pensadas para fluir. Cada elemento de NotiCRM está meticulosamente integrado para priorizar tu activo más valioso.
            </p>
          </div>
        </div>
        
        <div className="grid md:grid-cols-3 gap-6 auto-rows-[250px]">
          
          {/* Card 1: Leads (Spans 2 cols) */}
          <div className="md:col-span-2 bg-[#f0f0f0] p-10 flex flex-col relative overflow-hidden group">
            <div className="relative z-10 w-2/3">
              <Megaphone size={20} className="mb-6 text-black" />
              <h3 className="text-lg font-bold text-black mb-3">Leads</h3>
              <p className="text-[13px] text-zinc-600 font-medium leading-relaxed">
                Seguimiento visual tipo Kanban para que cierres más ventas. Visualización 360 de todas las empresas y oportunidades.
              </p>
            </div>
            {/* Visual element with animation */}
            <div className="absolute right-0 bottom-0 w-1/2 h-1/2 bg-zinc-200/50 flex items-end justify-center pb-2 opacity-60 group-hover:opacity-100 transition-all duration-700 group-hover:translate-x-2">
               <div className="w-16 h-16 rounded-full border-[12px] border-zinc-100 opacity-80 -ml-8 mb-4 group-hover:scale-110 transition-transform duration-700"></div>
               <div className="w-32 h-12 bg-white/40 skew-y-6 group-hover:-skew-y-6 transition-transform duration-700"></div>
            </div>
          </div>

          {/* Card 2: Inteligencia Artificial (Spans 1 col, Black) */}
          <div className="md:col-span-1 md:row-span-2 bg-[#050505] p-10 text-white flex flex-col relative overflow-hidden group">
            <div className="relative z-10">
              <Zap size={20} className="mb-6 text-zinc-300 group-hover:text-yellow-400 transition-colors duration-500" />
              <h3 className="text-lg font-bold mb-3">Inteligencia Artificial</h3>
              <p className="text-[13px] text-zinc-400 font-medium leading-relaxed">
                Inteligencia artificial que te ayuda a redactar, resumir y organizar correos y tareas. Analíticas avanzadas intuitivas.
              </p>
            </div>
            {/* Visual element with animation */}
            <div className="absolute bottom-0 left-0 w-full h-1/3 flex border-t border-zinc-800">
               <div className="w-1/2 h-full flex flex-col items-center justify-center border-r border-zinc-800 p-4">
                  <div className="w-full bg-zinc-700 h-1 mb-2 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300"></div>
                  <div className="w-full bg-zinc-700 h-1 mb-2 opacity-50 group-hover:opacity-100 group-hover:-translate-x-1 transition-all duration-500 delay-75"></div>
                  <div className="w-full bg-zinc-700 h-1 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-700 delay-150"></div>
               </div>
               <div className="w-1/2 h-full flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full border border-zinc-700 group-hover:scale-125 transition-transform duration-1000 ease-out"></div>
               </div>
            </div>
          </div>

          {/* Card 3: Tareas (Spans 1 col) */}
          <div className="md:col-span-1 bg-[#f0f0f0] p-10 flex flex-col relative overflow-hidden group">
            <div className="relative z-10">
              <ClipboardList size={20} className="mb-6 text-black group-hover:scale-110 transition-transform" />
              <h3 className="text-lg font-bold text-black mb-3">Tareas</h3>
              <p className="text-[13px] text-zinc-600 font-medium leading-relaxed">
                Organiza tu trabajo diario con listas de tareas integradas en tus clientes.
              </p>
            </div>
            <div className="absolute right-4 bottom-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
               <div className="w-3 h-3 bg-zinc-300 rounded-sm"></div>
               <div className="w-3 h-3 bg-black rounded-sm"></div>
            </div>
          </div>

          {/* Card 3b: Oportunidades (Spans 1 col) */}
          <div className="md:col-span-1 bg-[#f0f0f0] p-10 flex flex-col relative overflow-hidden group">
            <div className="relative z-10">
              <Target size={20} className="mb-6 text-black group-hover:scale-110 transition-transform duration-500" />
              <h3 className="text-lg font-bold text-black mb-3">Oportunidades</h3>
              <p className="text-[13px] text-zinc-600 font-medium leading-relaxed">
                Gestiona tus propuestas y acuerdos. Controla el valor de tu embudo comercial.
              </p>
            </div>
          </div>

          {/* Card 4: Empresas y Contactos (Spans 2 cols) */}
          <div className="md:col-span-2 bg-[#f0f0f0] p-10 flex flex-col relative overflow-hidden group">
            <div className="relative z-10 w-1/2">
              <Users size={20} className="mb-6 text-black group-hover:translate-x-1 transition-transform duration-500" />
              <h3 className="text-lg font-bold text-black mb-3">Empresas y Contactos</h3>
              <p className="text-[13px] text-zinc-600 font-medium leading-relaxed">
                Directorio inteligente de contactos con todo su historial. Combínalo con embudos de conversión en tiempo real.
              </p>
            </div>
            {/* Abstract Directory Graphic animated */}
            <div className="absolute right-0 bottom-0 w-1/2 h-full flex flex-col justify-end gap-3 p-8 opacity-40 group-hover:opacity-100 transition-opacity duration-700">
               <div className="w-full h-12 bg-white/70 rounded-md group-hover:-translate-y-4 transition-transform duration-500 shadow-sm flex items-center px-4"><div className="w-6 h-6 rounded-full bg-zinc-200"></div><div className="ml-3 w-1/2 h-2 bg-zinc-200 rounded-sm"></div></div>
               <div className="w-5/6 h-12 bg-white/70 rounded-md group-hover:-translate-y-2 transition-transform duration-500 delay-75 shadow-sm flex items-center px-4"><div className="w-6 h-6 rounded-full bg-zinc-200"></div><div className="ml-3 w-1/3 h-2 bg-zinc-200 rounded-sm"></div></div>
               <div className="w-3/4 h-12 bg-white/70 rounded-md transition-transform duration-500 delay-150 shadow-sm flex items-center px-4"><div className="w-6 h-6 rounded-full bg-zinc-200"></div><div className="ml-3 w-2/3 h-2 bg-zinc-200 rounded-sm"></div></div>
            </div>
          </div>

          {/* Card 5: Correo integrado (Spans 1 col) */}
          <div className="md:col-span-1 bg-[#f0f0f0] p-10 flex flex-col relative overflow-hidden group">
            <div className="relative z-10">
              <Mail size={20} className="mb-6 text-black group-hover:-translate-y-1 transition-transform duration-300" />
              <h3 className="text-lg font-bold text-black mb-3">Correo integrado</h3>
              <p className="text-[13px] text-zinc-600 font-medium leading-relaxed">
                Sincroniza tu bandeja de entrada y vincula emails a oportunidades automáticamente.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* Marketplace Section */}
      <section id="marketplace" className="py-32 px-6 md:px-12 max-w-6xl mx-auto w-full border-t border-zinc-200">
        <div className="mb-16 grid md:grid-cols-2 gap-12 items-end">
          <div>
            <h2 className="text-4xl font-bold tracking-tight text-black">
              Un Marketplace de módulos
            </h2>
          </div>
          <div className="hidden md:flex justify-end">
            <p className="text-[14px] text-zinc-500 font-medium max-w-xs text-right">
              Conecta herramientas e instala nuevos módulos con 1 click.
            </p>
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-12 gap-x-6">
          {MODULES.map((mod, i) => (
            <div key={i} className="flex flex-col group cursor-pointer border-l-2 border-transparent hover:border-black pl-4 transition-all">
              <div className="mb-3">
                {mod.icon}
              </div>
              <h4 className="font-bold text-black text-[15px]">{mod.title}</h4>
              <p className="text-[11px] text-zinc-400 mt-1 uppercase tracking-widest font-bold">{mod.category}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-32 px-6 md:px-12 border-t border-zinc-200">
        <div className="container mx-auto max-w-5xl flex flex-col md:flex-row items-center gap-16">
          <div className="md:w-1/2">
            <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-400 mb-4">UN SOLO PLAN</p>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-black">
              Todo incluido.<br/> Sin letra pequeña.
            </h2>
            <p className="mt-8 text-[14px] text-zinc-500 font-medium leading-relaxed">
              Un único precio por usuario con todas las funcionalidades: CRM, pipeline, IA, facturación y módulos del marketplace.
              Sin límites de registros, sin planes que comparar y sin extras ocultos.
            </p>
            <p className="mt-4 text-[14px] text-zinc-500 font-medium leading-relaxed">
              Pruébalo {TRIAL_DAYS} días gratis, sin tarjeta. Si cancelas, tus datos se conservan.
            </p>
          </div>

          <div className="md:w-1/2 w-full">
             <div className="bg-[#050505] p-8 sm:p-12 text-white shadow-2xl relative">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-xl font-bold text-zinc-300">{PLAN.name}</h3>
                  <span className="border border-zinc-700 px-2 py-1 text-[10px] uppercase tracking-widest font-bold text-zinc-300">
                    {TRIAL_DAYS} días gratis
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-end">
                  <span className="text-6xl font-black tracking-tighter text-white">{PLAN.price} €</span>
                  <span className="text-zinc-500 font-medium tracking-wide mb-2 ml-3">/usuario/mes + IVA</span>
                </div>
                <p className="mt-3 text-[12px] font-medium text-zinc-400">{TRIAL_DAYS} días gratis · sin tarjeta</p>

                <div className="mt-8 mb-8 h-px w-full bg-zinc-800"></div>

                <ul className="space-y-3 mb-10">
                  {PLAN.features.map((item) => (
                    <li key={item} className="flex items-start gap-4">
                      <Check className="h-4 w-4 mt-0.5 shrink-0 text-white" />
                      <span className="text-[13px] font-medium text-zinc-300">{item}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/register"
                  className="w-full inline-flex justify-center items-center gap-2 bg-white px-6 py-4 text-sm font-bold text-black transition hover:bg-zinc-200"
                >
                  Empieza gratis
                  <ArrowRight size={16} />
                </Link>
             </div>
          </div>
        </div>
      </section>

    </div>
  );
}
