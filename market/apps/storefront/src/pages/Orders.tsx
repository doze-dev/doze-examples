import { useEffect, useState } from "react";
import { api, pounds, type Order } from "../api";

const done = (status: string) => status === "out-for-delivery" || status === "payment-failed";
const label: Record<string, string> = {
  placed: "Placed",
  paid: "Paid",
  "payment-failed": "Payment failed",
  packed: "Packed",
  "out-for-delivery": "Out for delivery",
};

// The way an order goes when nothing is wrong, and what each step says before it happens.
const STEPS = [
  ["placed", "We have your order"],
  ["paid", "Charging your card"],
  ["packed", "Picking from the shelves"],
  ["out-for-delivery", "On its way to you"],
] as const;

export function Orders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => void api.orders().then(setOrders), []);
  if (!orders) return null;
  if (orders.length === 0) return <div className="page"><h2>No orders yet</h2><p><a href="#/">Go shopping</a></p></div>;
  return (
    <div className="page">
      <h2>Your orders</h2>
      <ul className="orders">
        {orders.map((o) => (
          <li key={o.id}>
            <div><a href={`#/orders/${o.id}`}>Order {o.id.slice(0, 8)}</a><div className="muted">{new Date(o.created_at).toLocaleString()}</div></div>
            <span className={`status ${o.status}`}>{label[o.status] ?? o.status}</span>
            <span className="num">{pounds(o.total_pence)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// OrderPage follows one order as it moves through payments and fulfilment.
export function OrderPage({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const o = await api.order(id);
        setOrder(o);
        if (!done(o.status)) timer = setTimeout(poll, 400);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    poll();
    return () => clearTimeout(timer);
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!order) return null;
  const failed = order.history?.find((h) => h.status === "payment-failed");
  return (
    <div className="page">
      <section className={failed ? "track failed" : "track"} aria-live="polite">
        <div>
          <p>Order {order.id.slice(0, 8)}</p>
          <h2>{failed ? "Your card was declined" : order.status === "out-for-delivery" ? "It’s on its way" : "Thank you. We’re on it."}</h2>
        </div>
        {failed ? (
          <p>{failed.note}</p>
        ) : (
          <ol className="steps">
            {STEPS.map(([status, waiting]) => {
              const h = order.history?.find((h) => h.status === status);
              return (
                <li key={status} className={h ? "done" : undefined}>
                  <strong>{label[status]}</strong>
                  <span>{h ? h.note || new Date(h.at).toLocaleTimeString() : waiting}</span>
                </li>
              );
            })}
          </ol>
        )}
        {order.status === "out-for-delivery" && <a href={api.receiptUrl(order.id)} target="_blank">View your receipt</a>}
      </section>
      <ul className="lines">
        {order.items?.map((i) => (
          <li key={i.sku}>
            <img src={api.imageUrl(i.sku)} alt="" />
            <strong>{i.name}</strong>
            <span className="muted">{i.qty} × {pounds(i.price_pence)}</span>
            <span className="num">{pounds(i.price_pence * i.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="total"><span>Paid with card ending {order.card_last4}</span><span>{pounds(order.total_pence)}</span></div>
    </div>
  );
}
