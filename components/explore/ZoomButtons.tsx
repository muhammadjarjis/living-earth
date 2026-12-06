const BUTTON =
  "grid size-11 place-items-center rounded-full font-mono text-xl text-foreground hover:bg-[rgb(243_239_231/0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** DESIGN.md §12 "Zoom buttons": one vertical pill, bottom-right inside the globe box. */
export function ZoomButtons({ onZoom }: { onZoom: (factor: number) => void }) {
  return (
    <div className="absolute right-3 bottom-3 flex flex-col rounded-full border border-[rgb(243_239_231/0.16)] bg-scrim lg:right-4 lg:bottom-4">
      <button type="button" aria-label="Zoom in" onClick={() => onZoom(0.8)} className={BUTTON}>
        +
      </button>
      <button type="button" aria-label="Zoom out" onClick={() => onZoom(1.25)} className={BUTTON}>
        −
      </button>
    </div>
  );
}
