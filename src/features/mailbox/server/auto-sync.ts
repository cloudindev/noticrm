import "server-only";

import { after } from "next/server";
import { accountDueForSync, syncAccount } from "./sync";

/** After the page is sent: syncs the member's mailbox if it hasn't synced in the last few minutes. */
export function syncMailboxInBackground(tenantId: string, userId: string) {
  after(async () => {
    try {
      const id = await accountDueForSync(tenantId, userId);
      if (id) await syncAccount(id);
    } catch (err) {
      console.warn(`[mailbox] background sync failed: ${(err as Error)?.message ?? err}`);
    }
  });
}
