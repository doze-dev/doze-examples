// The storefront's whole view of the backend: the gateway's /api.

export interface Category { slug: string; name: string }
export interface Product {
  sku: string; name: string; description: string; category: string;
  unit: string; price_pence: number; stock: number;
}
export interface Suggestion {
  sku: string; name: string; unit: string; price_pence: number;
  reason: "bought together" | "same aisle"; orders?: number;
}
export interface User { id: string; email: string; name: string }
export interface Item { sku: string; name: string; unit: string; price_pence: number; qty: number }
export interface Basket { items: Item[] | null; total_pence: number }
export interface Order {
  id: string; status: string; total_pence: number; card_last4: string; created_at: string;
  items?: Item[]; history?: { status: string; note: string; at: string }[];
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, err.error ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  categories: () => call<Category[]>("GET", "/categories"),
  products: (q: string, category: string) =>
    call<Product[]>("GET", `/products?${new URLSearchParams({ q, category })}`),
  goesWith: (sku: string) => call<Suggestion[]>("GET", `/products/${encodeURIComponent(sku)}/recommendations?limit=8`),
  imageUrl: (sku: string) => `/api/products/${encodeURIComponent(sku)}/image`,

  me: () => call<User>("GET", "/me"),
  signUp: (name: string, email: string, password: string) => call<User>("POST", "/users", { name, email, password }),
  signIn: (email: string, password: string) => call<User>("POST", "/sessions", { email, password }),
  signOut: () => call<void>("DELETE", "/sessions"),

  basket: () => call<Basket>("GET", "/basket"),
  setQty: (sku: string, qty: number) => call<Basket>("PUT", `/basket/items/${encodeURIComponent(sku)}`, { qty }),
  checkout: (card_number: string) => call<Order>("POST", "/checkout", { card_number }),

  orders: () => call<Order[]>("GET", "/orders"),
  order: (id: string) => call<Order>("GET", `/orders/${id}`),
  receiptUrl: (id: string) => `/api/orders/${id}/receipt`,
};

export const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;
