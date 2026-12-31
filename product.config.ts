/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Clearwidth",
  /** Short, lower case. Used for cookies and file names. */
  slug: "clearwidth",
  port: 5224,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { places: 25, members: 5, storageMb: 1000 } } as Plan,
  plans: [
    { id: "town", name: "Small town", monthly: 249, currency: "USD", stripePriceEnv: "STRIPE_PRICE_TOWN", limits: { places: 25, members: 10, storageMb: 5000 } },
    { id: "region", name: "Large town", monthly: 499, currency: "USD", stripePriceEnv: "STRIPE_PRICE_REGION", limits: { places: 120, members: 40, storageMb: 25000 } },
  ] as Plan[],
  uploads: {
    maxMb: 15,
    /** Checked against the bytes of the file, not its name. */
    types: ["image/jpeg", "image/png"],
  },
};
