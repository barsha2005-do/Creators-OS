import { createTransport } from "nodemailer";
import { env } from "../env";
import { logger } from "./logger";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const transport = env.SMTP_URL ? createTransport(env.SMTP_URL) : null;

/** Without a mail server, development prints the message so its link can be used. */
export async function sendMail(mail: Mail): Promise<void> {
  if (transport) await transport.sendMail({ from: env.MAIL_FROM, ...mail });
  else logger.info(`No SMTP_URL set. Email to ${mail.to}: ${mail.subject}\n\n${mail.text}\n`);
}
