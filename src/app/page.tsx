import { MedSupplyShell } from "@/components/MedSupplyShell";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";

export default function HomePage() {
  const initialSnapshot = computeSupplySnapshot({ scenarioId: "normal" });
  return <MedSupplyShell initialSnapshot={initialSnapshot} />;
}
