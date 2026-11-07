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

export function Orders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => void api.orders().then(setOrders), []);
  if (!orders) return null;
  if (orders.length === 0) return <p className="muted">No orders yet.</p>;
  return (
    <div className="narrow">
      <h2>Your orders</h2>
      <table>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><a href={`#/orders/${o.id}`}>{o.id.slice(0, 8)}</a></td>
              <td>{new Date(o.created_at).toLocaleString()}</td>
              <td><span className={`status ${o.status}`}>{label[o.status] ?? o.status}</span></td>
              <td className="num">{pounds(o.total_pence)}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
        if (!done(o.status)) timer = setTimeout(poll, 1000);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    poll();
    return () => clearTimeout(timer);
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!order) return null;
  return (
    <div className="narrow">
      <h2>Order {order.id.slice(0, 8)} <span className={`status ${order.status}`}>{label[order.status] ?? order.status}</span></h2>
      <ol className="timeline">
        {order.history?.map((h) => (
          <li key={h.status + h.at}>
            <strong>{label[h.status] ?? h.status}</strong> <span className="muted">{new Date(h.at).toLocaleTimeString()}</span>
            {h.note && <div className="muted">{h.note}</div>}
          </li>
        ))}
      </ol>
      <table>
        <tbody>
          {order.items?.map((i) => (
            <tr key={i.sku}>
              <td>{i.qty} × {i.name}</td>
              <td className="num">{pounds(i.price_pence * i.qty)}</td>
            </tr>
          ))}
          <tr className="total">
            <td>Total, card ending {order.card_last4}</td>
            <td className="num">{pounds(order.total_pence)}</td>
          </tr>
        </tbody>
      </table>
      {order.status === "out-for-delivery" && <p><a href={api.receiptUrl(order.id)} target="_blank">View receipt</a></p>}
    </div>
  );
}
