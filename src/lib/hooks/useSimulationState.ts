"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { ScenarioId } from "@/types/supply";

const STORAGE_KEY = "medsupply_simulation_state_v1";
const CHANGE_EVENT = "medsupply:sim-state-change";

export interface PersistedSimulationState {
  scenarioId: ScenarioId;
  selectedFacilityId: string;
  demandMultiplier: number;
  leadTimeExtraDays: number;
  approvedTransferIds: string[];
  rejectedTransferIds: string[];
  acceptedProcurementIds: string[];
  dismissedProcurementIds: string[];
}

export const DEFAULT_SIMULATION_STATE: PersistedSimulationState = {
  scenarioId: "normal",
  selectedFacilityId: "all",
  demandMultiplier: 1,
  leadTimeExtraDays: 0,
  approvedTransferIds: [],
  rejectedTransferIds: [],
  acceptedProcurementIds: [],
  dismissedProcurementIds: [],
};

let cachedRawSnapshot: string | null = null;
let cachedParsedState: PersistedSimulationState = DEFAULT_SIMULATION_STATE;

function sanitizeState(raw: string | null): PersistedSimulationState {
  if (!raw) {
    return DEFAULT_SIMULATION_STATE;
  }
  if (raw === cachedRawSnapshot) {
    return cachedParsedState;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSimulationState>;
    const sanitized: PersistedSimulationState = {
      scenarioId:
        parsed.scenarioId === "normal" ||
        parsed.scenarioId === "demand-surge" ||
        parsed.scenarioId === "supplier-delay"
          ? parsed.scenarioId
          : "normal",
      selectedFacilityId:
        typeof parsed.selectedFacilityId === "string" ? parsed.selectedFacilityId : "all",
      demandMultiplier:
        typeof parsed.demandMultiplier === "number" &&
        parsed.demandMultiplier >= 0.5 &&
        parsed.demandMultiplier <= 2.5
          ? parsed.demandMultiplier
          : 1,
      leadTimeExtraDays:
        typeof parsed.leadTimeExtraDays === "number" &&
        parsed.leadTimeExtraDays >= 0 &&
        parsed.leadTimeExtraDays <= 15
          ? parsed.leadTimeExtraDays
          : 0,
      approvedTransferIds: Array.isArray(parsed.approvedTransferIds)
        ? parsed.approvedTransferIds
        : [],
      rejectedTransferIds: Array.isArray(parsed.rejectedTransferIds)
        ? parsed.rejectedTransferIds
        : [],
      acceptedProcurementIds: Array.isArray(parsed.acceptedProcurementIds)
        ? parsed.acceptedProcurementIds
        : [],
      dismissedProcurementIds: Array.isArray(parsed.dismissedProcurementIds)
        ? parsed.dismissedProcurementIds
        : [],
    };
    cachedRawSnapshot = raw;
    cachedParsedState = sanitized;
    return sanitized;
  } catch {
    return DEFAULT_SIMULATION_STATE;
  }
}

function getClientSnapshot(): PersistedSimulationState {
  try {
    return sanitizeState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SIMULATION_STATE;
  }
}

function getServerSnapshot(): PersistedSimulationState {
  return DEFAULT_SIMULATION_STATE;
}

function subscribe(callback: () => void): () => void {
  const handleChange = () => callback();
  window.addEventListener("storage", handleChange);
  window.addEventListener(CHANGE_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(CHANGE_EVENT, handleChange);
  };
}

function writeSnapshot(next: PersistedSimulationState): void {
  try {
    const serialized = JSON.stringify(next);
    cachedRawSnapshot = serialized;
    cachedParsedState = next;
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Toggles `id` inside `target` while ensuring it is removed from `opposite`.
 */
function toggleExclusiveId(
  target: string[],
  opposite: string[],
  id: string,
): { target: string[]; opposite: string[] } {
  const exists = target.includes(id);
  return {
    target: exists ? target.filter((x) => x !== id) : [...target, id],
    opposite: opposite.filter((x) => x !== id),
  };
}

/**
 * React 19 SSR-safe hook backed by `useSyncExternalStore` for persisting
 * interactive scenario & simulation selections in `localStorage`.
 */
export function useSimulationState() {
  const simState = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  const updateState = useCallback(
    (updater: (prev: PersistedSimulationState) => PersistedSimulationState) => {
      const next = updater(getClientSnapshot());
      writeSnapshot(next);
    },
    [],
  );

  const toggleTransfer = useCallback(
    (id: string, action: "approve" | "reject") => {
      updateState((prev) => {
        if (action === "approve") {
          const { target, opposite } = toggleExclusiveId(
            prev.approvedTransferIds,
            prev.rejectedTransferIds,
            id,
          );
          return { ...prev, approvedTransferIds: target, rejectedTransferIds: opposite };
        }
        const { target, opposite } = toggleExclusiveId(
          prev.rejectedTransferIds,
          prev.approvedTransferIds,
          id,
        );
        return { ...prev, rejectedTransferIds: target, approvedTransferIds: opposite };
      });
    },
    [updateState],
  );

  const toggleProcurement = useCallback(
    (id: string, action: "accept" | "dismiss") => {
      updateState((prev) => {
        if (action === "accept") {
          const { target, opposite } = toggleExclusiveId(
            prev.acceptedProcurementIds,
            prev.dismissedProcurementIds,
            id,
          );
          return {
            ...prev,
            acceptedProcurementIds: target,
            dismissedProcurementIds: opposite,
          };
        }
        const { target, opposite } = toggleExclusiveId(
          prev.dismissedProcurementIds,
          prev.acceptedProcurementIds,
          id,
        );
        return {
          ...prev,
          dismissedProcurementIds: target,
          acceptedProcurementIds: opposite,
        };
      });
    },
    [updateState],
  );

  const resetSimulation = useCallback(() => {
    writeSnapshot(DEFAULT_SIMULATION_STATE);
  }, []);

  return {
    simState,
    updateState,
    toggleTransfer,
    toggleProcurement,
    resetSimulation,
  };
}
