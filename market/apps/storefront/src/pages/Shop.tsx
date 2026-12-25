import { useEffect, useState } from "react";
import { api, ApiError, pounds, type Basket, type Category, type Product } from "../api";
import { go } from "../App";
import { Stepper } from "../Stepper";

interface Props {
  basket: Basket;
  setBasket: (b: Basket) => void;
  signedIn: boolean;
  query: string;
}

// The product whose photo stands for each aisle, and the one in the banner.
const AISLE_PHOTO: Record<string, string> = {
  "": "FV-LEM-4", "fruit-veg": "FV-TOM-V", bakery: "BK-SOU-1", dairy: "DY-YOG-1", pantry: "PN-PAS-1", drinks: "DR-COF-1",
};
const BANNER = "BK-CRO-4";

export function Shop({ basket, setBasket, signedIn, query }: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => void api.categories().then(setCategories, (e) => setError(e.message)), []);

  // Search as you type, a beat after the last key.
  useEffect(() => {
    const t = setTimeout(() => {
      api.products(query, category).then(setProducts, (e) => setError(e.message));
    }, query ? 150 : 0);
    return () => clearTimeout(t);
  }, [query, category]);

  const inBasket = (sku: string) => basket.items?.find((i) => i.sku === sku)?.qty ?? 0;
  const set = async (sku: string, qty: number) => {
    if (!signedIn) return go("/account");
    try {
      setBasket(await api.setQty(sku, qty));
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) go("/account");
      else setError((e as Error).message);
    }
  };

  const aisles = [{ slug: "", name: "Everything" }, ...categories];
  const heading = query ? `Results for “${query}”` : aisles.find((a) => a.slug === category)?.name;

  return (
    <>
      {!query && (
        <>
          <section className="hero">
            <div>
              <h1>Breakfast at your door within the hour</h1>
              <p>Warm croissants, ripe bananas and good coffee, picked when you order.</p>
              <button onClick={() => setCategory("bakery")}>Shop the bakery</button>
            </div>
            <img src={api.imageUrl(BANNER)} alt="" />
          </section>
          <div className="aisles">
            {aisles.map((a) => (
              <button
                key={a.slug}
                className={a.slug === category ? "aisle on" : "aisle"}
                aria-pressed={a.slug === category}
                onClick={() => setCategory(a.slug)}
              >
                <img src={api.imageUrl(AISLE_PHOTO[a.slug] ?? BANNER)} alt="" />
                {a.name}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="shelf">
        <h2>{heading}</h2>
        {products && products.length > 0 && <span className="muted">{products.length} {products.length === 1 ? "product" : "products"}</span>}
      </div>
      {error && <p className="error">{error}</p>}
      {products?.length === 0 && <p className="muted">Nothing matches. (An empty shop? Run <code>doze task seed-catalog</code>.)</p>}
      <ul className="grid">
        {products?.map((p) => (
          <li key={p.sku} className="card">
            <div className="photo">
              <img src={api.imageUrl(p.sku)} alt="" loading="lazy" />
              {p.stock > 0 && <div className="add"><Stepper name={p.name} qty={inBasket(p.sku)} set={(n) => set(p.sku, n)} /></div>}
            </div>
            <h3>{p.name}</h3>
            <p><strong>{pounds(p.price_pence)}</strong> <span className="muted">{p.stock > 0 ? p.unit : "Sold out"}</span></p>
          </li>
        ))}
      </ul>
    </>
  );
}
