import type { Env, Try } from "../runner/recipe.ts";

const at = (env: Env, path: string) => new URL(path, env.OIDC_ISSUER);

/** The admin API, signed in as the first admin. */
async function admin(env: Env, method: string, path: string, body?: unknown): Promise<Response> {
  const token = await fetch(at(env, "/realms/master/protocol/openid-connect/token"), {
    method: "POST",
    body: new URLSearchParams({ grant_type: "password", client_id: "admin-cli", username: "app", password: "app" }),
  });
  if (!token.ok) throw new Error(`signing in: ${token.status} ${await token.text()}`);
  const { access_token } = (await token.json()) as { access_token: string };
  const r = await fetch(at(env, `/admin${path}`), { method, headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${await r.text()}`);
  return r;
}

export default {
  version: async (env) => ((await (await admin(env, "GET", "/serverinfo")).json()) as { systemInfo: { version: string } }).systemInfo.version,
  write: async (env) => {
    await admin(env, "POST", "/realms", { realm: "shop", displayName: "Green Basket", enabled: true });
    await admin(env, "POST", "/realms/shop/users", { username: "ann", firstName: "Ann", lastName: "Berg", email: "ann@example.net", enabled: true });
  },
  read: async (env) => {
    const [ann] = (await (await admin(env, "GET", "/realms/shop/users?username=ann")).json()) as { email: string }[];
    if (ann?.email !== "ann@example.net") throw new Error("the user is not there");
    const found = await fetch(at(env, "/realms/shop/.well-known/openid-configuration"));
    if (!found.ok) throw new Error(`the realm answered ${found.status}`);
  },
  page: "Keycloak",
  picture: async (page, env) => {
    for (const [firstName, lastName] of [["Li", "Wei"], ["Mara", "Silva"], ["Omar", "Haddad"], ["Priya", "Nair"], ["Sam", "Okoye"], ["Jonas", "Lind"]] as const)
      await admin(env, "POST", "/realms/shop/users", { username: `${firstName}.${lastName}`.toLowerCase(), firstName, lastName, email: `${firstName.toLowerCase()}@example.net`, emailVerified: true, enabled: true });
    await page.goto(at(env, "/admin/master/console/#/shop/users").href);
    await page.fill("#username", "app");
    await page.fill("#password", "app");
    await page.click("#kc-login");
    await page.getByText("omar@example.net").first().waitFor({ timeout: 60_000 });
  },
} satisfies Try;
