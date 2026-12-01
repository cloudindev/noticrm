/**
 * Demo workspace "Spacio Soluciones" for Roberto Fernández.
 *   npx tsx prisma/seed-spacio.ts          → creates it if missing (idempotent)
 *   npx tsx prisma/seed-spacio.ts --reset  → wipes its CRM/billing data and regenerates it
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { computeTotals, formatFullNumber, type CalcLine } from "../src/features/invoicing/calc";
import { markWorkspaceActive } from "../src/features/billing/server/workspace-status";

const prisma = new PrismaClient();
const SLUG = "spacio-soluciones";
const EMAIL = "roberto.fernandez@spaciosoluciones.com";
// The password is not stored in the repo: pass it as SPACIO_PASSWORD (only needed to create/reset the user).
const PASSWORD = process.env.SPACIO_PASSWORD;
const RESET = process.argv.includes("--reset");

const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (d: number, h = 10) => new Date(now - d * DAY + (h - 12) * 3_600_000);
const inDays = (d: number) => new Date(now + d * DAY);
const logo = (domain: string) => `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

const COMPANIES = [
  { key: "poltronafrau", name: "Poltrona Frau", domain: "poltronafrau.com", city: "Tolentino", year: 1912, employees: "501-1000", status: "PARTNER",
    desc: "Fabricante italiano de mobiliario de lujo tapizado en piel desde 1912: sofás, butacas, sillería contract y proyectos a medida para interiores residenciales, hoteles y automoción." },
  { key: "zanotta", name: "Zanotta", domain: "zanotta.com", city: "Nova Milanese", year: 1954, employees: "51-200", status: "PARTNER",
    desc: "Firma italiana de diseño de mobiliario contemporáneo, conocida por piezas icónicas como el puf Sacco y colaboraciones con grandes diseñadores." },
  { key: "giorgetti", name: "Giorgetti", domain: "giorgetti.eu", city: "Meda", year: 1898, employees: "201-500", status: "PARTNER",
    desc: "Casa italiana de mobiliario de alta gama con tradición ebanista: maderas nobles, tapicería artesanal y colecciones completas para residencial y hospitality." },
  { key: "ceccotti", name: "Ceccotti Collezioni", domain: "ceccotticollezioni.it", city: "Cascina", year: 1956, employees: "11-50", status: "ACTIVE",
    desc: "Taller toscano de mobiliario en madera maciza de factura artesanal, con piezas de autor y ediciones limitadas." },
  { key: "classicon", name: "ClassiCon", domain: "classicon.com", city: "Múnich", country: "Alemania", year: 1990, employees: "11-50", status: "ACTIVE",
    desc: "Editora alemana de mobiliario y objetos de diseño, con reediciones de clásicos modernos (Eileen Gray) y piezas de diseñadores contemporáneos." },
  { key: "fontanaarte", name: "FontanaArte", domain: "fontanaarte.com", city: "Milán", year: 1932, employees: "51-200", status: "PARTNER",
    desc: "Marca italiana histórica de iluminación y vidrio de diseño, nacida del encuentro entre Luigi Fontana y Gio Ponti." },
  { key: "salvatori", name: "Salvatori", domain: "salvatori.it", city: "Querceta", year: 1946, employees: "51-200", status: "PROSPECT",
    desc: "Especialista toscano en piedra natural y mármol para arquitectura e interiorismo: revestimientos, baños y piezas de diseño." },
  { key: "ilti", name: "ILTI LUCE", domain: "iltiluce.com", city: "Turín", year: null, employees: "11-50", status: "PROSPECT",
    desc: "Fabricante italiano de iluminación arquitectónica y técnica para retail, museos, hoteles y espacios residenciales." },
];

const ISSUER = {
  legalName: "Juan Roberto Fernández Suárez",
  taxId: "09414855N",
  address: "C/ Sacramento nº 17, 4º D",
  zip: "33008",
  city: "Oviedo",
  province: "Asturias",
  country: "España",
  phone: "+34 625 220 606",
  email: EMAIL,
  website: "https://spaciosoluciones.com",
};

type L = { d: string; q: number; p: number; disc?: number; vat?: number };

const LEADS: { key: string; name: string; company: string; status: string; probability: number; source: string; dueIn: number; createdDaysAgo: number; notes: string;
  quote: { title: string; status: "SENT" | "DRAFT" | "ACCEPTED"; issuedDaysAgo: number; lines: L[] } }[] = [
  {
    key: "showroom",
    name: "Showroom Poltrona Frau Oviedo — diseño e instalación",
    company: "poltronafrau",
    status: "PROPOSAL",
    probability: 50,
    source: "Referido",
    dueIn: 35,
    createdDaysAgo: 21,
    notes: "Espacio de 120 m² en la calle Uría. Quieren inaugurar antes de primavera con la nueva colección de sofás y la línea contract.",
    quote: {
      title: "Showroom Poltrona Frau — interiorismo llave en mano",
      status: "SENT",
      issuedDaysAgo: 6,
      lines: [
        { d: "Proyecto de interiorismo y distribución del showroom (120 m²)", q: 1, p: 6500 },
        { d: "Dirección de obra y coordinación de montaje", q: 1, p: 3200 },
        { d: "Suministro e instalación de revestimientos y mobiliario a medida", q: 1, p: 24800 },
        { d: "Iluminación técnica y escenográfica", q: 1, p: 4000 },
      ],
    },
  },
  {
    key: "corner",
    name: "Corner de iluminación FontanaArte — tienda Gijón",
    company: "fontanaarte",
    status: "NEGOTIATION",
    probability: 75,
    source: "Evento",
    dueIn: 18,
    createdDaysAgo: 34,
    notes: "Corner expositivo de 24 m² dentro de tienda multimarca. Piden revisar el plazo de montaje y un 5% de descuento en el mobiliario expositor.",
    quote: {
      title: "Corner expositivo FontanaArte",
      status: "SENT",
      issuedDaysAgo: 12,
      lines: [
        { d: "Diseño del corner expositivo (24 m²)", q: 1, p: 2400 },
        { d: "Mobiliario expositor a medida en lacado mate", q: 1, p: 6900, disc: 5 },
        { d: "Instalación eléctrica y puntos de luz", q: 1, p: 2100 },
        { d: "Montaje e instalación in situ", q: 1, p: 1400 },
      ],
    },
  },
];

// Fictional contacts (not real employees of these brands).
const CONTACTS: { company: string; name: string; lastName: string; jobTitle: string; city: string; phone: string }[] = [
  { company: "poltronafrau", name: "Giulia", lastName: "Ferretti", jobTitle: "Area Manager España y Portugal", city: "Madrid", phone: "+34 611 482 930" },
  { company: "poltronafrau", name: "Marco", lastName: "Bellini", jobTitle: "Contract Project Manager", city: "Tolentino", phone: "+39 333 418 2207" },
  { company: "zanotta", name: "Chiara", lastName: "Moretti", jobTitle: "Export Sales Manager", city: "Nova Milanese", phone: "+39 347 905 1186" },
  { company: "giorgetti", name: "Luca", lastName: "Galli", jobTitle: "Responsable de Showrooms", city: "Meda", phone: "+39 335 762 4410" },
  { company: "giorgetti", name: "Elena", lastName: "Rinaldi", jobTitle: "Customer Service", city: "Meda", phone: "+39 0362 75 2300" },
  { company: "ceccotti", name: "Paolo", lastName: "Martini", jobTitle: "Director Comercial", city: "Cascina", phone: "+39 338 214 9075" },
  { company: "classicon", name: "Anna", lastName: "Hoffmann", jobTitle: "Sales Manager Southern Europe", city: "Múnich", phone: "+49 151 2384 6610" },
  { company: "fontanaarte", name: "Sara", lastName: "Colombo", jobTitle: "Key Account Manager", city: "Milán", phone: "+39 340 671 8823" },
  { company: "fontanaarte", name: "Davide", lastName: "Ricci", jobTitle: "Lighting Designer", city: "Milán", phone: "+39 349 552 0391" },
  { company: "salvatori", name: "Francesca", lastName: "Lombardi", jobTitle: "Architecture & Design Specialist", city: "Querceta", phone: "+39 0584 76 9333" },
  { company: "ilti", name: "Matteo", lastName: "Conti", jobTitle: "Responsable de Exportación", city: "Turín", phone: "+39 331 908 4472" },
];

const DOMAINS: Record<string, string> = Object.fromEntries(COMPANIES.map((c) => [c.name, c.domain]));
const keyOf: Record<string, string> = Object.fromEntries(COMPANIES.map((c) => [c.key, c.name]));
const ascii = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Adds contacts and a few tasks when the workspace has none yet. Safe to run repeatedly. */
async function addContactsAndTasks(tenantId: string, userId: string) {
  const companies = await prisma.company.findMany({ where: { tenantId }, select: { id: true, name: true } });
  const companyIdByKey = Object.fromEntries(
    Object.entries(keyOf).map(([key, name]) => [key, companies.find((c) => c.name === name)?.id]).filter(([, id]) => id)
  ) as Record<string, string>;
  const leads = await prisma.lead.findMany({ where: { tenantId }, select: { id: true, name: true, companyId: true } });
  const leadFor = (key: string) => leads.find((l) => l.companyId === companyIdByKey[key]);
  const act = (entityType: string, entityId: string, type: string, summary: string, createdAt: Date, data?: object) =>
    prisma.activity.create({ data: { tenantId, entityType, entityId, type, summary, actorId: userId, createdAt, data } });

  const personId: Record<string, string> = {};
  if ((await prisma.person.count({ where: { tenantId } })) === 0) {
    for (const [i, c] of CONTACTS.entries()) {
      const cid = companyIdByKey[c.company];
      if (!cid) continue;
      const created = daysAgo(55 - i * 4);
      const rec = await prisma.person.create({
        data: {
          tenantId,
          companyId: cid,
          name: c.name,
          lastName: c.lastName,
          jobTitle: c.jobTitle,
          city: c.city,
          phone: c.phone,
          email: `${ascii(c.name)}.${ascii(c.lastName)}@${DOMAINS[keyOf[c.company]]}`,
          ownerId: userId,
          createdAt: created,
        },
      });
      personId[`${c.company}:${c.name}`] = rec.id;
      await act("PERSON", rec.id, "CREATED", "creó el contacto", created);
      await act("COMPANY", cid, "LINKED", `añadió a ${c.name} ${c.lastName} como contacto`, created, { personId: rec.id });
    }
    // Main contact on each opportunity.
    const showroom = leadFor("poltronafrau");
    if (showroom) await prisma.lead.update({ where: { id: showroom.id }, data: { personId: personId["poltronafrau:Giulia"] } });
    const corner = leadFor("fontanaarte");
    if (corner) await prisma.lead.update({ where: { id: corner.id }, data: { personId: personId["fontanaarte:Sara"] } });
    console.log(`+ ${Object.keys(personId).length} contactos`);
  }

  if ((await prisma.task.count({ where: { tenantId } })) === 0) {
    const showroom = leadFor("poltronafrau");
    const corner = leadFor("fontanaarte");
    const tasks = [
      { title: "Llamar a Giulia Ferretti para repasar la propuesta del showroom", description: "Confirmar fecha de inauguración y si aceptan el reparto de pagos 40/40/20.",
        priority: "HIGH", dueDate: inDays(1), type: "LEAD", id: showroom?.id },
      { title: "Enviar muestras de lacado mate para el corner de FontanaArte", description: "Tres acabados: blanco roto, gris piedra y negro. Incluir la ficha técnica.",
        priority: "MEDIUM", dueDate: inDays(3), type: "LEAD", id: corner?.id },
      { title: "Pedir el catálogo contract 2027 a Giorgetti", description: "Lo necesitamos para la propuesta de hotel que estamos preparando.",
        priority: "LOW", dueDate: inDays(8), type: "COMPANY", id: companyIdByKey["giorgetti"] },
    ];
    for (const [i, t] of tasks.entries()) {
      const created = daysAgo(3 - i);
      const task = await prisma.task.create({
        data: {
          tenantId,
          title: t.title,
          description: t.description,
          priority: t.priority,
          dueDate: t.dueDate,
          assigneeId: userId,
          relatedEntityType: t.id ? t.type : null,
          relatedEntityId: t.id ?? null,
          createdAt: created,
        },
      });
      if (t.id) await act(t.type, t.id, "TASK_CREATED", `creó la tarea «${t.title}»`, created, { taskId: task.id });
    }
    console.log(`+ ${tasks.length} tareas`);
  }

  const people = await prisma.person.findMany({ where: { tenantId }, select: { id: true, name: true, lastName: true, email: true, companyId: true } });
  const person = (name: string, lastName: string) => people.find((x) => x.name === name && x.lastName === lastName);
  const showroom = leadFor("poltronafrau");
  const corner = leadFor("fontanaarte");

  if ((await prisma.note.count({ where: { tenantId } })) === 0) {
    const NOTES: { type: string; id?: string; ago: number; content: string }[] = [
      { type: "LEAD", id: showroom?.id, ago: 18, content: "Visita al local de la calle Uría con Giulia. 120 m² en dos alturas; la planta baja tiene buena luz natural pero el techo es bajo (2,60 m). Quieren zona lounge con la colección de sofás y un rincón contract para hoteleros." },
      { type: "LEAD", id: showroom?.id, ago: 4, content: "Giulia confirma que el presupuesto encaja. Dudan con el reparto de pagos: piden 30/40/30 en lugar de 40/40/20. Lo valoro con el taller antes de responder." },
      { type: "LEAD", id: corner?.id, ago: 10, content: "Reunión con Sara y Davide (lighting designer). El corner irá junto al escaparate; necesitan que el mueble oculte el cableado y un punto de luz regulable por cada pieza expuesta." },
      { type: "LEAD", id: corner?.id, ago: 2, content: "Piden 5% de descuento en el mobiliario expositor y montaje en 3 semanas. El descuento ya está aplicado en el presupuesto; el plazo es ajustado pero viable si aprueban esta semana." },
      { type: "COMPANY", id: companyIdByKey["giorgetti"], ago: 25, content: "Proveedor clave para proyectos de hotel. Plazos de fabricación de 10-12 semanas; conviene pedir confirmación de stock antes de cerrar cualquier propuesta." },
      { type: "COMPANY", id: companyIdByKey["salvatori"], ago: 14, content: "Muy interesantes los revestimientos de piedra para el showroom de Poltrona Frau. Pedir muestras de Silk Georgette y precios para 30 m²." },
      { type: "PERSON", id: person("Giulia", "Ferretti")?.id, ago: 20, content: "Decisora del proyecto en España. Prefiere llamada a email y suele estar disponible por las mañanas. Viaja a Tolentino la primera semana de cada mes." },
    ];
    let n = 0;
    for (const x of NOTES) {
      if (!x.id) continue;
      const created = daysAgo(x.ago, 17);
      const note = await prisma.note.create({ data: { tenantId, entityType: x.type, entityId: x.id, content: x.content, authorId: userId, createdAt: created } });
      await act(x.type, x.id, "NOTE_ADDED", "añadió una nota", created, { noteId: note.id, preview: x.content.slice(0, 140) });
      n++;
    }
    console.log(`+ ${n} notas`);
  }

  if ((await prisma.emailActivity.count({ where: { tenantId } })) === 0) {
    const EMAILS: { to: [string, string]; lead?: string; dir: "OUTBOUND" | "INBOUND"; ago: number; subject: string; body: string }[] = [
      { to: ["Giulia", "Ferretti"], lead: showroom?.id, dir: "OUTBOUND", ago: 6, subject: "Propuesta showroom Poltrona Frau Oviedo",
        body: "Hola Giulia,\n\nTe adjunto la propuesta para el showroom de la calle Uría: interiorismo, dirección de obra, mobiliario a medida e iluminación.\n\nSi te parece, la revisamos juntos esta semana.\n\nUn saludo,\nRoberto" },
      { to: ["Giulia", "Ferretti"], lead: showroom?.id, dir: "INBOUND", ago: 4, subject: "Re: Propuesta showroom Poltrona Frau Oviedo",
        body: "Ciao Roberto,\n\ngracias por la propuesta, nos gusta mucho el planteamiento. Solo una pregunta: ¿sería posible repartir los pagos 30/40/30?\n\nUn saludo,\nGiulia" },
      { to: ["Sara", "Colombo"], lead: corner?.id, dir: "OUTBOUND", ago: 12, subject: "Presupuesto corner FontanaArte — Gijón",
        body: "Hola Sara,\n\nComo hablamos, te envío el presupuesto del corner expositivo con el 5% de descuento aplicado en el mobiliario.\n\nQuedo atento a vuestros comentarios.\n\nRoberto" },
      { to: ["Sara", "Colombo"], lead: corner?.id, dir: "INBOUND", ago: 2, subject: "Re: Presupuesto corner FontanaArte — Gijón",
        body: "Hola Roberto,\n\nlo vemos bien. ¿Podríais tener el montaje terminado en tres semanas desde la aprobación? Davide os pasará las fichas de las lámparas.\n\nSaludos,\nSara" },
      { to: ["Luca", "Galli"], dir: "OUTBOUND", ago: 1, subject: "Catálogo contract 2027",
        body: "Hola Luca,\n\n¿Nos podrías enviar el catálogo contract 2027 con tarifas para distribuidor? Estamos preparando una propuesta para un hotel en Asturias.\n\nGracias,\nRoberto" },
      { to: ["Francesca", "Lombardi"], dir: "OUTBOUND", ago: 13, subject: "Muestras de piedra para showroom",
        body: "Hola Francesca,\n\nnos interesan muestras de Silk Georgette y una estimación de precio para unos 30 m² de revestimiento. Es para un showroom en Oviedo.\n\nUn saludo,\nRoberto" },
    ];
    let n = 0;
    for (const e of EMAILS) {
      const contact = person(...e.to);
      if (!contact) continue;
      const sent = daysAgo(e.ago, 11);
      const email = await prisma.emailActivity.create({
        data: {
          tenantId,
          personId: contact.id,
          companyId: contact.companyId,
          leadId: e.lead ?? null,
          authorId: userId,
          direction: e.dir,
          status: e.dir === "INBOUND" ? "LOGGED" : "SENT",
          fromEmail: e.dir === "INBOUND" ? contact.email : EMAIL,
          toEmail: e.dir === "INBOUND" ? EMAIL : contact.email,
          subject: e.subject,
          body: e.body,
          sentAt: sent,
          createdAt: sent,
        },
      });
      const summary = e.dir === "INBOUND" ? `registró un email recibido «${e.subject}»` : `envió el email «${e.subject}»`;
      await act("PERSON", contact.id, "EMAIL_LOGGED", summary, sent, { emailId: email.id, preview: e.body.slice(0, 140) });
      if (e.lead) await act("LEAD", e.lead, "EMAIL_LOGGED", summary, sent, { emailId: email.id, preview: e.body.slice(0, 140) });
      n++;
    }
    console.log(`+ ${n} emails`);
  }

  // Issued invoice: installation in a Spanish store, so Spanish VAT applies even to an Italian customer.
  if ((await prisma.invoice.count({ where: { tenantId, kind: "INVOICE" } })) === 0) {
    const settings = await prisma.billingSettings.findUniqueOrThrow({ where: { tenantId } });
    const zanottaId = companyIdByKey["zanotta"];
    const contact = person("Chiara", "Moretti");
    if (zanottaId) {
      const lines: L[] = [
        { d: "Montaje e instalación de la exposición Zanotta en tienda de Oviedo", q: 1, p: 2850 },
        { d: "Transporte, descarga y subida de mobiliario", q: 1, p: 420 },
        { d: "Retirada de embalajes y limpieza final", q: 1, p: 180 },
      ];
      const t = computeTotals(lines.map((x) => ({ quantity: x.q, unitPrice: x.p, discountPct: x.disc ?? 0, vatRate: x.vat ?? 21 })), 0);
      const issueDate = daysAgo(9);
      const year = issueDate.getFullYear();
      const agg = await prisma.invoice.aggregate({ where: { tenantId, series: settings.invoiceSeries, year }, _max: { number: true } });
      const number = (agg._max.number ?? 0) + 1;
      const fullNumber = formatFullNumber(settings.invoiceSeries, year, number);
      const prev = await prisma.invoice.findFirst({
        where: { tenantId, kind: "INVOICE", hash: { not: null } },
        orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
        select: { hash: true },
      });
      const previousHash = prev?.hash ?? null;
      const madrid = (d: Date) => {
        const parts = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }).formatToParts(d);
        const g = (k: string) => parts.find((x) => x.type === k)?.value ?? "";
        return `${g("day")}-${g("month")}-${g("year")}`;
      };
      // Same record string as src/features/invoicing/server.ts (verificationString).
      const hash = createHash("sha256")
        .update(
          [
            `IDEmisorFactura=${(settings.taxId ?? "").toUpperCase().replace(/[\s.\-]/g, "")}`,
            `NumSerieFactura=${fullNumber}`,
            `FechaExpedicionFactura=${madrid(issueDate)}`,
            `TipoFactura=F1`,
            `CuotaTotal=${t.vatTotal.toFixed(2)}`,
            `ImporteTotal=${t.total.toFixed(2)}`,
            `Huella=${previousHash ?? ""}`,
          ].join("&"),
          "utf8"
        )
        .digest("hex")
        .toUpperCase();

      const invoice = await prisma.invoice.create({
        data: {
          tenantId,
          kind: "INVOICE",
          type: "ORDINARY",
          status: "ISSUED",
          series: settings.invoiceSeries,
          year,
          number,
          fullNumber,
          issueDate,
          dueDate: new Date(issueDate.getTime() + settings.paymentTermsDays * DAY),
          companyId: zanottaId,
          clientName: "Zanotta S.p.A.",
          clientAddress: "Via Vittorio Veneto, 57",
          clientCity: "Nova Milanese",
          clientZip: "20834",
          clientProvince: "Monza e Brianza",
          clientCountry: "Italia",
          clientEmail: contact?.email ?? null,
          issuerName: settings.legalName,
          issuerTaxId: settings.taxId,
          issuerAddress: `${settings.address}, ${settings.zip} ${settings.city} (${settings.province}), ${settings.country}`,
          issuerEmail: settings.email,
          issuerPhone: settings.phone,
          issuerIban: settings.iban,
          irpfRate: 0,
          subtotal: t.subtotal,
          discountTotal: t.discountTotal,
          taxBase: t.taxBase,
          vatTotal: t.vatTotal,
          irpfTotal: t.irpfTotal,
          total: t.total,
          paymentMethod: settings.paymentMethod,
          title: "Montaje exposición Zanotta — Oviedo",
          notes: null, // the footer comes from billing settings
          showCover: false,
          hash,
          previousHash,
          sentAt: issueDate,
          createdById: userId,
          createdAt: issueDate,
          lines: { create: lines.map((x, i) => ({ position: i, description: x.d, quantity: x.q, unitPrice: x.p, discountPct: x.disc ?? 0, vatRate: x.vat ?? 21 })) },
        },
      });
      await act("COMPANY", zanottaId, "INVOICE", `creó la factura ${fullNumber}`, issueDate, { invoiceId: invoice.id });
      console.log(`+ factura ${fullNumber} (${t.total.toFixed(2)} €)`);
    }
  }
}

async function main() {
  // ---------------------------------------------------------------- User & workspace
  let user = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!user || PASSWORD) {
    if (!PASSWORD) throw new Error("Define SPACIO_PASSWORD para crear el usuario de Roberto.");
    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    user = await prisma.user.upsert({
      where: { email: EMAIL },
      update: { name: "Roberto Fernández", passwordHash },
      create: { email: EMAIL, name: "Roberto Fernández", passwordHash, emailVerified: new Date() },
    });
  }

  let tenant = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (!tenant) {
    tenant = await prisma.tenant.create({ data: { name: "Spacio Soluciones", slug: SLUG, modules: ["billing"] } });
    await prisma.organization.create({ data: { tenantId: tenant.id, name: "Spacio Soluciones", billingCountry: "ES" } });
  } else if (!(tenant.modules ?? []).includes("billing")) {
    tenant = await prisma.tenant.update({ where: { id: tenant.id }, data: { modules: [...(tenant.modules ?? []), "billing"] } });
  }
  // Demo workspace: active subscription, never shows the trial banner.
  await markWorkspaceActive(tenant.id, prisma);
  await prisma.membership.upsert({
    where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
    update: { role: "OWNER" },
    create: { userId: user.id, tenantId: tenant.id, role: "OWNER" },
  });

  const existing = await prisma.company.count({ where: { tenantId: tenant.id } });
  if (existing > 0 && !RESET) {
    console.log(`spacio-soluciones ya tiene ${existing} empresas (usa --reset para regenerarlo todo).`);
    await addContactsAndTasks(tenant.id, user.id);
    return;
  }
  if (RESET) {
    await prisma.$transaction([
      prisma.invoice.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.activity.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.note.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.task.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.lead.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.person.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.company.deleteMany({ where: { tenantId: tenant.id } }),
    ]);
  }

  const tenantId = tenant.id;
  const act = (entityType: string, entityId: string, type: string, summary: string, createdAt: Date, data?: object) =>
    prisma.activity.create({ data: { tenantId, entityType, entityId, type, summary, actorId: user.id, createdAt, data } });

  // ---------------------------------------------------------------- Billing settings (issuer)
  const settings = await prisma.billingSettings.upsert({
    where: { tenantId },
    update: { ...ISSUER },
    create: {
      tenantId,
      ...ISSUER,
      paymentTermsDays: 30,
      paymentMethod: "Transferencia bancaria",
      quoteValidityDays: 30,
      invoiceFooter: "Gracias por su confianza.",
      quoteTerms: "Precios sin IVA. Validez de la oferta: 30 días. Forma de pago: 40% a la aceptación, 40% al inicio del montaje y 20% a la entrega.",
      coverTitle: "Propuesta de interiorismo",
      coverSubtitle: "Spacio Soluciones",
      coverColor: "#1f2937",
      coverIntro: "Gracias por confiar en Spacio Soluciones. En esta propuesta detallamos el alcance del proyecto, la inversión y las condiciones de ejecución.",
    },
  });
  const issuerAddress = `${settings.address}, ${settings.zip} ${settings.city} (${settings.province}), ${settings.country}`;

  // ---------------------------------------------------------------- Companies
  const companyId: Record<string, string> = {};
  for (const [i, c] of COMPANIES.entries()) {
    const created = daysAgo(60 - i * 5);
    const rec = await prisma.company.create({
      data: {
        tenantId,
        name: c.name,
        website: `https://${c.domain}`,
        logoUrl: c.key === "ilti" || c.key === "classicon" ? null : logo(c.domain), // no usable favicon for these two
        sector: c.key === "fontanaarte" || c.key === "ilti" ? "Iluminación" : c.key === "salvatori" ? "Piedra natural" : "Mobiliario de diseño",
        addressCountry: c.country ?? "Italia",
        addressCity: c.city,
        foundationYear: c.year,
        employeeCount: c.employees,
        status: c.status,
        notes: c.desc,
        companyType: "Otro",
        ownerId: user.id,
        createdAt: created,
      },
    });
    companyId[c.key] = rec.id;
    await act("COMPANY", rec.id, "CREATED", "creó la empresa", created);
  }

  // ---------------------------------------------------------------- Opportunities + quotes
  let quoteCounter = 0;
  for (const l of LEADS) {
    const created = daysAgo(l.createdDaysAgo);
    const total = l.quote.lines.reduce((s, x) => s + x.q * x.p * (1 - (x.disc ?? 0) / 100), 0);
    const lead = await prisma.lead.create({
      data: {
        tenantId,
        companyId: companyId[l.company],
        name: l.name,
        status: l.status,
        probability: l.probability,
        source: l.source,
        value: Math.round(total),
        currency: "EUR",
        dueDate: inDays(l.dueIn),
        notes: l.notes,
        ownerId: user.id,
        createdAt: created,
      },
    });
    await act("LEAD", lead.id, "CREATED", "creó la oportunidad", created);
    await act("COMPANY", companyId[l.company], "CREATED", `creó la oportunidad ${l.name}`, created, { leadId: lead.id });

    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId[l.company] } });
    const calcLines: CalcLine[] = l.quote.lines.map((x) => ({ quantity: x.q, unitPrice: x.p, discountPct: x.disc ?? 0, vatRate: x.vat ?? 21 }));
    const t = computeTotals(calcLines, 0);
    const issueDate = daysAgo(l.quote.issuedDaysAgo);
    const year = issueDate.getFullYear();
    const numbered = l.quote.status !== "DRAFT";
    const number = numbered ? ++quoteCounter : null;
    const fullNumber = number ? formatFullNumber(settings.quoteSeries, year, number) : null;

    const quote = await prisma.invoice.create({
      data: {
        tenantId,
        kind: "QUOTE",
        type: "ORDINARY",
        status: l.quote.status,
        series: settings.quoteSeries,
        year: numbered ? year : null,
        number,
        fullNumber,
        issueDate: numbered ? issueDate : null,
        validUntil: numbered ? new Date(issueDate.getTime() + settings.quoteValidityDays * DAY) : null,
        companyId: company.id,
        leadId: lead.id,
        clientName: company.name,
        clientCity: company.addressCity,
        clientCountry: company.addressCountry,
        issuerName: settings.legalName,
        issuerTaxId: settings.taxId,
        issuerAddress,
        issuerEmail: settings.email,
        issuerPhone: settings.phone,
        irpfRate: 0,
        subtotal: t.subtotal,
        discountTotal: t.discountTotal,
        taxBase: t.taxBase,
        vatTotal: t.vatTotal,
        irpfTotal: t.irpfTotal,
        total: t.total,
        paymentMethod: settings.paymentMethod,
        title: l.quote.title,
        terms: settings.quoteTerms,
        showCover: true,
        coverTitle: settings.coverTitle,
        coverSubtitle: `Para ${company.name}`,
        coverColor: settings.coverColor,
        coverIntro: settings.coverIntro,
        sentAt: l.quote.status === "SENT" || l.quote.status === "ACCEPTED" ? issueDate : null,
        createdById: user.id,
        createdAt: issueDate,
        lines: { create: l.quote.lines.map((x, i) => ({ position: i, description: x.d, quantity: x.q, unitPrice: x.p, discountPct: x.disc ?? 0, vatRate: x.vat ?? 21 })) },
      },
    });
    const label = fullNumber ? `el presupuesto ${fullNumber}` : "un borrador de presupuesto";
    await act("LEAD", lead.id, "INVOICE", `creó ${label}`, issueDate, { invoiceId: quote.id });
    await act("COMPANY", company.id, "INVOICE", `creó ${label}`, issueDate, { invoiceId: quote.id });
  }

  await addContactsAndTasks(tenantId, user.id);
  console.log(`Spacio Soluciones listo: ${COMPANIES.length} empresas, ${LEADS.length} oportunidades, ${LEADS.length} presupuestos.`);
  console.log(`Acceso: ${EMAIL} — workspace /${SLUG}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
