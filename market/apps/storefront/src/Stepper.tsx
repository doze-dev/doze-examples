// How many of a product are in the basket: one round button until there is one, then − n +.
export function Stepper({ name, qty, set }: { name: string; qty: number; set: (qty: number) => void }) {
  if (qty === 0) return <button className="round" aria-label={`Add ${name}`} onClick={() => set(1)}>+</button>;
  return (
    <div className="stepper">
      <button aria-label={`One fewer ${name}`} onClick={() => set(qty - 1)}>−</button>
      <span>{qty}</span>
      <button aria-label={`One more ${name}`} onClick={() => set(qty + 1)}>+</button>
    </div>
  );
}
