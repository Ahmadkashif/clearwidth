import { scoped } from "../server/scoped.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted elsewhere. */
export const counters: Record<string, (workspaceId: string) => number> = {
  places: (id) => scoped(id).count("place"),
};
