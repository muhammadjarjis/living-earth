"use client";

import { satelliteOf } from "../../lib/credits";
import { useOptionalLiveData } from "../live/LiveDataProvider";

/** " (VIIRS NOAA-20)" from the live /api/fires response; nothing before data or on failure. */
export function FiresSatellite() {
  const satellite = satelliteOf(useOptionalLiveData()?.fires.data ?? null);
  return satellite ? <> ({satellite})</> : null;
}
