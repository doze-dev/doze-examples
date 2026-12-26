import nodemailer from "nodemailer";
import type { Env, Try } from "../runner/recipe.ts";

const send = (env: Env, to: string, subject: string, text: string, html?: string, from = "Green Basket <hello@greenbasket.example>") => {
  const mail = nodemailer.createTransport({ host: env.SMTP_HOST, port: Number(env.SMTP_PORT), secure: false, connectionTimeout: 60_000, greetingTimeout: 60_000 });
  return mail.sendMail({ from, to, subject, text, html });
};
const ask = async (env: Env, path: string) => (await fetch(new URL(path, env.PAGE))).json() as Promise<any>;

const row = (name: string, n: string, price: string) => `<tr><td style="padding:12px 0;border-bottom:1px solid #e7ece4">${name}</td><td style="padding:12px 0;border-bottom:1px solid #e7ece4;color:#6b7a66">${n}</td><td style="padding:12px 0;border-bottom:1px solid #e7ece4;text-align:right">${price}</td></tr>`;
const order = `<div style="font:16px/1.5 Helvetica,Arial,sans-serif;color:#22301d;max-width:560px;margin:0 auto;padding:28px">
<p style="font-size:20px;font-weight:700;color:#3d7a2e;margin:0 0 24px">Green Basket</p>
<h1 style="font-size:28px;line-height:1.2;margin:0 0 12px">Thank you, Ann. We’re packing your order.</h1>
<p style="margin:0 0 22px">It comes on Thursday, between 9 and 11.</p>
<table style="width:100%;border-collapse:collapse;font-size:15px">${row("Sourdough loaf", "1", "€4.20")}${row("Oat milk", "3", "€5.70")}${row("Tomatoes on the vine", "500 g", "€2.40")}${row("Basil, in a pot", "1", "€1.90")}<tr><td style="padding:14px 0;font-weight:700">Total</td><td></td><td style="padding:14px 0;text-align:right;font-weight:700">€14.20</td></tr></table>
<p style="margin:24px 0 0"><a style="background:#3d7a2e;color:#fff;text-decoration:none;border-radius:8px;padding:12px 20px;display:inline-block">Follow your order</a></p></div>`;

export default {
  version: async (env) => (await ask(env, "/api/v1/info")).Version.replace(/^v/, ""),
  write: async (env) => void (await send(env, "Ann <ann@example.net>", "Verify your address", "Your code is 4182.")),
  read: async (env) => {
    const got = await ask(env, "/api/v1/search?query=to:ann@example.net");
    if (!got.messages?.some((m: { Subject: string }) => m.Subject === "Verify your address")) throw new Error(`the mail is not there: ${JSON.stringify(got).slice(0, 200)}`);
  },
  page: "<title>Mailpit",
  picture: async (page, env) => {
    const shop: [string, string, string][] = [
      ["Li Wei <li@example.net>", "Your parcel is on its way", "It left our shop this morning and should be with you tomorrow."],
      ["Omar <omar@example.net>", "Set a new password", "Somebody asked for a new password for your account. If that was you, follow the link."],
      ["Priya <priya@example.net>", "Receipt for order 1041", "Thank you for shopping with us. You paid €23.80."],
      ["Sam <sam@example.net>", "Back in stock: olive oil", "You asked us to write when it is here again. It is."],
      ["Mara <mara@example.net>", "Welcome to Green Basket", "Good to have you. Your first delivery is free."],
      ["Jonas <jonas@example.net>", "Your delivery moved to Friday", "The road is closed on Thursday, so we come a day later."],
    ];
    for (const [to, subject, text] of shop) await send(env, to, subject, text);
    await send(env, "Ann <ann@example.net>", "Your order 1042 is confirmed", "Thank you, Ann. We’re packing your order.", order);
    await page.goto(env.PAGE!);
    await page.getByText("Your order 1042 is confirmed").first().click();
    await page.waitForSelector("iframe");
  },
} satisfies Try;
