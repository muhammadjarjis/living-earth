import Image from "next/image";
import { FALLBACK_IMAGE } from "../../lib/textures";

/**
 * No-WebGL fallback: a still render of the globe (decorative light, not the real sun). The image
 * frames the Earth like the 3D camera does, so it fills the same box.
 */
export function StaticEarth() {
  return (
    <Image
      src={FALLBACK_IMAGE}
      alt="Earth from space"
      fill
      loading="eager"
      fetchPriority="high"
      sizes="(min-width: 1024px) 71vw, (min-width: 768px) 110vw, 146vw"
      className="object-contain"
    />
  );
}
