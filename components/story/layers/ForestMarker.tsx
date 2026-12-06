import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Quaternion, Vector3, type MeshBasicMaterial } from "three";
import { latLonToVector3 } from "../../../lib/geo";
import { markerScreen } from "../../globe/marker-screen";
import { markerOpacity, ringPlacement } from "../../../lib/story/forest";

/** Just above the surface and the other story layers. */
const RADIUS = 1.006;
/** 2 px at the forest pose's framing (~0.0024 globe radii per px). */
const WIDTH = 0.005;

type Props = {
  centroid: { lat: number; lon: number };
  progress: RefObject<number>;
  active: number;
  reducedMotion: boolean;
  /** Each frame: where the "Indonesia" label goes (canvas px, left-middle anchor) and its opacity. */
  onLabel: (x: number, y: number, opacity: number) => void;
};

/** DESIGN.md §13: a ring at the centroid (no boundary, no fill) and the label "Indonesia" beside it. */
export function ForestMarker({ centroid, progress, active, reducedMotion, onLabel }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const material = useRef<MeshBasicMaterial>(null);
  const ring = useMemo(() => ringPlacement(centroid, RADIUS), [centroid]);
  const quaternion = useMemo(
    () => new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...ring.normal)),
    [ring],
  );
  // Label anchor: the ring's east edge.
  const east = useMemo(
    () =>
      new Vector3(
        ...latLonToVector3(centroid.lat, centroid.lon + 6 / Math.cos((centroid.lat * Math.PI) / 180), RADIUS),
      ),
    [centroid],
  );

  useEffect(() => invalidate(), [active, reducedMotion, invalidate]);

  useFrame(({ camera, size }) => {
    const o = reducedMotion ? Number(active === 3) : markerOpacity(progress.current ?? 0);
    if (material.current) material.current.opacity = o;
    camera.updateMatrixWorld();
    const at = markerScreen(east, camera, size.width, size.height);
    onLabel(at.x + 8, at.y, at.visible ? o : 0);
  });

  return (
    <>
      <mesh position={ring.position} quaternion={quaternion} renderOrder={2}>
        <ringGeometry args={[ring.radius - WIDTH / 2, ring.radius + WIDTH / 2, 96]} />
        <meshBasicMaterial
          ref={material}
          color="#F3EFE7"
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}
