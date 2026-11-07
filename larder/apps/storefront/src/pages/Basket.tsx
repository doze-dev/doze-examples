import { useState } from "react";
import { api, pounds, type Basket } from "../api";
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
