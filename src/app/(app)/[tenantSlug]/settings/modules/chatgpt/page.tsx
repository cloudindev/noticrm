import { AiAppSettingsPage } from "@/features/chatgpt/settings-page";

export const metadata = { title: "ChatGPT | Ajustes | NotiCRM" };

export default async function Page({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  return <AiAppSettingsPage app="chatgpt" tenantSlug={tenantSlug} />;
}
