import Image from "next/image";
import { FALLBACK_IMAGE } from "../../lib/textures";

/**
 * Still render of the globe (decorative light, not the real sun), framed like the 3D camera so it
 * fills the same box. Server-rendered and preloaded: the page's LCP element. The no-WebGL fallback
 * keeps it; with WebGL the canvas fades in over it and the hero then removes it.
 */
export function StaticEarth() {
  return (
    <Image
      src={FALLBACK_IMAGE}
      alt="Earth from space"
      fill
      preload
      loading="eager"
      fetchPriority="high"
      sizes="(min-width: 1024px) 71vw, (min-width: 768px) 110vw, 146vw"
      className="object-contain"
    />
  );
}
