import { useEffect, useState } from "react";
import { api, pounds, type Basket, type Suggestion } from "../api";
import { go } from "../App";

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

  if (items.length === 0) return <p className="muted">Your basket is empty. <a href="#/">Go shopping.</a></p>;

  return (
    <div className="narrow">
      <h2>Basket</h2>
      <table>
        <tbody>
          {items.map((i) => (
            <tr key={i.sku}>
              <td>{i.name} <span className="muted">{i.unit}</span></td>
              <td className="qty">
                <button onClick={() => setQty(i.sku, i.qty - 1)}>−</button>
                {i.qty}
                <button onClick={() => setQty(i.sku, i.qty + 1)}>+</button>
              </td>
              <td className="num">{pounds(i.price_pence * i.qty)}</td>
            </tr>
          ))}
          <tr className="total">
            <td colSpan={2}>Total</td>
            <td className="num">{pounds(basket.total_pence)}</td>
          </tr>
        </tbody>
      </table>
      <GoesWellWith basket={basket} add={(sku) => setQty(sku, 1)} />
      <form onSubmit={checkout}>
        <label>
          Card number
          <input value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" autoComplete="cc-number" />
        </label>
        <p className="muted">Test cards: any valid number is charged; one ending 0002 (4000 0000 0000 0002) is declined.</p>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? "Placing order…" : `Pay ${pounds(basket.total_pence)}`}</button>
      </form>
    </div>
  );
}

// GoesWellWith suggests what to add, from the recommendations service, for
// the item most recently put in the basket.
function GoesWellWith({ basket, add }: { basket: Basket; add: (sku: string) => void }) {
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
          <li key={s.sku}>
            <img src={api.imageUrl(s.sku)} alt="" />
            <div>
              <strong>{s.name}</strong>
              <div className="muted">
                {pounds(s.price_pence)} · {s.reason === "bought together" ? `bought together ${s.orders}×` : "same aisle"}
              </div>
            </div>
            <button onClick={() => add(s.sku)}>Add</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
