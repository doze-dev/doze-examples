// What Market says to its customers, one function per event.
import type { OrderPlaced, PaymentResult, UserSignedUp } from "./events";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

const storefront = process.env.STOREFRONT_URL ?? "http://localhost:5173";

const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;

export function welcome(e: UserSignedUp): Email {
  return {
    to: e.email,
    subject: "Welcome to Market",
    text: [
      `Hi ${e.name},`,
      "",
      "Thanks for joining Market. Fresh bread, fruit and the rest of the",
      "weekly shop, at your door within the hour.",
      "",
      `Start shopping: ${storefront}`,
    ].join("\n"),
  };
}

export function orderConfirmed(e: OrderPlaced): Email {
  const lines = e.items.map((i) => `  ${i.qty} x ${i.name}  ${pounds(i.price_pence * i.qty)}`);
  return {
    to: e.email,
    subject: `Your Market order ${e.order_id.slice(0, 8)} is in`,
    text: [
      "We've got your order and we're taking payment now.",
      "",
      ...lines,
      "",
      `Total: ${pounds(e.total_pence)} on the card ending ${e.card_last4}`,
      "",
      `Track it: ${storefront}/#/orders/${e.order_id}`,
    ].join("\n"),
  };
}

export function paymentFailed(e: PaymentResult): Email {
  return {
    to: e.email,
    subject: "We couldn't take payment for your Market order",
    text: [
      `Your card was not charged for order ${e.order_id.slice(0, 8)}: ${e.reason ?? "the payment failed"}.`,
      "",
      "Nothing will be delivered. Your items are back on the shelf; try again",
      `with another card at ${storefront}.`,
    ].join("\n"),
  };
}
