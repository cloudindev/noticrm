import { AiAppSettingsPage } from "@/features/chatgpt/settings-page";

export const metadata = { title: "Gemini | Ajustes | NotiCRM" };

export default async function Page({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  return <AiAppSettingsPage app="gemini" tenantSlug={tenantSlug} />;
}
