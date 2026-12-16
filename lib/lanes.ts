// Swimlane layout of the 16-step Mudra flow.
// x = order of steps (left -> right); z = who owns the step (lane).
import { STEPS, type Owner } from "./flow";

export type Lane = "store" | "production" | "quality";
export type Spot = Lane | "hand-pq" | "hand-ps";
export type Model =
  | "kit"
  | "assembly"
  | "rfid"
  | "handover"
  | "ipqc"
  | "ipqcDone"
  | "pretension"
  | "functest"
  | "force"
  | "fqc"
  | "packing"
  | "erp"
  | "storeIn";

export const SPACING = 4.2;
export const LANE_DEPTH = 4.8;
export const LANE_Z: Record<Lane, number> = { store: -6.8, production: 0, quality: 6.8 };
export const SPOT_Z: Record<Spot, number> = {
  ...LANE_Z,
  "hand-pq": (LANE_Z.production + LANE_Z.quality) / 2,
  "hand-ps": (LANE_Z.production + LANE_Z.store) / 2,
};

export const LANE_COLOR: Record<Lane, string> = {
  store: "#20c997",
  production: "#5c7cfa",
  quality: "#fcc419",
};

export const LANE_LABEL: Record<Lane, string> = {
  store: "STORE",
  production: "PRODUCTION",
  quality: "QUALITY",
};

export const OWNER_LANE: Record<Owner, Lane> = { Store: "store", Production: "production", Quality: "quality" };

export interface LaneStep {
  n: number;
  short: string;
  spot: Spot;
  model: Model;
  /** for handovers: from which lane to which lane */
  from?: Lane;
  to?: Lane;
}

export const LANE_STEPS: LaneStep[] = [
  { n: 0, short: "Part issue", spot: "store", model: "kit" },
  { n: 1, short: "Assembly", spot: "production", model: "assembly" },
  { n: 2, short: "RFID burn", spot: "production", model: "rfid" },
  { n: 3, short: "Handover → IPQC", spot: "hand-pq", model: "handover", from: "production", to: "quality" },
  { n: 4, short: "IPQC in progress", spot: "quality", model: "ipqc" },
  { n: 5, short: "IPQC done", spot: "quality", model: "ipqcDone" },
  { n: 6, short: "Pretension 1", spot: "production", model: "pretension" },
  { n: 7, short: "RFID & articulation", spot: "production", model: "functest" },
  { n: 8, short: "Pretension 2", spot: "production", model: "pretension" },
  { n: 9, short: "Force check & docs", spot: "production", model: "force" },
  { n: 10, short: "Handover → FQC", spot: "hand-pq", model: "handover", from: "production", to: "quality" },
  { n: 11, short: "FQC in progress", spot: "quality", model: "fqc" },
  { n: 12, short: "Handover → Packing", spot: "hand-pq", model: "handover", from: "quality", to: "production" },
  { n: 13, short: "Final pack & DHR", spot: "production", model: "packing" },
  { n: 14, short: "ERP packing", spot: "production", model: "erp" },
  { n: 15, short: "Handover → Store", spot: "hand-ps", model: "handover", from: "production", to: "store" },
  { n: 16, short: "Received · Submit", spot: "store", model: "storeIn" },
];

export interface Phase {
  name: string;
  from: number;
  to: number;
  lane: Lane;
}

export const PHASES: Phase[] = [
  { name: "Issue", from: 0, to: 0, lane: "store" },
  { name: "Build", from: 1, to: 2, lane: "production" },
  { name: "In-process QC", from: 3, to: 5, lane: "quality" },
  { name: "Tension & test", from: 6, to: 9, lane: "production" },
  { name: "Final QC", from: 10, to: 11, lane: "quality" },
  { name: "Pack & ERP", from: 12, to: 14, lane: "production" },
  { name: "Store", from: 15, to: 16, lane: "store" },
];

export const stepX = (n: number) => n * SPACING;
export const stepZ = (n: number) => SPOT_Z[LANE_STEPS[n].spot];
export const laneOfStep = (n: number): Lane => OWNER_LANE[STEPS[n].owner];
export const colorOfStep = (n: number) => {
  const ls = LANE_STEPS[n];
  return ls.to ? LANE_COLOR[ls.to] : LANE_COLOR[laneOfStep(n)];
};
export const phaseOf = (n: number) => PHASES.find((p) => n >= p.from && n <= p.to)!;
