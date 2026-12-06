import type { Facility } from "@/types/supply";

/**
 * Simulated healthcare facility network for Project MedSupply.
 * All records are illustrative demonstration data only.
 */
export const SIMULATED_FACILITIES: Facility[] = [
  {
    id: "fac-city-general",
    name: "City General Hospital",
    shortName: "CGH",
    type: "Tertiary Hospital",
    location: "Metro Central District",
    totalBedCapacity: 420,
    transitLeadTimeDays: {
      "fac-city-general": 0,
      "fac-chc-north": 1,
      "fac-dmc-south": 2,
    },
  },
  {
    id: "fac-chc-north",
    name: "Community Health Centre North",
    shortName: "CHCN",
    type: "Community Health Centre",
    location: "Northern Valley Sector",
    totalBedCapacity: 85,
    transitLeadTimeDays: {
      "fac-city-general": 1,
      "fac-chc-north": 0,
      "fac-dmc-south": 2,
    },
  },
  {
    id: "fac-dmc-south",
    name: "District Medical Centre South",
    shortName: "DMCS",
    type: "District Medical Centre",
    location: "Southern Rural Corridor",
    totalBedCapacity: 160,
    transitLeadTimeDays: {
      "fac-city-general": 2,
      "fac-chc-north": 2,
      "fac-dmc-south": 0,
    },
  },
];

export const FACILITY_BY_ID: Record<string, Facility> = Object.fromEntries(
  SIMULATED_FACILITIES.map((facility) => [facility.id, facility]),
);
