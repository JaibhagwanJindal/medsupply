import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MedSupplyShell } from "@/components/MedSupplyShell";
import { computeSupplySnapshot } from "@/lib/services/supplyEngine";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function assertNoSevereA11yViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });
  const severe = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );
  expect(severe).toEqual([]);
}

describe("MedSupply Dashboard UI & Accessibility", () => {
  const initialSnapshot = computeSupplySnapshot({ scenarioId: "normal" });

  it("navigates all 5 sections, searches inventory, simulates procurement, and passes axe-core on every tab", async () => {
    const user = userEvent.setup();
    const { container } = render(<MedSupplyShell initialSnapshot={initialSnapshot} />);

    expect(screen.getByText("Project MedSupply")).toBeInTheDocument();
    expect(screen.getByText(/Simulated Demo Data/i)).toBeInTheDocument();
    expect(screen.getByText("Predictive Stockout Forecast")).toBeInTheDocument();
    await assertNoSevereA11yViolations(container);

    // Inventory & Forecast tab
    await user.click(screen.getByRole("button", { name: /Inventory & Forecast/i }));
    expect(screen.getByText("Medicine Inventory & Depletion Risk Matrix")).toBeInTheDocument();
    await assertNoSevereA11yViolations(container);

    await user.type(screen.getByPlaceholderText(/Search medicine/i), "Insulin");
    expect(screen.getAllByText(/Insulin Glargine/i).length).toBeGreaterThan(0);

    // Redistribution tab
    await user.click(screen.getByRole("button", { name: /Redistribution/i }));
    expect(screen.getByText("Smart Inter-Facility Redistribution Proposals")).toBeInTheDocument();
    await assertNoSevereA11yViolations(container);

    // Procurement tab
    await user.click(screen.getByRole("button", { name: /Procurement/i }));
    expect(screen.getByText("Procurement Intelligence & Replenishment Schedule")).toBeInTheDocument();
    await assertNoSevereA11yViolations(container);

    const acceptBtns = screen.getAllByRole("button", {
      name: /Simulate accepting procurement order/i,
    });
    await user.click(acceptBtns[0]);
    expect(screen.getByText(/1 PO\(s\) simulated/i)).toBeInTheDocument();

    // Reports tab + CSV export button
    await user.click(screen.getByRole("button", { name: /Reports/i }));
    expect(screen.getByText("Operational Supply Reports & CSV Exports")).toBeInTheDocument();

    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:reports-csv");
    URL.revokeObjectURL = vi.fn();
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    await user.click(screen.getByRole("button", { name: /Stockout CSV/i }));
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);

    URL.createObjectURL = origCreateUrl;
    URL.revokeObjectURL = origRevokeUrl;
    await assertNoSevereA11yViolations(container);
  }, 25000);

  it("switches scenarios, approves a simulated transfer, and resets cleanly", async () => {
    const user = userEvent.setup();
    render(<MedSupplyShell initialSnapshot={initialSnapshot} />);

    await user.selectOptions(screen.getByLabelText("Select supply scenario"), "demand-surge");
    expect(screen.getByText(/Sudden Demand Surge \(\+50%\):/i)).toBeInTheDocument();

    const approveButtons = screen.getAllByRole("button", {
      name: /Approve simulated transfer/i,
    });
    await user.click(approveButtons[0]);
    expect(screen.getByText(/1 transfer\(s\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reset/i }));
    expect(screen.getByText(/Normal Supply Baseline:/i)).toBeInTheDocument();
  });

  it("invokes AI Decision Centre and displays live badge or error message", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            source: "gemini",
            aiAvailable: true,
            model: "gemini-3-flash-preview",
            generatedAt: "2026-12-06T00:00:00Z",
            focus: "executive-summary",
            analysis: {
              summary: "Verified Gemini summary from deterministic calculations.",
              keyDrivers: ["Paracetamol at CHCN has 2.2 days left."],
              recommendedActions: ["Transfer 1400 tablets from CGH."],
              riskNote: "Simulated data only.",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Rate limit exceeded." }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<MedSupplyShell initialSnapshot={initialSnapshot} />);

    const analyzeBtn = screen.getByRole("button", { name: /Generate Explanation/i });
    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(screen.getByText("Live Gemini (gemini-3-flash-preview)")).toBeInTheDocument();
      expect(
        screen.getByText("Verified Gemini summary from deterministic calculations."),
      ).toBeInTheDocument();
    });

    await user.click(analyzeBtn);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Rate limit exceeded.");
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
