export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="cx-page cx-top animate-pulse space-y-4">
      <div className="h-11 w-44 rounded-full bg-card/60" />
      <div className="h-72 rounded-[2rem] bg-card/60" />
      <div className="h-20 rounded-[1.5rem] bg-card/60" />
      <div className="h-20 rounded-[1.5rem] bg-card/60" />
    </div>
  );
}
