// SSI Mudra instrument line: stations on the floor and the 16 tracked steps.
// Source: Puneet's handwritten note (14 Dec 2026) + office photos (Fri 11 Dec 2026).
// Floor units are metres. x runs along the main aisle, z across it (aisle at z = 0).

export type Owner = "Production" | "Quality" | "Store";

export type StationKey =
  | "store"
  | "assembly"
  | "rfid"
  | "ipqcRack"
  | "ipqc"
  | "pretension"
  | "functest"
  | "fqcRack"
  | "fqc"
  | "packing"
  | "erp";

export interface Station {
  key: StationKey;
  label: string;
  sub?: string;
  x: number;
  z: number;
  /** which side of the aisle the station sits on: -1 = back row, 1 = front row */
  side: -1 | 1;
}

export const STATIONS: Record<StationKey, Station> = {
  store: { key: "store", label: "STORE", sub: "Material issue / receiving", x: -18, z: 0, side: -1 },
  assembly: { key: "assembly", label: "ASSEMBLY", sub: "Proximal assembly line", x: -8, z: -6, side: -1 },
  rfid: { key: "rfid", label: "RFID STATION - 1", sub: "SSI Mudra RFID Manufacturing Tool", x: -1, z: -6, side: -1 },
  ipqc: { key: "ipqc", label: "IPQC STATION", sub: "In-process quality check", x: 5.5, z: -6, side: -1 },
  ipqcRack: { key: "ipqcRack", label: "FOR IPQC", sub: "WIP rack + documents", x: 10, z: -6, side: -1 },
  pretension: { key: "pretension", label: "PRE-TENSION STATION - 1", sub: "Tension fixture + force gauge", x: 16, z: -5, side: -1 },
  functest: { key: "functest", label: "FUNCTION TEST STATION - 1", sub: "RFID read + articulation", x: 16, z: 5.5, side: 1 },
  fqcRack: { key: "fqcRack", label: "FOR FINAL QC", sub: "WIP rack + documents", x: 10.5, z: 6, side: 1 },
  fqc: { key: "fqc", label: "FINAL QUALITY", sub: "FQC bench (magnifier camera)", x: 6, z: 6, side: 1 },
  packing: { key: "packing", label: "PACKING + DHR", sub: "Final packaging, DHR check", x: -0.5, z: 6, side: 1 },
  erp: { key: "erp", label: "ERP DESK", sub: "ERP packing entry", x: -7, z: 6, side: 1 },
};

export interface Step {
  n: number;
  title: string;
  owner: Owner;
  station: StationKey;
  /** where the instrument rests: [x, y, z] */
  pos: [number, number, number];
  kind: "work" | "handover" | "check" | "issue" | "done";
  what: string;
  photos: string[];
}

const BENCH_Y = 0.96;

export const STEPS: Step[] = [
  {
    n: 0,
    title: "Part issue from store",
    owner: "Store",
    station: "store",
    pos: [-8.6, BENCH_Y, -6],
    kind: "issue",
    what:
      "The store issues the kit for one Proximal instrument through the material-issue window: 1 Distal (SFG), 1 Roll (SFG) and 12 child parts. Roll and Distal were already built on their own short line (Part issue → Assembly → FQC → Pack → Store).",
    photos: ["20261211_092059.jpg", "video_store_window.jpg"],
  },
  {
    n: 1,
    title: "Assembly",
    owner: "Production",
    station: "assembly",
    pos: [-8, BENCH_Y, -6],
    kind: "work",
    what:
      "Operator assembles the Proximal instrument on the assembly bench, following the work-instruction sheets above the bench. Distal + Roll + 12 child parts become one instrument.",
    photos: ["20261211_091913.jpg", "video_assembly.jpg"],
  },
  {
    n: 2,
    title: "RFID burn",
    owner: "Production",
    station: "rfid",
    pos: [-1, BENCH_Y, -6],
    kind: "work",
    what:
      "The instrument's RFID tag is written (burned) with its identity using the SSI Mudra RFID Manufacturing Tool on the PC at RFID Station 1.",
    photos: ["20261211_091958.jpg"],
  },
  {
    n: 3,
    title: "Handover to quality (IPQC)",
    owner: "Production",
    station: "ipqcRack",
    pos: [10, 1.25, -6],
    kind: "handover",
    what:
      "Production places the instrument with its Distal/Proximal documents on the “For IPQC” rack and hands it over to Quality for the in-process check.",
    photos: ["20261211_091924.jpg"],
  },
  {
    n: 4,
    title: "IPQC in progress",
    owner: "Quality",
    station: "ipqc",
    pos: [5.1, BENCH_Y, -6],
    kind: "check",
    what:
      "Quality inspects the instrument at the IPQC station (microscope camera, twin monitors) against the inspection checklist.",
    photos: ["20261211_091931.jpg", "20261211_091941.jpg"],
  },
  {
    n: 5,
    title: "IPQC done",
    owner: "Quality",
    station: "ipqc",
    pos: [6.3, BENCH_Y, -6],
    kind: "check",
    what:
      "IPQC passed. The record is signed and the documents move to the “Documents after inspection” rack. The instrument goes back to production.",
    photos: ["video_ipqc.jpg"],
  },
  {
    n: 6,
    title: "Pretension - 1",
    owner: "Production",
    station: "pretension",
    pos: [15.4, BENCH_Y, -5],
    kind: "work",
    what:
      "First pretension: the instrument's cables are set to the specified tension on the Pre-Tension Station fixture, read on the digital force gauge.",
    photos: ["20261211_091947.jpg"],
  },
  {
    n: 7,
    title: "RFID & articulation",
    owner: "Production",
    station: "functest",
    pos: [16, BENCH_Y, 5.5],
    kind: "work",
    what:
      "At Function Test Station 1 the RFID tag is read back, and the instrument is articulated by the motorised fixture (power supply + controller) to check that the wrist and jaws move correctly.",
    photos: ["20261211_092022.jpg", "20261211_092008.jpg"],
  },
  {
    n: 8,
    title: "Pretension - 2",
    owner: "Production",
    station: "pretension",
    pos: [15.4, BENCH_Y, -5],
    kind: "work",
    what:
      "Second pretension after articulation: cable tension is re-set, because the cables settle after the instrument has been moved.",
    photos: ["20261211_092017.jpg"],
  },
  {
    n: 9,
    title: "Force check & documentation",
    owner: "Production",
    station: "pretension",
    pos: [16.6, BENCH_Y, -5],
    kind: "work",
    what:
      "Final force values are checked on the force gauge and written into the instrument's documents (traveller / DHR pages).",
    photos: ["20261211_092017.jpg", "20261211_091947.jpg"],
  },
  {
    n: 10,
    title: "Handover to FQC (quality)",
    owner: "Production",
    station: "fqcRack",
    pos: [10.5, 1.25, 6],
    kind: "handover",
    what: "Production hands the instrument and its completed documents over to Quality for the Final Quality Check.",
    photos: ["20261211_092033.jpg"],
  },
  {
    n: 11,
    title: "FQC in progress",
    owner: "Quality",
    station: "fqc",
    pos: [6, BENCH_Y, 6],
    kind: "check",
    what:
      "Final Quality inspects the finished instrument under the magnifier camera and reviews the documents before release.",
    photos: ["20261211_092033.jpg"],
  },
  {
    n: 12,
    title: "Handover to packing",
    owner: "Production",
    station: "packing",
    pos: [-1.3, BENCH_Y, 6],
    kind: "handover",
    what: "FQC-passed instrument goes back to production for packing.",
    photos: ["video_packing.jpg"],
  },
  {
    n: 13,
    title: "Final packaging & DHR check",
    owner: "Production",
    station: "packing",
    pos: [0.3, BENCH_Y, 6],
    kind: "work",
    what:
      "The instrument is packed in its final box, and the DHR (Device History Record) is checked to make sure every step is signed and complete.",
    photos: ["20261211_092046.jpg", "video_packing.jpg"],
  },
  {
    n: 14,
    title: "ERP packing",
    owner: "Production",
    station: "erp",
    pos: [-7, BENCH_Y, 6],
    kind: "work",
    what: "The packed instrument is entered in the ERP system (ERP packing), so stock and serial records match.",
    photos: ["20261211_092040.jpg"],
  },
  {
    n: 15,
    title: "Handover to store",
    owner: "Production",
    station: "store",
    pos: [-13, 1.15, 0],
    kind: "handover",
    what: "The boxed instrument is handed to the store through the material-issue / receiving window.",
    photos: ["video_store_window.jpg", "20261211_092059.jpg"],
  },
  {
    n: 16,
    title: "Receiving in the store → Submit",
    owner: "Store",
    station: "store",
    pos: [-18.5, 1.55, 3.2],
    kind: "done",
    what: "The store receives the finished instrument, puts it on the FG shelf and presses Submit. The flow for this instrument is complete.",
    photos: ["20261211_092059.jpg"],
  },
];

export const LAST_STEP = STEPS.length - 1;

/** where the step-0 kit starts: a store shelf */
export const STORE_START: [number, number, number] = [-18.5, 1.55, -3.2];

export const OWNER_COLOR: Record<Owner, string> = {
  Production: "#4263eb",
  Quality: "#f08c00",
  Store: "#0ca678",
};

/** Route between two points: lift, go to the aisle, travel, then come down. */
export function routeBetween(a: [number, number, number], b: [number, number, number]): [number, number, number][] {
  const H = 1.6;
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const near = Math.hypot(dx, dz) < 2.5;
  if (near) return [a, [a[0], H, a[2]], [b[0], H, b[2]], b];
  // the store sits behind a wall: everything enters/leaves via the window at x = -13, z = 0
  const pts: [number, number, number][] = [a, [a[0], H, a[2]]];
  const inStore = (p: [number, number, number]) => p[0] < -13.5;
  if (inStore(a)) pts.push([-15, H, 0], [-12, H, 0]);
  else pts.push([a[0], H, 0]);
  if (inStore(b)) {
    if (pts[pts.length - 1][0] > -12) pts.push([-12, H, 0]);
    pts.push([-15, H, 0], [b[0], H, b[2]]);
  }
  else pts.push([b[0], H, 0], [b[0], H, b[2]]);
  pts.push(b);
  // drop consecutive duplicates
  return pts.filter((p, i) => i === 0 || p.some((v, k) => Math.abs(v - pts[i - 1][k]) > 1e-3));
}
