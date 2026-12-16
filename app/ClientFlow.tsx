"use client";

import dynamic from "next/dynamic";

const MudraApp = dynamic(() => import("@/components/MudraApp"), {
  ssr: false,
  loading: () => <div className="loading">Loading 3D factory…</div>,
});

export default function ClientFlow() {
  return <MudraApp />;
}
