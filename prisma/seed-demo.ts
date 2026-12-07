/**
 * Demo data for the acme-corp workspace (admin@acmecorp.com).
 *   npx tsx prisma/seed-demo.ts          -> seeds only if the workspace has no companies
 *   npx tsx prisma/seed-demo.ts --reset  -> wipes the workspace's CRM data and reseeds
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { computeTotals, formatFullNumber, type CalcLine } from "../src/features/invoicing/calc";
import { markWorkspaceActive } from "../src/features/billing/server/workspace-status";

const prisma = new PrismaClient();
const SLUG = "acme-corp";
const RESET = process.argv.includes("--reset");

const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (d: number, h = 10) => new Date(now - d * DAY + (h - 12) * 3_600_000);
const inDays = (d: number) => new Date(now + d * DAY);
const logo = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

const COMPANIES = [
  { key: "google", name: "Google", domain: "google.com", sector: "Tecnología", country: "Estados Unidos", city: "Mountain View", year: 1998, employees: "1000+", revenue: "> 50M €", status: "CUSTOMER", desc: "Google se especializa en organizar la información del mundo: buscador, publicidad online, cloud (Google Cloud) y Workspace." },
  { key: "microsoft", name: "Microsoft", domain: "microsoft.com", sector: "Tecnología", country: "Estados Unidos", city: "Redmond", year: 1975, employees: "1000+", revenue: "> 50M €", status: "CUSTOMER", desc: "Microsoft desarrolla, licencia y da soporte a software, servicios cloud (Azure), dispositivos y soluciones de productividad como Microsoft 365." },
  { key: "disney", name: "Disney", domain: "disney.com", sector: "Entretenimiento", country: "Estados Unidos", city: "Burbank", year: 1923, employees: "1000+", revenue: "> 50M €", status: "PROSPECT", desc: "Disney es un conglomerado global de entretenimiento: estudios, parques temáticos, cadenas de televisión y la plataforma Disney+." },
  { key: "apple", name: "Apple", domain: "apple.com", sector: "Tecnología", country: "Estados Unidos", city: "Cupertino", year: 1976, employees: "1000+", revenue: "> 50M €", status: "PROSPECT", desc: "Apple diseña y fabrica dispositivos de consumo (iPhone, Mac, iPad), software y servicios como App Store, iCloud y Apple Music." },
  { key: "united", name: "United Airlines", domain: "united.com", sector: "Aerolíneas", country: "Estados Unidos", city: "Chicago", year: 1926, employees: "1000+", revenue: "> 50M €", status: "ACTIVE", desc: "United Airlines, filial de United Airlines Holdings, opera vuelos nacionales e internacionales con una de las mayores redes del mundo." },
  { key: "paypal", name: "PayPal", domain: "paypal.com", sector: "Fintech", country: "Estados Unidos", city: "San José", year: 1998, employees: "1000+", revenue: "> 50M €", status: "PARTNER", desc: "PayPal ofrece una plataforma digital de pagos para consumidores y comercios, incluyendo Venmo, Braintree y soluciones de checkout." },
  { key: "airbnb", name: "Airbnb", domain: "airbnb.com", sector: "Viajes", country: "Estados Unidos", city: "San Francisco", year: 2008, employees: "1000+", revenue: "> 50M €", status: "PROSPECT", desc: "Airbnb es el mayor marketplace comunitario de alojamientos y experiencias, conectando anfitriones y viajeros en más de 190 países." },
  { key: "lvmh", name: "LVMH", domain: "lvmh.com", sector: "Lujo", country: "Francia", city: "París", year: 1987, employees: "1000+", revenue: "> 50M €", status: "ACTIVE", desc: "LVMH, líder mundial del lujo, agrupa más de 75 maisons en moda, marroquinería, vinos y licores, perfumería, relojería y joyería." },
  { key: "mercadona", name: "Mercadona", domain: "mercadona.es", sector: "Distribución", country: "España", city: "Valencia", year: 1977, employees: "1000+", revenue: "> 50M €", status: "CUSTOMER", desc: "Cadena de supermercados líder en España y Portugal, con modelo de marca propia y fuerte foco en la logística." },
  { key: "iberdrola", name: "Iberdrola", domain: "iberdrola.com", sector: "Energía", country: "España", city: "Bilbao", year: 1992, employees: "1000+", revenue: "> 50M €", status: "PROSPECT", desc: "Grupo energético global, líder en renovables y redes eléctricas, presente en España, Reino Unido, EE. UU., Brasil y México." },
  { key: "telefonica", name: "Telefónica", domain: "telefonica.com", sector: "Telecomunicaciones", country: "España", city: "Madrid", year: 1924, employees: "1000+", revenue: "> 50M €", status: "CUSTOMER", desc: "Operadora de telecomunicaciones con marcas como Movistar, O2 y Vivo; servicios de conectividad, cloud y ciberseguridad para empresas." },
  { key: "inditex", name: "Inditex", domain: "inditex.com", sector: "Moda", country: "España", city: "Arteixo", year: 1985, employees: "1000+", revenue: "> 50M €", status: "ACTIVE", desc: "Grupo de distribución de moda (Zara, Pull&Bear, Massimo Dutti, Bershka…) con un modelo integrado de diseño, producción y logística." },
  { key: "glovo", name: "Glovo", domain: "glovoapp.com", sector: "Delivery", country: "España", city: "Barcelona", year: 2015, employees: "1000+", revenue: "> 50M €", status: "PROSPECT", desc: "Plataforma de entrega a domicilio multicategoría: restaurantes, supermercados, farmacia y tiendas locales en más de 20 países." },
  { key: "factorial", name: "Factorial", domain: "factorialhr.com", sector: "Software", country: "España", city: "Barcelona", year: 2016, employees: "501-1000", revenue: "10M-50M €", status: "PARTNER", desc: "Software de recursos humanos para pymes: fichaje, vacaciones, nóminas, evaluaciones de desempeño y gestión documental." },
  { key: "holaluz", name: "Holaluz", domain: "holaluz.com", sector: "Energía", country: "España", city: "Barcelona", year: 2010, employees: "201-500", revenue: "> 50M €", status: "PROSPECT", desc: "Comercializadora de electricidad 100% renovable y autoconsumo solar, con foco en la comunidad de clientes generadores." },
];

const PEOPLE: [string, string, string, string, string][] = [
  // company, name, lastName, jobTitle, city
  ["google", "Sara", "Molina", "Head of Partnerships EMEA", "Madrid"],
  ["google", "Daniel", "Ortega", "Cloud Account Executive", "Madrid"],
  ["microsoft", "Elena", "Navarro", "Directora de Compras", "Madrid"],
  ["microsoft", "Pablo", "Herrera", "Partner Manager", "Barcelona"],
  ["disney", "Lucía", "Castro", "Marketing Director Iberia", "Madrid"],
  ["apple", "Marcos", "Vidal", "Enterprise Sales", "Madrid"],
  ["united", "Andrea", "Romero", "Corporate Travel Lead", "Chicago"],
  ["paypal", "Hugo", "Serrano", "Business Development", "Barcelona"],
  ["paypal", "Claudia", "Iglesias", "Integrations Manager", "Barcelona"],
  ["airbnb", "Martina", "Gil", "Head of Operations Spain", "Barcelona"],
  ["lvmh", "Julien", "Moreau", "Digital Transformation Lead", "París"],
  ["mercadona", "Javier", "Martínez", "Director de Sistemas", "Valencia"],
  ["mercadona", "Carmen", "Ruiz", "Responsable de Logística", "Valencia"],
  ["iberdrola", "Iker", "Etxeberria", "Responsable de Innovación", "Bilbao"],
  ["telefonica", "Raquel", "Domínguez", "Key Account Manager", "Madrid"],
  ["telefonica", "Sergio", "Blanco", "CTO Empresas", "Madrid"],
  ["inditex", "Noelia", "Fernández", "Directora de e-commerce", "A Coruña"],
  ["glovo", "Álvaro", "Prieto", "VP Partnerships", "Barcelona"],
  ["glovo", "Irene", "Santos", "Growth Manager", "Barcelona"],
  ["factorial", "Bernat", "Puig", "Head of Alliances", "Barcelona"],
  ["holaluz", "Paula", "Rovira", "Directora Comercial", "Barcelona"],
  ["holaluz", "Óscar", "Ramos", "Responsable B2B", "Barcelona"],
];

const LEADS: { name: string; company: string; person?: number; status: string; value: number; due: number; source: string; owner: 0 | 1 | 2; createdDaysAgo: number; desc?: string; lostReason?: string; closedDaysAgo?: number }[] = [
  { name: "Licencias CRM equipo comercial", company: "mercadona", person: 11, status: "NEGOTIATION", value: 48000, due: 12, source: "Inbound", owner: 0, createdDaysAgo: 45, desc: "120 usuarios comerciales. Piden integración con su ERP y SSO. Competimos con Salesforce." },
  { name: "Migración a cloud — fase 2", company: "telefonica", person: 15, status: "PROPOSAL", value: 92000, due: 25, source: "Referido", owner: 1, createdDaysAgo: 30, desc: "Ampliación del proyecto de 2025. Decisión en comité de inversiones." },
  { name: "Piloto de automatización de ventas", company: "glovo", person: 17, status: "QUALIFIED", value: 22000, due: 40, source: "Evento", owner: 2, createdDaysAgo: 18 },
  { name: "Renovación anual 2027", company: "google", person: 0, status: "NEGOTIATION", value: 36000, due: 6, source: "Outbound", owner: 0, createdDaysAgo: 60 },
  { name: "Integración de pagos en checkout", company: "paypal", person: 8, status: "PROPOSAL", value: 18500, due: 20, source: "Partner", owner: 1, createdDaysAgo: 22 },
  { name: "Programa de partners Iberia", company: "microsoft", person: 3, status: "PROSPECTING", value: 15000, due: 55, source: "Partner", owner: 2, createdDaysAgo: 9 },
  { name: "Campaña lanzamiento temporada", company: "disney", person: 4, status: "QUALIFIED", value: 64000, due: 35, source: "Web", owner: 0, createdDaysAgo: 14 },
  { name: "Plataforma de reservas corporativas", company: "united", person: 6, status: "PROSPECTING", value: 27000, due: 70, source: "Outbound", owner: 1, createdDaysAgo: 5 },
  { name: "Autoconsumo solar para oficinas", company: "holaluz", person: 20, status: "PROPOSAL", value: 12800, due: 15, source: "Inbound", owner: 2, createdDaysAgo: 26 },
  { name: "Gestión de anfitriones premium", company: "airbnb", person: 9, status: "LEAD", value: 33000, due: 80, source: "Web", owner: 0, createdDaysAgo: 3 },
  { name: "Portal de proveedores", company: "inditex", person: 16, status: "WON", value: 54000, due: -10, source: "Referido", owner: 0, createdDaysAgo: 75, closedDaysAgo: 8 },
  { name: "Consultoría de onboarding RRHH", company: "factorial", person: 19, status: "WON", value: 9600, due: -20, source: "Partner", owner: 1, createdDaysAgo: 50, closedDaysAgo: 18 },
  { name: "Analítica de clientes retail", company: "lvmh", person: 10, status: "WON", value: 71000, due: -40, source: "Evento", owner: 2, createdDaysAgo: 120, closedDaysAgo: 41 },
  { name: "Licencias Mac para diseño", company: "apple", person: 5, status: "LOST", value: 21000, due: -15, source: "Outbound", owner: 1, createdDaysAgo: 60, closedDaysAgo: 16, lostReason: "Eligieron proveedor con financiación propia" },
  { name: "Gestión de puntos de recarga", company: "iberdrola", person: 13, status: "QUALIFIED", value: 41000, due: 28, source: "Inbound", owner: 0, createdDaysAgo: 11 },
  { name: "Ampliación usuarios logística", company: "mercadona", person: 12, status: "PROSPECTING", value: 8400, due: 45, source: "Inbound", owner: 2, createdDaysAgo: 2 },
];

const PROB: Record<string, number> = { LEAD: 5, PROSPECTING: 10, QUALIFIED: 30, PROPOSAL: 50, NEGOTIATION: 75, WON: 100, LOST: 0 };
const STAGE_LABEL: Record<string, string> = { LEAD: "Lead", PROSPECTING: "Prospección", QUALIFIED: "Cualificada", PROPOSAL: "Propuesta enviada", NEGOTIATION: "Negociación", WON: "Ganada", LOST: "Perdida" };

async function main() {
  // Run `npm run seed` first: it creates the acme-corp workspace and admin user.
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: SLUG } });
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@acmecorp.com" } });

  // Demo workspace: active subscription that never expires (no trial banner, never read-only).
  await markWorkspaceActive(tenant.id, prisma);

  const existing = await prisma.company.count({ where: { tenantId: tenant.id } });
  if (existing > 0 && !RESET) {
    console.log(`acme-corp already has ${existing} companies. Use --reset to regenerate demo data.`);
    return;
  }

  if (RESET) {
    console.log("Resetting acme-corp CRM data…");
    await prisma.$transaction([
      prisma.invoice.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.billingSettings.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.aiChat.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.activity.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.note.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.emailActivity.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.task.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.lead.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.person.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.company.deleteMany({ where: { tenantId: tenant.id } }),
    ]);
  }

  // Team
  if (!admin.name || admin.name === "Admin User") await prisma.user.update({ where: { id: admin.id }, data: { name: "Admin Acme" } });
  const hash = await bcrypt.hash("admin123", 10);
  const teammates = [];
  for (const [name, email, role] of [
    ["Laura Martín", "laura@acmecorp.com", "MANAGER"],
    ["Javier López", "javier@acmecorp.com", "MEMBER"],
  ] as const) {
    const u = await prisma.user.upsert({ where: { email }, update: { name }, create: { name, email, passwordHash: hash } });
    await prisma.membership.upsert({
      where: { userId_tenantId: { userId: u.id, tenantId: tenant.id } },
      update: { role },
      create: { userId: u.id, tenantId: tenant.id, role, canDelete: role === "MANAGER", canExport: true },
    });
    teammates.push(u);
  }
  const team = [admin, ...teammates];

  const act = (entityType: string, entityId: string, type: string, summary: string, actorId: string, createdAt: Date, data?: object) =>
    prisma.activity.create({ data: { tenantId: tenant.id, entityType, entityId, type, summary, actorId, createdAt, data } });

  // Companies
  const companyId: Record<string, string> = {};
  for (const [i, c] of COMPANIES.entries()) {
    const created = daysAgo(140 - i * 7);
    const rec = await prisma.company.create({
      data: {
        tenantId: tenant.id,
        name: c.name,
        legalName: c.country === "España" ? `${c.name} S.A.` : null,
        website: `https://${c.domain}`,
        logoUrl: logo(c.domain),
        email: `contacto@${c.domain}`,
        sector: c.sector,
        addressCountry: c.country,
        addressCity: c.city,
        foundationYear: c.year,
        employeeCount: c.employees,
        revenueRange: c.revenue,
        status: c.status,
        notes: c.desc,
        companyType: c.country === "España" ? "SA" : "Otro",
        taxId: c.country === "España" ? `A${String(10000000 + i * 7919).slice(0, 8)}` : null,
        ownerId: team[i % 3].id,
        createdAt: created,
      },
    });
    companyId[c.key] = rec.id;
    await act("COMPANY", rec.id, "CREATED", "creó la empresa", team[i % 3].id, created);
  }

  // People
  const personIds: string[] = [];
  for (const [i, [ck, name, lastName, jobTitle, city]] of PEOPLE.entries()) {
    const domain = COMPANIES.find((c) => c.key === ck)!.domain;
    const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const created = daysAgo(120 - i * 4);
    const rec = await prisma.person.create({
      data: {
        tenantId: tenant.id,
        companyId: companyId[ck],
        name,
        lastName,
        jobTitle,
        city,
        email: `${slug(name)}.${slug(lastName)}@${domain}`,
        phone: `+34 6${String(10000000 + i * 4523117).slice(0, 2)} ${String(100 + i * 37).slice(0, 3)} ${String(1000 + i * 271).slice(0, 3)}`,
        linkedinUrl: `https://www.linkedin.com/in/${slug(name)}-${slug(lastName)}`,
        ownerId: team[i % 3].id,
        createdAt: created,
      },
    });
    personIds.push(rec.id);
    await act("PERSON", rec.id, "CREATED", "creó el contacto", team[i % 3].id, created);
    await act("COMPANY", companyId[ck], "LINKED", `añadió a ${name} ${lastName} como contacto`, team[i % 3].id, created, { personId: rec.id });
  }

  // Opportunities
  const leadIds: string[] = [];
  for (const l of LEADS) {
    const owner = team[l.owner];
    const created = daysAgo(l.createdDaysAgo);
    const rec = await prisma.lead.create({
      data: {
        tenantId: tenant.id,
        name: l.name,
        companyId: companyId[l.company],
        personId: l.person !== undefined ? personIds[l.person] : null,
        status: l.status,
        probability: PROB[l.status],
        value: l.value,
        source: l.source,
        dueDate: inDays(l.due),
        notes: l.desc ?? null,
        lostReason: l.lostReason ?? null,
        closedAt: l.closedDaysAgo !== undefined ? daysAgo(l.closedDaysAgo, 16) : null,
        ownerId: owner.id,
        createdAt: created,
      },
    });
    leadIds.push(rec.id);
    await act("LEAD", rec.id, "CREATED", "creó la oportunidad", owner.id, created);
    await act("COMPANY", companyId[l.company], "LINKED", `abrió la oportunidad ${l.name}`, owner.id, created, { leadId: rec.id });
    // Stage history
    const path = ["PROSPECTING", "QUALIFIED", "PROPOSAL", "NEGOTIATION"];
    const target = l.status === "WON" || l.status === "LOST" ? path.length : path.indexOf(l.status);
    for (let s = 1; s <= Math.min(target, path.length - 1); s++) {
      const when = new Date(created.getTime() + ((now - created.getTime()) * s) / (target + 2));
      await act("LEAD", rec.id, "STAGE_CHANGED", `movió la oportunidad a ${STAGE_LABEL[path[s]]}`, owner.id, when, { field: "status", value: path[s] });
    }
    if (l.closedDaysAgo !== undefined) {
      await act("LEAD", rec.id, "STAGE_CHANGED", `movió la oportunidad a ${STAGE_LABEL[l.status]}`, owner.id, daysAgo(l.closedDaysAgo, 16), { field: "status", value: l.status });
    }
  }

  // Tasks
  const TASKS: [string, number | null, number, "COMPANY" | "PERSON" | "LEAD" | null, number, boolean][] = [
    // title, due (days from now), assignee idx, record type, record idx, completed
    ["Enviar propuesta revisada a Mercadona", 0, 0, "LEAD", 0, false],
    ["Llamada de seguimiento con Raquel (Telefónica)", 1, 1, "PERSON", 14, false],
    ["Preparar demo para Glovo", 3, 2, "LEAD", 2, false],
    ["Revisar contrato de renovación de Google", -2, 0, "LEAD", 3, false],
    ["Confirmar requisitos técnicos de PayPal", 2, 1, "LEAD", 4, false],
    ["Agendar reunión con Microsoft Partners", 5, 2, "COMPANY", 1, false],
    ["Mandar caso de éxito a Disney", 4, 0, "LEAD", 6, false],
    ["Investigar stakeholders de United Airlines", 8, 1, "COMPANY", 4, false],
    ["Presupuesto de instalación solar (Holaluz)", -1, 2, "LEAD", 8, false],
    ["Primer contacto con Airbnb", 6, 0, "LEAD", 9, false],
    ["Kick-off del portal de proveedores (Inditex)", -5, 0, "LEAD", 10, true],
    ["Factura de consultoría Factorial", -12, 1, "LEAD", 11, true],
    ["Actualizar previsión trimestral", 0, 0, null, 0, false],
    ["Preparar QBR con LVMH", 14, 2, "COMPANY", 7, false],
    ["Enviar NDA a Iberdrola", 1, 0, "LEAD", 14, false],
    ["Revisar pipeline con el equipo", 7, 0, null, 0, false],
    ["Post-mortem oportunidad Apple", -14, 1, "LEAD", 13, true],
  ];
  const recordId = (t: "COMPANY" | "PERSON" | "LEAD", i: number) =>
    t === "COMPANY" ? Object.values(companyId)[i] : t === "PERSON" ? personIds[i] : leadIds[i];
  for (const [i, [title, due, who, type, idx, done]] of TASKS.entries()) {
    const created = daysAgo(20 - i);
    const task = await prisma.task.create({
      data: {
        tenantId: tenant.id,
        title,
        dueDate: due === null ? null : new Date(new Date(inDays(due)).setUTCHours(12, 0, 0, 0)),
        assigneeId: team[who].id,
        relatedEntityType: type,
        relatedEntityId: type ? recordId(type, idx) : null,
        status: done ? "COMPLETED" : "TODO",
        completedAt: done ? daysAgo(Math.abs(due ?? 1)) : null,
        createdAt: created,
      },
    });
    if (type) {
      await act(type, recordId(type, idx), "TASK_CREATED", `creó la tarea «${title}»`, team[who].id, created, { taskId: task.id });
      if (done) await act(type, recordId(type, idx), "TASK_COMPLETED", `completó la tarea «${title}»`, team[who].id, daysAgo(Math.abs(due ?? 1)), { taskId: task.id });
    }
  }

  // Notes
  const NOTES: ["COMPANY" | "PERSON" | "LEAD", number, number, string, number][] = [
    ["LEAD", 0, 0, "Reunión con Javier (Sistemas): el bloqueo principal es la integración con su ERP. Les encaja el plan anual si incluimos 2 sesiones de formación.", 6],
    ["LEAD", 0, 2, "Carmen confirma que logística también lo usaría (30 usuarios más). Abrir oportunidad aparte.", 3],
    ["LEAD", 1, 1, "Telefónica pide desglosar la propuesta por fases y añadir SLA 99,9%.", 9],
    ["COMPANY", 10, 1, "Cuenta estratégica. Contacto principal: Raquel Domínguez. Ciclo de compra largo (comité trimestral).", 40],
    ["LEAD", 3, 0, "Google quiere mantener precio 2026. Ofrecer descuento del 5% por pago anual anticipado.", 4],
    ["PERSON", 17, 2, "Álvaro prefiere WhatsApp antes que email. Muy orientado a datos: llevar métricas de casos similares.", 12],
    ["LEAD", 13, 1, "Perdida: el cliente necesitaba financiación a 36 meses que no ofrecemos. Revisar con partners de leasing.", 16],
    ["COMPANY", 7, 2, "LVMH gestiona cada maison con bastante autonomía: buscar sponsor por marca.", 50],
    ["LEAD", 8, 2, "Visita técnica a la oficina de Barcelona hecha. 40 placas, retorno estimado 5 años.", 7],
    ["PERSON", 0, 0, "Sara nos presentó al equipo de Cloud. Buena relación; mantener contacto mensual.", 22],
  ];
  for (const [type, idx, who, content, ago] of NOTES) {
    const id = recordId(type, idx);
    const created = daysAgo(ago, 15);
    const note = await prisma.note.create({ data: { tenantId: tenant.id, entityType: type, entityId: id, content, authorId: team[who].id, createdAt: created } });
    await act(type, id, "NOTE_ADDED", "añadió una nota", team[who].id, created, { noteId: note.id, preview: content.slice(0, 140) });
  }

  // Emails
  const EMAILS: [number, number | null, string, string, "OUTBOUND" | "INBOUND", number][] = [
    [11, 0, "Propuesta CRM — versión revisada", "Hola Javier,\n\nTe adjunto la propuesta revisada con la integración con vuestro ERP y las dos sesiones de formación incluidas.\n\n¿Te encaja que lo veamos el jueves?\n\nUn saludo.", "OUTBOUND", 2],
    [11, 0, "Re: Propuesta CRM — versión revisada", "Gracias. El jueves a las 10:00 nos va bien. Invitaré también a Carmen.\n\nJavier", "INBOUND", 1],
    [14, 1, "Fase 2 — desglose por fases", "Hola Raquel,\n\nComo comentamos, te enviamos el desglose por fases con el SLA solicitado.\n\nSaludos.", "OUTBOUND", 8],
    [0, 3, "Renovación 2027", "Hola Sara,\n\nTe paso las condiciones de renovación con el descuento por pago anual.\n\nQuedo atento.", "OUTBOUND", 4],
    [17, 2, "Demo personalizada", "Hola Álvaro,\n\n¿Te viene bien una demo de 30 minutos la semana que viene? Llevaré métricas de clientes de delivery.\n\nGracias.", "OUTBOUND", 5],
    [8, 4, "Documentación de la API", "Hola Claudia,\n\nAquí tienes la documentación técnica para la integración.\n\nUn saludo.", "OUTBOUND", 10],
    [20, 8, "Presupuesto instalación solar", "Hola Paula,\n\nTras la visita técnica, os enviamos el presupuesto definitivo.\n\nSaludos.", "OUTBOUND", 6],
  ];
  for (const [p, l, subject, body, direction, ago] of EMAILS) {
    const person = await prisma.person.findUnique({ where: { id: personIds[p] } });
    const sent = daysAgo(ago, 11);
    const email = await prisma.emailActivity.create({
      data: {
        tenantId: tenant.id,
        personId: personIds[p],
        companyId: person?.companyId,
        leadId: l !== null ? leadIds[l] : null,
        authorId: admin.id,
        direction,
        status: direction === "INBOUND" ? "LOGGED" : "SENT",
        fromEmail: direction === "INBOUND" ? person?.email : "admin@acmecorp.com",
        toEmail: direction === "INBOUND" ? "admin@acmecorp.com" : person?.email,
        subject,
        body,
        sentAt: sent,
        createdAt: sent,
      },
    });
    const summary = direction === "INBOUND" ? `registró un email recibido «${subject}»` : `envió el email «${subject}»`;
    await act("PERSON", personIds[p], "EMAIL_LOGGED", summary, admin.id, sent, { emailId: email.id, preview: body.slice(0, 140) });
    if (l !== null) await act("LEAD", leadIds[l], "EMAIL_LOGGED", summary, admin.id, sent, { emailId: email.id, preview: body.slice(0, 140) });
  }


  // ------------------------------- Facturación -------------------------------
  await prisma.tenant.update({
    where: { id: tenant.id },
    data: { modules: Array.from(new Set([...(tenant.modules ?? []), "billing"])) },
  });
  const settings = await prisma.billingSettings.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: {
      tenantId: tenant.id,
      legalName: "Acme Corporation S.L.",
      taxId: "B12345674",
      address: "Calle de Alcalá 123, 4º",
      city: "Madrid",
      province: "Madrid",
      zip: "28009",
      country: "España",
      email: "facturacion@acmecorp.com",
      phone: "+34 910 000 000",
      website: "https://acmecorp.com",
      iban: "ES91 2100 0418 4502 0005 1332",
      paymentTermsDays: 30,
      invoiceFooter: "Inscrita en el Registro Mercantil de Madrid. Gracias por su confianza.",
      quoteTerms: "Precios sin IVA. Validez de la oferta: 30 días. Pago: 50% a la firma y 50% a la entrega.",
      coverTitle: "Propuesta comercial",
      coverSubtitle: "Preparada para su equipo",
      coverColor: "#2f6bff",
      coverIntro: "Gracias por la oportunidad de presentar esta propuesta. A continuación detallamos el alcance, la inversión y las condiciones.",
    },
  });
  const issuerAddress = `${settings.address}, ${settings.zip} ${settings.city}, ${settings.country}`;
  const madrid = (d: Date) => {
    const p = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(d);
    const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
    return `${g("day")}-${g("month")}-${g("year")}`;
  };
  const hashOf = (fullNumber: string, issueDate: Date, type: string, vat: number, total: number, prev: string | null) =>
    createHash("sha256")
      .update(
        [
          `IDEmisorFactura=${settings.taxId}`,
          `NumSerieFactura=${fullNumber}`,
          `FechaExpedicionFactura=${madrid(issueDate)}`,
          `TipoFactura=${type === "RECTIFYING" ? "R1" : "F1"}`,
          `CuotaTotal=${vat.toFixed(2)}`,
          `ImporteTotal=${total.toFixed(2)}`,
          `Huella=${prev ?? ""}`,
        ].join("&"),
        "utf8"
      )
      .digest("hex")
      .toUpperCase();

  type L = { d: string; q: number; p: number; disc?: number; vat?: number };
  let prevHash: string | null = null;
  const counters: Record<string, number> = {};
  const nextNum = (series: string, year: number) => {
    const k = `${series}${year}`;
    counters[k] = (counters[k] ?? 0) + 1;
    return { number: counters[k], fullNumber: formatFullNumber(series, year, counters[k]) };
  };

  async function makeDoc(o: {
    kind: "INVOICE" | "QUOTE";
    company: string;
    lead?: number;
    lines: L[];
    irpf?: number;
    status: string;
    issuedDaysAgo?: number;
    dueInDays?: number;
    paid?: number;
    title?: string;
  }) {
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId[o.company] } });
    const calcLines: CalcLine[] = o.lines.map((l) => ({ quantity: l.q, unitPrice: l.p, discountPct: l.disc ?? 0, vatRate: l.vat ?? 21 }));
    const t = computeTotals(calcLines, o.irpf ?? 0);
    const issued = o.kind === "QUOTE" || o.status !== "DRAFT";
    const issueDate = o.issuedDaysAgo !== undefined ? daysAgo(o.issuedDaysAgo, 10) : null;
    const year = (issueDate ?? new Date()).getFullYear();
    const series = o.kind === "QUOTE" ? settings.quoteSeries : settings.invoiceSeries;
    const num = issued ? nextNum(series, year) : null;
    let hash: string | null = null;
    let previousHash: string | null = null;
    if (o.kind === "INVOICE" && issued && num && issueDate) {
      previousHash = prevHash;
      hash = hashOf(num.fullNumber, issueDate, "ORDINARY", t.vatTotal, t.total, previousHash);
      prevHash = hash;
    }
    const doc = await prisma.invoice.create({
      data: {
        tenantId: tenant.id,
        kind: o.kind,
        type: "ORDINARY",
        status: o.status,
        series,
        year: num ? year : null,
        number: num?.number ?? null,
        fullNumber: num?.fullNumber ?? null,
        issueDate,
        dueDate: o.kind === "INVOICE" && issueDate ? new Date(issueDate.getTime() + (o.dueInDays ?? 30) * DAY) : null,
        validUntil: o.kind === "QUOTE" && issueDate ? new Date(issueDate.getTime() + settings.quoteValidityDays * DAY) : null,
        companyId: company.id,
        leadId: o.lead !== undefined ? leadIds[o.lead] : null,
        clientName: company.legalName || company.name,
        clientTaxId: company.taxId ?? "B87654321",
        clientAddress: company.address ?? "Calle Mayor 1",
        clientCity: company.addressCity,
        clientZip: company.addressZip,
        clientCountry: company.addressCountry,
        clientEmail: company.email,
        issuerName: issued ? settings.legalName : null,
        issuerTaxId: issued ? settings.taxId : null,
        issuerAddress: issued ? issuerAddress : null,
        issuerEmail: issued ? settings.email : null,
        issuerPhone: issued ? settings.phone : null,
        issuerIban: issued ? settings.iban : null,
        irpfRate: o.irpf ?? 0,
        subtotal: t.subtotal,
        discountTotal: t.discountTotal,
        taxBase: t.taxBase,
        vatTotal: t.vatTotal,
        irpfTotal: t.irpfTotal,
        total: t.total,
        paidAmount: o.paid ?? 0,
        paidAt: o.status === "PAID" && issueDate ? new Date(issueDate.getTime() + 12 * DAY) : null,
        paymentMethod: settings.paymentMethod,
        title: o.title ?? null,
        terms: o.kind === "QUOTE" ? settings.quoteTerms : null,
        notes: null, // the billing footer is printed from settings; don't duplicate it in notes
        showCover: o.kind === "QUOTE",
        coverTitle: o.kind === "QUOTE" ? settings.coverTitle : null,
        coverSubtitle: o.kind === "QUOTE" ? `Para ${company.name}` : null,
        coverColor: o.kind === "QUOTE" ? settings.coverColor : null,
        coverIntro: o.kind === "QUOTE" ? settings.coverIntro : null,
        hash,
        previousHash,
        sentAt: o.status === "SENT" || o.status === "ACCEPTED" ? issueDate : null,
        createdById: admin.id,
        createdAt: issueDate ?? daysAgo(1),
        lines: { create: o.lines.map((l, i) => ({ position: i, description: l.d, quantity: l.q, unitPrice: l.p, discountPct: l.disc ?? 0, vatRate: l.vat ?? 21 })) },
      },
    });
    if (o.paid && issueDate) {
      await prisma.invoicePayment.create({
        data: { invoiceId: doc.id, amount: o.paid, date: new Date(issueDate.getTime() + 12 * DAY), method: "Transferencia bancaria" },
      });
    }
    const label = o.kind === "QUOTE" ? `el presupuesto ${num?.fullNumber}` : num ? `la factura ${num.fullNumber}` : "un borrador de factura";
    await act("COMPANY", company.id, "INVOICE", `creó ${label}`, admin.id, issueDate ?? daysAgo(1), { invoiceId: doc.id });
    if (o.lead !== undefined) await act("LEAD", leadIds[o.lead], "INVOICE", `creó ${label}`, admin.id, issueDate ?? daysAgo(1), { invoiceId: doc.id });
    return doc;
  }

  // Invoices (chronological so numbering and the hash chain follow issue order)
  const lvmh = await makeDoc({ kind: "INVOICE", company: "lvmh", lead: 12, status: "ISSUED", issuedDaysAgo: 40, title: "Analítica de clientes retail",
    lines: [{ d: "Licencias plataforma de analítica (12 meses)", q: 1, p: 48000 }, { d: "Implantación y formación", q: 46, p: 500 }] });
  await prisma.invoice.update({ where: { id: lvmh.id }, data: { status: "PAID", paidAmount: lvmh.total, paidAt: daysAgo(28) } });
  await prisma.invoicePayment.create({ data: { invoiceId: lvmh.id, amount: lvmh.total, date: daysAgo(28), method: "Transferencia bancaria" } });
  await makeDoc({ kind: "INVOICE", company: "factorial", lead: 11, status: "ISSUED", issuedDaysAgo: 18, dueInDays: 15, irpf: 15, title: "Consultoría de onboarding RRHH",
    lines: [{ d: "Consultoría de onboarding (horas)", q: 48, p: 200 }] });
  await makeDoc({ kind: "INVOICE", company: "inditex", lead: 10, status: "ISSUED", issuedDaysAgo: 8, paid: 20000, title: "Portal de proveedores",
    lines: [{ d: "Desarrollo portal de proveedores — hito 1", q: 1, p: 30000 }, { d: "Desarrollo portal de proveedores — hito 2", q: 1, p: 24000 }, { d: "Soporte premium (3 meses)", q: 3, p: 600, disc: 10 }] });
  await makeDoc({ kind: "INVOICE", company: "mercadona", status: "DRAFT", title: "Licencias CRM — anticipo",
    lines: [{ d: "Anticipo 30% licencias CRM equipo comercial", q: 1, p: 14400 }] });

  // Quotes
  await makeDoc({ kind: "QUOTE", company: "mercadona", lead: 0, status: "SENT", issuedDaysAgo: 5, title: "Licencias CRM equipo comercial",
    lines: [{ d: "Licencia CRM — usuario/año", q: 120, p: 360, disc: 10 }, { d: "Integración con ERP", q: 1, p: 6500 }, { d: "Formación (2 sesiones)", q: 2, p: 750 }] });
  await makeDoc({ kind: "QUOTE", company: "telefonica", lead: 1, status: "SENT", issuedDaysAgo: 9, title: "Migración a cloud — fase 2",
    lines: [{ d: "Fase 2A — análisis y diseño", q: 1, p: 22000 }, { d: "Fase 2B — migración", q: 1, p: 58000 }, { d: "SLA 99,9% (12 meses)", q: 12, p: 1000 }] });
  await makeDoc({ kind: "QUOTE", company: "holaluz", lead: 8, status: "ACCEPTED", issuedDaysAgo: 6, title: "Autoconsumo solar para oficinas",
    lines: [{ d: "Placas solares 450W instaladas", q: 40, p: 280, vat: 21 }, { d: "Inversor y monitorización", q: 1, p: 1600 }] });
  await makeDoc({ kind: "QUOTE", company: "glovo", lead: 2, status: "DRAFT", title: "Piloto de automatización de ventas",
    lines: [{ d: "Piloto 3 meses (20 usuarios)", q: 1, p: 18000 }, { d: "Configuración inicial", q: 1, p: 4000 }] });

  const counts = await Promise.all([
    prisma.company.count({ where: { tenantId: tenant.id } }),
    prisma.person.count({ where: { tenantId: tenant.id } }),
    prisma.lead.count({ where: { tenantId: tenant.id } }),
    prisma.task.count({ where: { tenantId: tenant.id } }),
    prisma.note.count({ where: { tenantId: tenant.id } }),
    prisma.emailActivity.count({ where: { tenantId: tenant.id } }),
    prisma.activity.count({ where: { tenantId: tenant.id } }),
    prisma.invoice.count({ where: { tenantId: tenant.id, kind: "INVOICE" } }),
    prisma.invoice.count({ where: { tenantId: tenant.id, kind: "QUOTE" } }),
  ]);
  console.log(
    `Demo ready: ${counts[0]} empresas, ${counts[1]} personas, ${counts[2]} oportunidades, ${counts[3]} tareas, ${counts[4]} notas, ${counts[5]} emails, ${counts[6]} actividades, ${counts[7]} facturas, ${counts[8]} presupuestos.`
  );
  console.log("Usuarios: admin@acmecorp.com, laura@acmecorp.com, javier@acmecorp.com (contraseña admin123)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
