const DEG = Math.PI / 180;

/** Degrees in, y-up. lon 0 points to +x; the Earth mesh is rotated to match (Task 7). */
export function latLonToVector3(lat: number, lon: number, radius: number): [number, number, number] {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  return [
    radius * Math.cos(phi) * Math.cos(lambda),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(lambda),
  ];
}
