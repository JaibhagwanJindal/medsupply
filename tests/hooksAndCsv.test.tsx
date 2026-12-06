import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SIMULATION_STATE, useSimulationState } from "@/lib/hooks/useSimulationState";
import { downloadCsvFile } from "@/lib/utils/csv";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CSV Download Utility", () => {
  it("builds a CSV Blob and triggers an anchor download cleanly", () => {
    const createObjectUrl = vi.fn(() => "blob:medsupply-test");
    const revokeObjectUrl = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectUrl, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectUrl, configurable: true });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    downloadCsvFile("report.csv", ["Medicine", "Notes"], [["Paracetamol", 'Contains, "quotes"']]);

    expect(createObjectUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:medsupply-test");
  });
});

describe("useSimulationState Hook", () => {
  it("sanitizes corrupted or out-of-range localStorage payloads safely", () => {
    window.localStorage.setItem("medsupply_simulation_state_v1", "{bad-json");
    const { result, unmount } = renderHook(() => useSimulationState());
    expect(result.current.simState).toEqual(DEFAULT_SIMULATION_STATE);
    unmount();

    window.localStorage.setItem(
      "medsupply_simulation_state_v1",
      JSON.stringify({
        scenarioId: "invalid-scenario",
        selectedFacilityId: 123,
        demandMultiplier: 99,
        leadTimeExtraDays: -5,
        approvedTransferIds: "not-an-array",
      }),
    );

    const { result: sanitized } = renderHook(() => useSimulationState());
    expect(sanitized.current.simState).toEqual(DEFAULT_SIMULATION_STATE);
  });

  it("toggles transfer approvals/rejections, procurement accept/dismiss, and resets state", () => {
    const { result } = renderHook(() => useSimulationState());

    act(() => {
      result.current.toggleTransfer("TRF-1", "approve");
    });
    expect(result.current.simState.approvedTransferIds).toEqual(["TRF-1"]);

    act(() => {
      result.current.toggleTransfer("TRF-1", "reject");
    });
    expect(result.current.simState.approvedTransferIds).toEqual([]);
    expect(result.current.simState.rejectedTransferIds).toEqual(["TRF-1"]);

    act(() => {
      result.current.toggleProcurement("PO-1", "accept");
    });
    expect(result.current.simState.acceptedProcurementIds).toEqual(["PO-1"]);

    act(() => {
      result.current.toggleProcurement("PO-1", "dismiss");
    });
    expect(result.current.simState.acceptedProcurementIds).toEqual([]);
    expect(result.current.simState.dismissedProcurementIds).toEqual(["PO-1"]);

    act(() => {
      result.current.resetSimulation();
    });
    expect(result.current.simState).toEqual(DEFAULT_SIMULATION_STATE);
  });
});
