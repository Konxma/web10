import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transport = createTransport({
    host: process.env.SMTP_HOST || '127.0.0.1',
    port: Number(process.env.SMTP_PORT || 1025),
    secure: false,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });

  sendNotificationEmail(to: string, subject: string, html: string) {
    return this.transport.sendMail({
      from: 'Season Store <no-reply@season.local>',
      to, subject, html,
    });
  }
}
