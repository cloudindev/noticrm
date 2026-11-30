# NotiCRM

CRM multi-tenant para equipos comerciales: empresas, personas, oportunidades con pipeline, tareas, notas, emails, informes, asistente de IA (Claude, ChatGPT o Gemini) y módulo de facturación para España.

Stack: Next.js 16 (App Router, Turbopack) · React 19 · Prisma 5 + PostgreSQL (Supabase) · NextAuth v5 (credenciales, JWT) · Tailwind 4 + Base UI · Resend · Stripe · S3.

## Puesta en marcha

```bash
npm install
cp .env.example .env      # rellena las variables (ver abajo)
npm run db:push           # crea/actualiza las tablas
npm run seed              # workspace "acme-corp" + usuario admin@acmecorp.com / admin123
npm run seed:demo         # datos de ejemplo (empresas, personas, oportunidades, tareas…)
npm run dev               # http://localhost:3000
```

`npm run seed:demo:reset` borra los datos CRM de `acme-corp` y vuelve a generar la demo.
Usuarios demo: `admin@acmecorp.com`, `laura@acmecorp.com`, `javier@acmecorp.com` (contraseña `admin123`).

`SPACIO_PASSWORD=… npm run seed:spacio` crea el workspace demo `spacio-soluciones` (Roberto Fernández).

## Suscripción

Un único plan con todo incluido: **49 € por usuario y mes + IVA**, 14 días de prueba sin tarjeta. Al terminar la prueba sin suscripción, o si se cancela, el workspace pasa a **solo lectura**; nunca se borran datos. Los asientos se sincronizan con Stripe al añadir o quitar miembros.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Conexión de la app. En Supabase usa el **transaction pooler** (puerto 6543) con `?pgbouncer=true&connection_limit=1` en producción (Vercel). |
| `DIRECT_URL` | Conexión directa para `prisma db push` / migraciones (session pooler, puerto 5432). |
| `AUTH_SECRET` | Secreto de NextAuth. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Envío de invitaciones, recuperación de contraseña y emails a contactos. Sin clave, los enlaces se registran en el log del servidor. |
| `NEXT_PUBLIC_APP_URL` | URL pública (para enlaces en emails) si no se puede deducir de la petición. |
| `S3_*` | Subida de avatares y logos (`S3_PUBLIC_ENDPOINT`, `S3_INTERNAL_ENDPOINT`, `S3_BUCKET_NAME`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION`). |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` | Suscripción (plan único de 49 €/usuario/mes, 14 días de prueba). `STRIPE_PRICE_ID` es opcional: sin él el precio se crea en línea. Sin claves, el botón de pago aparece desactivado. |

Las claves de IA (Anthropic, OpenAI, Gemini) **no** van en variables de entorno: cada workspace configura la suya en *Ajustes → Inteligencia artificial*.

## Estructura

- `src/app/(app)/[tenantSlug]/…` — aplicación (layout con barra lateral y buscador ⌘K).
- `src/app/(auth)/…`, `src/app/onboarding` — login, registro, invitaciones, recuperación de contraseña, alta de workspace.
- `src/features/<dominio>/` — acciones de servidor y componentes por dominio (records, companies, people, leads, tasks, emails, ai, invoicing, reports, settings…).
- `src/features/records/` — sistema común de fichas: atributos editables en línea (`fields.ts`), notas, tareas, timeline, tabla con filtros e importación/exportación CSV.
- `src/lib/tenant.ts` — contexto de workspace y permisos. **Toda** acción de servidor usa `requireActionContext` y toda página `requirePageContext`.
- `src/lib/prisma.ts` — cliente Prisma compartido (no crear `new PrismaClient()` en otros sitios).
- `src/proxy.ts` — protección de rutas (antes `middleware.ts`).

## Permisos

Roles: Propietario, Administrador, Manager, Miembro, Solo lectura. Por miembro se puede limitar el acceso a secciones (empresas, personas, oportunidades, tareas), la visibilidad (todo o solo sus registros) y las operaciones (crear, editar, borrar, exportar).
