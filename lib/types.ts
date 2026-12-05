/** time = epoch ms */
export type Quake = {
  id: string;
  lat: number;
  lon: number;
  mag: number;
  depthKm: number;
  place: string;
  time: number;
};

export type Fire = {
  lat: number;
  lon: number;
  frp: number;
  confidence: "low" | "nominal" | "high";
  acquiredAt: number;
};

/** fetchedAt = ISO time */
export type LiveResponse<T> = { items: T[]; fetchedAt: string; source: string };

export type RenderMode = "full" | "lite" | "static";

/** /api/fires body: a LiveResponse plus the FIRMS source that had data, for the credits. */
export type FiresResponse = LiveResponse<Fire> & { satellite: string };
