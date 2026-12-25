import { useEffect, useState } from "react";
import { api, pounds, type Basket, type Suggestion } from "../api";
import { go } from "../App";
import { Stepper } from "../Stepper";

interface Props {
  basket: Basket;
  setBasket: (b: Basket) => void;
}

export function BasketPage({ basket, setBasket }: Props) {
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const items = basket.items ?? [];

  const setQty = async (sku: string, qty: number) => setBasket(await api.setQty(sku, qty));

  const checkout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const order = await api.checkout(card);
      setBasket({ items: [], total_pence: 0 });
      go(`/orders/${order.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) return <div className="page"><h2>Your basket is empty</h2><p><a href="#/">Go shopping</a></p></div>;

  return (
    <div className="page">
      <h2>Your basket</h2>
      <div className="split">
        <ul className="lines">
          {items.map((i) => (
            <li key={i.sku}>
              <img src={api.imageUrl(i.sku)} alt="" />
              <div><strong>{i.name}</strong><div className="muted">{i.unit}</div></div>
              <Stepper name={i.name} qty={i.qty} set={(n) => setQty(i.sku, n)} />
              <span className="num">{pounds(i.price_pence * i.qty)}</span>
            </li>
          ))}
        </ul>
        <form className="pay" onSubmit={checkout}>
          <div className="total"><span>Total</span><span>{pounds(basket.total_pence)}</span></div>
          <label>
            Card number
            <input value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
          </label>
          {error && <p className="error">{error}</p>}
          <button disabled={busy}>{busy ? "Placing order…" : `Pay ${pounds(basket.total_pence)}`}</button>
          <p className="muted">A test card. One ending 0002 (4000 0000 0000 0002) is declined.</p>
        </form>
      </div>
      <GoesWellWith basket={basket} set={setQty} />
    </div>
  );
}

// GoesWellWith suggests what to add, from the recommendations service, for
// the item most recently put in the basket.
function GoesWellWith({ basket, set }: { basket: Basket; set: (sku: string, qty: number) => void }) {
  const items = basket.items ?? [];
  const latest = items.at(-1)?.sku;
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  useEffect(() => {
    if (!latest) return;
    api.goesWith(latest).then(setSuggestions, () => setSuggestions([]));
  }, [latest]);

  const fresh = suggestions.filter((s) => !items.some((i) => i.sku === s.sku)).slice(0, 4);
  if (fresh.length === 0) return null;
  return (
    <section className="goes-with">
      <h3>Goes well with {items.at(-1)?.name}</h3>
      <ul>
        {fresh.map((s) => (
          <li key={s.sku} className="card">
            <div className="photo">
              <img src={api.imageUrl(s.sku)} alt="" />
              <div className="add"><Stepper name={s.name} qty={0} set={(n) => set(s.sku, n)} /></div>
            </div>
            <h3>{s.name}</h3>
            <div className="muted">
              {pounds(s.price_pence)}{s.reason === "bought together" && `, bought together ${s.orders} ${s.orders === 1 ? "time" : "times"}`}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
