// notifications turns Larder's events into email. It is the one service in
// TypeScript, on bun: a consumer of the same Kafka topics as the Go services,
// sending through whatever SMTP server SMTP_ADDR names (Mailpit, locally).
import { Kafka, logLevel } from "kafkajs";
import nodemailer from "nodemailer";
import * as emails from "./emails";
import { topics } from "./events";

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`${name} is not set (doze.hcl passes it in env)`);
    process.exit(2);
  }
  return v;
}

const [smtpHost, smtpPort] = required("SMTP_ADDR").split(":");
const mail = nodemailer.createTransport({ host: smtpHost, port: Number(smtpPort), secure: false });
const from = process.env.MAIL_FROM ?? "Larder <hello@larder.example>";

const kafka = new Kafka({
  clientId: "notifications",
  brokers: required("KAFKA_BROKERS").split(","),
  logLevel: logLevel.WARN,
});
const consumer = kafka.consumer({ groupId: "notifications" });

// Each topic and the email it becomes.
const handlers: Record<string, (event: any) => emails.Email> = {
  [topics.usersSignedUp]: emails.welcome,
  [topics.ordersPlaced]: emails.orderConfirmed,
  [topics.paymentsFailed]: emails.paymentFailed,
};

// kafkajs gives up on some errors and just stops consuming. Exit instead, so
// doze sees it and restarts the process.
consumer.on(consumer.events.CRASH, ({ payload }) => {
  if (!payload.restart) {
    console.error("consumer crashed:", payload.error.message);
    process.exit(1);
  }
});

await consumer.connect();
await consumer.subscribe({ topics: Object.keys(handlers), fromBeginning: true });
await consumer.run({
  // Throwing here leaves the offset uncommitted, so kafkajs retries the
  // message: a mail server that is briefly down delays email, never loses it.
  eachMessage: async ({ topic, message }) => {
    const email = handlers[topic](JSON.parse(message.value!.toString()));
    await mail.sendMail({ from, ...email });
    console.log(`sent "${email.subject}" to ${email.to} (${topic})`);
  },
});
console.log(`consuming ${Object.keys(handlers).join(", ")}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await consumer.disconnect();
    process.exit(0);
  });
}
