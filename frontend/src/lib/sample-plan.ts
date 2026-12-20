export type RequestSourceMode = "text" | "bom" | "plm";

export type PlanRequest = {
  vessel: string;
  port: string;
  eta: string;
  delivery: string;
  items: string;
  sourceMode: RequestSourceMode;
};

export type ParsedLineItem = {
  qty: number;
  unit: string;
  name: string;
  hsCode: string;
  cert: string;
  price: number;
};

export type SupplierQuote = {
  id: string;
  name: string;
  city: string;
  lead: number;
  rel: number;
  goods: number;
  freight: number;
  duties: number;
  total: number;
  mult: number;
  onTime: boolean;
  note: string;
};

export const REQUEST_PRESETS: Record<RequestSourceMode, PlanRequest> = {
  text: {
    vessel: "MV Ocean Crest",
    port: "Mumbai, India",
    eta: "2026-12-22",
    delivery: "2026-12-22",
    sourceMode: "text",
    items:
      "12 pcs Hydraulic filter kit\n8 pcs Deck safety harnesses\n2 coils Mooring rope coil (220m)",
  },
  bom: {
    vessel: "MV Pacific Horizon",
    port: "Rotterdam",
    eta: "2026-12-26",
    delivery: "2026-12-25",
    sourceMode: "bom",
    items:
      "24 pcs Reefer compressor gasket set\n6 drums Marine synthetic gear oil (20L)\n40 pcs Insulated cold-room gloves",
  },
  plm: {
    vessel: "MV Nordic Star",
    port: "Busan",
    eta: "2026-12-28",
    delivery: "2026-12-27",
    sourceMode: "plm",
    items:
      "4 units Auxiliary fuel injector assembly\n10 pcs Solas immersion suits\n16 pcs Bilge pump float switches",
  },
};

export const defaultRequest: PlanRequest = REQUEST_PRESETS.text;

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

const HS_CODES = ["8421.23", "6307.20", "5607.50", "8414.90", "2710.19", "8409.99"];
const CERTS = [
  "ISO 4406 / OEM Spec",
  "EN 361 / SOLAS",
  "OCIMF MEG4",
  "Lloyd's Register",
  "IMO MARPOL",
  "DNV Type Approved",
];

/** Parse newline-delimited marine supply lines into typed line items with deterministic pricing. */
export function parseItems(text: string): ParsedLineItem[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const source = lines.length > 0 ? lines : defaultRequest.items.split("\n");

  return source.map((line) => {
    const m = line.match(/^(\d+)\s+(\S+)\s+(.+)$/);
    const name = m ? m[3]! : line;
    const h = hash(name.toLowerCase());
    return {
      qty: m ? Math.max(1, Number(m[1])) : 1,
      unit: m ? m[2]! : "pc",
      name,
      hsCode: HS_CODES[h % HS_CODES.length]!,
      cert: CERTS[h % CERTS.length]!,
      price: 45 + (h % 340),
    };
  });
}

const SUPPLIERS = [
  {
    id: "harbor-gale",
    name: "Harbor & Gale Marine",
    city: "Busan, South Korea",
    mult: 1.0,
    lead: 2,
    rel: 98,
    note: "Bonded export stock · direct air-sea corridor",
  },
  {
    id: "meridian",
    name: "Meridian Marine Supply",
    city: "Rotterdam, Netherlands",
    mult: 0.93,
    lead: 6,
    rel: 94,
    note: "Lowest unit pricing · air-freight consolidated",
  },
  {
    id: "pacific",
    name: "Pacific Chandlers",
    city: "Yokohama, Japan",
    mult: 1.07,
    lead: 3,
    rel: 91,
    note: "Backup allocation held live · 24h customs desk",
  },
];

// Deterministic reference date so SSR and browser render identical lead-time calculations.
const BASE_REFERENCE_MS = Date.parse("2026-12-18T00:00:00Z");

/** Build a complete 10-stage procurement simulation plan from a buyer request. */
export function buildPlan(req: PlanRequest) {
  const items = parseItems(req.items);
  const base = items.reduce((s, i) => s + i.qty * i.price, 0);
  const parsedDelivery = Date.parse(req.delivery);
  const rawDays = Number.isFinite(parsedDelivery)
    ? Math.round((parsedDelivery - BASE_REFERENCE_MS) / 864e5)
    : 4;
  const days = Math.max(3, rawDays);

  const quotes: SupplierQuote[] = SUPPLIERS.map((s) => {
    const goods = base * s.mult;
    const portBonus = s.city.toLowerCase() === req.port.trim().toLowerCase() ? 0.5 : 1;
    const freight = (goods * 0.045 + (s.lead > 4 ? 380 : 140)) * portBonus;
    const duties = goods * 0.06;
    const total = goods + freight + duties;
    return {
      id: s.id,
      name: s.name,
      city: s.city,
      mult: s.mult,
      lead: s.lead,
      rel: s.rel,
      goods,
      freight,
      duties,
      total,
      onTime: s.lead + 1 <= days,
      note: s.note,
    };
  });

  const ranked = quotes
    .map((q, i) => ({
      i,
      score: q.total * (1 + (100 - q.rel) / 50) * (q.onTime ? 1 : 1.45),
    }))
    .sort((a, b) => a.score - b.score);

  const lowestCostIndex = quotes.reduce(
    (best, q, idx) => (q.total < quotes[best]!.total ? idx : best),
    0,
  );

  return {
    items,
    quotes,
    recommended: ranked[0]!.i,
    lowestCostIndex,
    days,
  };
}
