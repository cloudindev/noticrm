import { redirect } from "next/navigation";

/** Old multi-plan page: there is a single plan now, managed from Suscripción. */
export default async function PlansSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const { canceled } = await searchParams;
  redirect(`/${tenantSlug}/settings/billing${canceled ? "?canceled=true" : ""}`);
}
