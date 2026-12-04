import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { personName } from "@/lib/crm";
import { can, canAccess, isAdmin, type Section } from "@/lib/tenant";
import { stageLabel } from "@/features/leads/constants";
import { COMPANY_STATUS } from "@/features/records/fields";
import { categoryTree, selectionCsv } from "@/features/companies/categories";
import { getCompanyCategories } from "@/features/companies/categories-server";

const companyStatus = (v: string) => COMPANY_STATUS.find((s) => s.value === v)?.label ?? v;

export const dynamic = "force-dynamic";

const ENTITIES: Record<string, { section: Section; file: string }> = {
  companies: { section: "companies", file: "empresas" },
  people: { section: "people", file: "personas" },
  leads: { section: "leads", file: "oportunidades" },
};

type Cell = string | number | Date | null | undefined;

/** RFC 4180 quoting + neutralises spreadsheet formula injection (=, +, -, @ …). */
function cell(v: Cell) {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Phone numbers like "+34 600 000 000" are left untouched.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^\+[\d\s().-]+$/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const toCsv = (header: string[], rows: Cell[][]) =>
  "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

const ownerLabel = (o: { name: string | null; email: string | null } | null) => o?.name || o?.email || "";

const deny = (status: number, message: string) => NextResponse.json({ error: message }, { status });

export async function GET(req: NextRequest, ctx: { params: Promise<{ entity: string }> }) {
  const { entity } = await ctx.params;
  const def = ENTITIES[entity];
  if (!def) return deny(404, "Tipo de exportación no válido");

  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) return deny(400, "Falta el espacio de trabajo (slug)");

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return deny(401, "No autenticado");

  const membership = await prisma.membership.findFirst({ where: { userId, tenant: { slug } }, include: { tenant: true } });
  if (!membership) return deny(404, "Espacio de trabajo no encontrado");
  if (!canAccess(membership, def.section)) return deny(403, "No tienes acceso a esta sección");
  if (!can(membership, "export")) return deny(403, "No tienes permiso para exportar");

  const tenantId = membership.tenantId;
  const scope = !isAdmin(membership) && membership.visibilityScope === "OWNED" ? { ownerId: userId } : {};
  const owner = { select: { name: true, email: true } } as const;
  let csv: string;

  if (entity === "companies") {
    const [rows, categories] = await Promise.all([
      prisma.company.findMany({
        where: { tenantId, ...scope },
        orderBy: { name: "asc" },
        include: { owner, categories: { select: { id: true } } },
      }),
      getCompanyCategories(tenantId),
    ]);
    const tree = categoryTree(categories);
    // Same "Cliente / Arquitectos; Proveedor" format the CSV import reads.
    const types = (ids: string[]) => selectionCsv(tree, ids);
    csv = toCsv(
      ["Nombre", "Tipos", "Razón social", "CIF", "Entidad", "Estado", "Web", "Email", "Teléfono", "Sector", "Forma jurídica", "Empleados", "Año fundación", "Dirección", "Ciudad", "Provincia", "C.P.", "País", "Responsable", "Descripción", "Creado"],
      rows.map((c) => [
        c.name, types(c.categories.map((x) => x.id)), c.legalName, c.taxId, c.entityType === "INDIVIDUAL" ? "Persona física" : "Empresa", companyStatus(c.status), c.website, c.email, c.phone,
        c.sector, c.companyType, c.employeeCount, c.foundationYear, c.address, c.addressCity, c.addressProvince, c.addressZip,
        c.addressCountry, ownerLabel(c.owner), c.notes, c.createdAt,
      ])
    );
  } else if (entity === "people") {
    const rows = await prisma.person.findMany({
      where: { tenantId, ...scope },
      orderBy: [{ name: "asc" }, { lastName: "asc" }],
      include: { owner, company: { select: { name: true } } },
    });
    csv = toCsv(
      ["Nombre", "Apellidos", "Email", "Teléfono", "Cargo", "Empresa", "Ciudad", "LinkedIn", "Responsable", "Descripción", "Creado"],
      rows.map((p) => [p.name, p.lastName, p.email, p.phone, p.jobTitle, p.company?.name, p.city, p.linkedinUrl, ownerLabel(p.owner), p.notes, p.createdAt])
    );
  } else {
    const rows = await prisma.lead.findMany({
      where: { tenantId, ...scope },
      orderBy: { createdAt: "desc" },
      include: { owner, company: { select: { name: true } }, person: { select: { name: true, lastName: true } } },
    });
    csv = toCsv(
      ["Nombre", "Fase", "Valor", "Moneda", "Probabilidad", "Origen", "Empresa", "Contacto", "Responsable", "Cierre previsto", "Fecha de cierre", "Motivo de pérdida", "Descripción", "Creado"],
      rows.map((l) => [
        l.name, stageLabel(l.status), l.value, l.currency, l.probability, l.source, l.company?.name, l.person ? personName(l.person) : null,
        ownerLabel(l.owner), l.dueDate, l.closedAt, l.lostReason, l.notes, l.createdAt,
      ])
    );
  }

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${membership.tenant.slug}-${def.file}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
