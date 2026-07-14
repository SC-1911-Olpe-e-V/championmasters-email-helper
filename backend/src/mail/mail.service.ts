import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';
import { TemplatesService } from '../templates/templates.service';
import { SendMailDto } from './dto/send-mail.dto';

export interface SendResult {
  messageId: string;
  /** Normalized, comma-joined list of all recipients. */
  to: string;
  /** Number of recipients the mail was sent to. */
  recipientCount: number;
  subject: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly templatesService: TemplatesService,
  ) {}

  /** Lazily creates the SMTP transporter from env config. */
  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = this.config.get<string>('SMTP_HOST');
    const port = Number(this.config.get<string>('SMTP_PORT') ?? 465);
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');

    if (!host || !user || !pass) {
      throw new InternalServerErrorException(
        'SMTP is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS in .env',
      );
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // true for 465 (SSL), false for 587 (STARTTLS)
      auth: { user, pass },
    });

    return this.transporter;
  }

  /** Splits a ";"-separated recipient string, validates each address. */
  private parseRecipients(raw: string): string[] {
    const recipients = raw
      .split(';')
      .map((addr) => addr.trim())
      .filter((addr) => addr.length > 0);

    if (recipients.length === 0) {
      throw new BadRequestException('No recipient address provided');
    }

    const invalid = recipients.filter((addr) => !isEmail(addr));
    if (invalid.length > 0) {
      throw new BadRequestException(
        `Invalid email address(es): ${invalid.join(', ')}`,
      );
    }

    // De-duplicate while preserving order.
    return Array.from(new Set(recipients));
  }

  async send(dto: SendMailDto): Promise<SendResult> {
    const template = this.templatesService.getOrThrow(dto.templateId);
    const values = dto.placeholders ?? {};
    const recipients = this.parseRecipients(dto.to);

    // Build the render context, applying defaults and enforcing required fields.
    const context: Record<string, string> = {};
    const missing: string[] = [];

    for (const p of template.placeholders) {
      const provided = values[p.key];
      const value =
        provided !== undefined && provided !== ''
          ? provided
          : p.default ?? '';

      if (p.required && (value === undefined || value === '')) {
        missing.push(p.label || p.key);
      }
      context[p.key] = value;
    }

    if (missing.length > 0) {
      throw new BadRequestException(
        `Missing required placeholder(s): ${missing.join(', ')}`,
      );
    }

    const subject = template.renderSubject(context).trim();
    const html = template.renderBody(context);
    const from =
      this.config.get<string>('MAIL_FROM') ||
      this.config.get<string>('SMTP_USER') ||
      '';

    try {
      const info = await this.getTransporter().sendMail({
        from,
        to: recipients,
        subject,
        html,
      });

      const toJoined = recipients.join(', ');
      this.logger.log(
        `Sent "${template.id}" to ${toJoined} (messageId: ${info.messageId})`,
      );

      return {
        messageId: info.messageId,
        to: toJoined,
        recipientCount: recipients.length,
        subject,
      };
    } catch (err) {
      const message = (err as Error).message;
      this.logger.error(`Failed to send mail: ${message}`);
      throw new InternalServerErrorException(`Failed to send email: ${message}`);
    }
  }
}
