import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  logger = new Logger(MailService.name);

  constructor() {
    this.from = process.env.GMAIL_USER;
    const pass = process.env.GMAIL_APP_PASSWORD;

    // Warn instead of crashing the whole server if email env vars aren't set
    if (!this.from || !pass) {
      this.logger.warn(
        'GMAIL_USER or GMAIL_APP_PASSWORD is missing — email alerts are disabled.',
      );
      this.transporter = null;
      return;
    }

    // Gmail SMTP transporter authenticated with your 16-char App Password
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.from,
        pass,
      },
    });
  }

  // Reusable helper for sending any email through the configured Gmail account
  async sendMail({ to, subject, text, html } = {}) {
    if (!this.transporter) {
      this.logger.warn(`Skipped email to ${to}: mail transporter not configured.`);
      return null;
    }
    if (!to || !subject) {
      this.logger.warn('Skipped email: missing recipient or subject.');
      return null;
    }

    const info = await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      ...(html ? { html } : {}),
    });

    this.logger.log(`Sent email "${subject}" to ${to} (${info.messageId})`);
    return info;
  }

  // Formats and sends an alert email for one matched Watch
  async sendWatchAlert({
    to,
    userName,
    productName,
    postPrice,
    targetPrice,
    shopName,
    distanceKm,
  } = {}) {
    const greeting = userName ? `Hi ${userName},` : 'Hi,';
    const priceText = Number(postPrice).toFixed(2);
    const targetText = Number(targetPrice).toFixed(2);

    const lines = [
      greeting,
      '',
      `A new purchase post matches your watch for "${productName}".`,
      `Posted price: ${priceText} (your target: ${targetText})`,
    ];

    if (shopName) {
      lines.push(`Shop: ${shopName}`);
    }
    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      lines.push(`Distance: ${distanceKm.toFixed(2)} km away`);
    }

    lines.push('', 'Check the app to view the post.');

    return this.sendMail({
      to,
      subject: `Price alert: ${productName} at ${priceText}`,
      text: lines.join('\n'),
    });
  }
}
