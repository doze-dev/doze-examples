import { useCallback, useEffect, useState } from "react";
import { api, pounds, type Basket, type User } from "./api";
import { Account } from "./pages/Account";
import { BasketPage } from "./pages/Basket";
import { OrderPage, Orders } from "./pages/Orders";
import { Shop } from "./pages/Shop";

// A hash router is all four pages need: #/, #/basket, #/orders, #/orders/<id>, #/account.
function useRoute(): string {
  const [route, setRoute] = useState(location.hash.slice(1) || "/");
  useEffect(() => {
    const onChange = () => setRoute(location.hash.slice(1) || "/");
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export const go = (route: string) => (location.hash = route);

export function App() {
  const route = useRoute();
  const [user, setUser] = useState<User | null>(null);
  const [query, setQuery] = useState("");
  const [basket, setBasket] = useState<Basket>({ items: [], total_pence: 0 });

  const refresh = useCallback(async () => {
    try {
      setUser(await api.me());
      setBasket(await api.basket());
    } catch {
      setUser(null);
      setBasket({ items: [], total_pence: 0 });
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);
  // A search belongs to the shelves: leaving them ends it.
  useEffect(() => {
    if (route !== "/") setQuery("");
  }, [route]);

  const count = (basket.items ?? []).reduce((n, i) => n + i.qty, 0);
  const signOut = async () => {
    await api.signOut();
    await refresh();
    go("/");
  };

  let page;
  if (route === "/basket") page = <BasketPage basket={basket} setBasket={setBasket} />;
  else if (route === "/orders") page = <Orders />;
  else if (route.startsWith("/orders/")) page = <OrderPage id={route.slice("/orders/".length)} />;
  else if (route === "/account") page = <Account onSignedIn={refresh} />;
  else page = <Shop basket={basket} setBasket={setBasket} signedIn={user !== null} query={query} />;

  return (
    <>
      <header>
        <a className="brand" href="#/">Market</a>
        <input
          className="search"
          type="search"
          aria-label="Search the shop"
          placeholder="Search bread, bananas, coffee…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (route !== "/") go("/");
          }}
        />
        <nav>
          {user ? (
            <>
              <a href="#/orders">Orders</a>
              <button className="link" onClick={signOut}>Sign out</button>
              <a className="basket-button" href="#/basket">
                Basket {count > 0 && <>{pounds(basket.total_pence)} <span className="badge" key={count}>{count}</span></>}
              </a>
            </>
          ) : (
            <a href="#/account">Sign in</a>
          )}
        </nav>
      </header>
      <main>{page}</main>
    </>
  );
}
