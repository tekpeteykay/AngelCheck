// Slow, soft "liquid / silk" motion in the brand colours, drawn with CSS only
// (gradients + transforms, no blur filters) so it stays smooth on phones.
export function LiquidBackdrop() {
  return (
    <div aria-hidden className="liquid pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <span className="liquid-blob liquid-a" />
      <span className="liquid-blob liquid-b" />
      <span className="liquid-blob liquid-c" />
      <span className="liquid-silk" />
      <span className="liquid-shade" />
    </div>
  );
}
