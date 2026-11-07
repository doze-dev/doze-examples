import { useEffect, useState } from "react";
import { api, ApiError, pounds, type Basket, type Category, type Product } from "../api";
import { go } from "../App";

interface Props {
  basket: Basket;
  setBasket: (b: Basket) => void;
  signedIn: boolean;
}

export function Shop({ basket, setBasket, signedIn }: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => void api.categories().then(setCategories), []);

  // Search as you type, a beat after the last key.
  useEffect(() => {
    const t = setTimeout(() => {
      api.products(query, category).then(setProducts, (e) => setError(e.message));
    }, 150);
    return () => clearTimeout(t);
  }, [query, category]);

  const inBasket = (sku: string) => basket.items?.find((i) => i.sku === sku)?.qty ?? 0;
  const add = async (sku: string) => {
    if (!signedIn) return go("/account");
    try {
      setBasket(await api.setQty(sku, inBasket(sku) + 1));
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) go("/account");
      else setError((e as Error).message);
    }
  };

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search bread, bananas, coffee…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <div className="chips">
          {[{ slug: "", name: "Everything" }, ...categories].map((c) => (
            <button key={c.slug} className={c.slug === category ? "chip on" : "chip"} onClick={() => setCategory(c.slug)}>
              {c.name}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {products.length === 0 && <p className="muted">Nothing matches. (An empty shop? Run <code>doze task seed-catalog</code>.)</p>}
      <ul className="grid">
        {products.map((p) => (
          <li key={p.sku} className="card">
            <img src={api.imageUrl(p.sku)} alt="" loading="lazy" />
            <h3>{p.name}</h3>
            <p className="muted">{p.unit}</p>
            <div className="row">
              <strong>{pounds(p.price_pence)}</strong>
              {p.stock > 0 ? (
                <button onClick={() => add(p.sku)}>{inBasket(p.sku) ? `Add another (${inBasket(p.sku)})` : "Add"}</button>
              ) : (
                <span className="muted">Sold out</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
