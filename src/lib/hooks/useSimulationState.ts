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

function isValidScenario(value: unknown): value is ScenarioId {
  return value === "normal" || value === "demand-surge" || value === "supplier-delay";
}

function sanitizeState(raw: string | null): PersistedSimulationState {
  if (!raw) return DEFAULT_SIMULATION_STATE;
  if (raw === cachedRawSnapshot) return cachedParsedState;

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSimulationState>;
    const sanitized: PersistedSimulationState = {
      scenarioId: isValidScenario(parsed.scenarioId) ? parsed.scenarioId : "normal",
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
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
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

function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/**
 * SSR-safe hook backed by `useSyncExternalStore` for persisting
 * interactive scenario & simulation selections in `localStorage`.
 */
export function useSimulationState() {
  const simState = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  const updateState = useCallback(
    (updater: (prev: PersistedSimulationState) => PersistedSimulationState) => {
      writeSnapshot(updater(getClientSnapshot()));
    },
    [],
  );

  const toggleTransfer = useCallback(
    (id: string, action: "approve" | "reject") => {
      updateState((prev) => ({
        ...prev,
        approvedTransferIds:
          action === "approve"
            ? toggleInList(prev.approvedTransferIds, id)
            : prev.approvedTransferIds.filter((x) => x !== id),
        rejectedTransferIds:
          action === "reject"
            ? toggleInList(prev.rejectedTransferIds, id)
            : prev.rejectedTransferIds.filter((x) => x !== id),
      }));
    },
    [updateState],
  );

  const toggleProcurement = useCallback(
    (id: string, action: "accept" | "dismiss") => {
      updateState((prev) => ({
        ...prev,
        acceptedProcurementIds:
          action === "accept"
            ? toggleInList(prev.acceptedProcurementIds, id)
            : prev.acceptedProcurementIds.filter((x) => x !== id),
        dismissedProcurementIds:
          action === "dismiss"
            ? toggleInList(prev.dismissedProcurementIds, id)
            : prev.dismissedProcurementIds.filter((x) => x !== id),
      }));
    },
    [updateState],
  );

  const resetSimulation = useCallback(() => {
    writeSnapshot(DEFAULT_SIMULATION_STATE);
  }, []);

  return { simState, updateState, toggleTransfer, toggleProcurement, resetSimulation };
}
