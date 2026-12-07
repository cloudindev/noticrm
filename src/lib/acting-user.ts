import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Who is acting when a request isn't a browser session: a connected app (ChatGPT via MCP) calling
 * with an OAuth token. Set only by the MCP endpoint after validating the token, it lets the regular
 * server actions run with that user's identity and permissions, limited to the token's workspace.
 */
export type ActingUser = { userId: string; name: string | null; email: string | null; tenantId: string };

const store = new AsyncLocalStorage<ActingUser>();

export const actingUser = () => store.getStore() ?? null;

export function runAsUser<T>(user: ActingUser, fn: () => Promise<T>): Promise<T> {
  return store.run(user, fn);
}
