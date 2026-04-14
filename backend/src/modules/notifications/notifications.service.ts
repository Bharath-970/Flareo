import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sgMail from '@sendgrid/mail';
import axios from 'axios';

export interface EmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export interface SlackPayload {
  channelId: string;
  message: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly fromEmail: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('sendgrid.apiKey');
    if (apiKey) {
      sgMail.setApiKey(apiKey);
    } else {
      this.logger.warn('SENDGRID_API_KEY not configured — emails will not be sent');
    }
    this.fromEmail = this.configService.get<string>(
      'sendgrid.fromEmail',
      'alerts@flareo.in',
    );
  }

  async sendEmail(payload: EmailPayload): Promise<void> {
    try {
      await sgMail.send({
        to: payload.to,
        from: this.fromEmail,
        subject: payload.subject,
        html: payload.html,
        text: payload.text ?? payload.subject,
      });
      this.logger.log(`Email sent to ${Array.isArray(payload.to) ? payload.to.join(', ') : payload.to}`);
    } catch (err) {
      this.logger.error(`Failed to send email: ${(err as Error).message}`);
      // Don't throw — notifications are non-critical
    }
  }

  async sendBudgetAlert(
    emails: string[],
    budgetName: string,
    currentSpend: number,
    budgetAmount: number,
    thresholdPercent: number,
    currency: string,
  ): Promise<void> {
    const percentUsed = Math.round((currentSpend / budgetAmount) * 100);

    await this.sendEmail({
      to: emails,
      subject: `⚠️ Flareo Budget Alert: ${budgetName} at ${percentUsed}%`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #e53e3e;">Budget Alert: ${budgetName}</h2>
          <p>Your budget <strong>${budgetName}</strong> has reached <strong>${percentUsed}%</strong> of its limit.</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Current Spend</strong></td>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">${currency} ${currentSpend.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Budget Limit</strong></td>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">${currency} ${budgetAmount.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Alert Threshold</strong></td>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">${thresholdPercent}%</td>
            </tr>
          </table>
          <p style="margin-top: 16px;">
            <a href="${this.configService.get('app.frontendUrl')}/budgets"
               style="background: #3182ce; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
              View Budget
            </a>
          </p>
          <p style="color: #718096; font-size: 12px; margin-top: 24px;">
            This alert was sent by Flareo. To manage alert settings, visit your dashboard.
          </p>
        </div>
      `,
    });
  }

  async sendAnomalyAlert(
    emails: string[],
    service: string,
    actual: number,
    expected: number,
    deviationPercent: number,
    currency: string,
  ): Promise<void> {
    await this.sendEmail({
      to: emails,
      subject: `🚨 Flareo Anomaly Detected: ${service}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #e53e3e;">Cost Anomaly Detected</h2>
          <p><strong>${service}</strong> cost is ${Math.abs(deviationPercent).toFixed(1)}% ${deviationPercent > 0 ? 'above' : 'below'} expected.</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Actual Cost</strong></td>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">${currency} ${actual.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>Expected Cost</strong></td>
              <td style="padding: 8px; border: 1px solid #e2e8f0;">${currency} ${expected.toFixed(2)}</td>
            </tr>
          </table>
        </div>
      `,
    });
  }

  async sendSlackMessage(webhookUrl: string, message: string): Promise<void> {
    // SSRF protection: only allow official Slack webhook URLs
    if (!webhookUrl.startsWith('https://hooks.slack.com/')) {
      this.logger.error('Rejected non-Slack webhook URL — potential SSRF attempt');
      return;
    }
    try {
      await axios.post(
        webhookUrl,
        { text: message },
        { timeout: 10000 },
      );
    } catch (err) {
      this.logger.error(`Slack notification failed: ${(err as Error).message}`);
    }
  }

  async sendVerificationEmail(email: string, firstName: string, otp: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Verify your Flareo account',
      html: `
        <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; background: #fafaf7; padding: 40px 24px; border-radius: 12px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; background: #2563eb; border-radius: 10px; padding: 10px 14px;">
              <span style="color: white; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">Flareo</span>
            </div>
          </div>
          <h2 style="color: #0c0a09; font-size: 24px; font-weight: 700; text-align: center; margin-bottom: 8px;">Verify your email</h2>
          <p style="color: #78716c; text-align: center; margin-bottom: 32px;">Hi ${firstName}, enter this code in the app to activate your account.</p>
          <div style="background: white; border: 1px solid #e7e5e4; border-radius: 12px; padding: 32px; text-align: center; margin-bottom: 24px;">
            <p style="color: #78716c; font-size: 12px; font-weight: 600; letter-spacing: 4px; text-transform: uppercase; margin-bottom: 12px;">Your verification code</p>
            <div style="font-size: 40px; font-weight: 800; letter-spacing: 12px; color: #0c0a09; font-family: monospace;">${otp}</div>
            <p style="color: #a8a29e; font-size: 12px; margin-top: 16px;">Expires in 15 minutes</p>
          </div>
          <p style="color: #a8a29e; font-size: 12px; text-align: center;">If you didn't create a Flareo account, you can safely ignore this email.</p>
        </div>
      `,
    });
  }

  async sendInviteEmail(
    email: string,
    inviterName: string,
    orgName: string,
    role: string,
    inviteUrl: string,
  ): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `${inviterName} invited you to join ${orgName} on Flareo`,
      html: `
        <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; background: #fafaf7; padding: 40px 24px; border-radius: 12px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; background: #2563eb; border-radius: 10px; padding: 10px 14px;">
              <span style="color: white; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">Flareo</span>
            </div>
          </div>
          <h2 style="color: #0c0a09; font-size: 22px; font-weight: 700; text-align: center; margin-bottom: 8px;">
            You've been invited to ${orgName}
          </h2>
          <p style="color: #78716c; text-align: center; margin-bottom: 32px;">
            <strong>${inviterName}</strong> has invited you to join <strong>${orgName}</strong> on Flareo as a <strong>${role.charAt(0) + role.slice(1).toLowerCase()}</strong>.
          </p>
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${inviteUrl}"
               style="background: #2563eb; color: white; padding: 14px 32px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block;">
              Accept invitation
            </a>
          </div>
          <p style="color: #a8a29e; font-size: 12px; text-align: center; margin-bottom: 8px;">
            This invite link expires in 7 days.
          </p>
          <p style="color: #a8a29e; font-size: 12px; text-align: center;">
            If you didn't expect this invitation, you can safely ignore this email.
          </p>
        </div>
      `,
    });
  }

  async sendWelcomeEmail(email: string, firstName: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Welcome to Flareo! 🎉',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome, ${firstName}!</h2>
          <p>Thanks for joining Flareo. You're on a 14-day free trial.</p>
          <p>Get started by connecting your first cloud account:</p>
          <p>
            <a href="${this.configService.get('app.frontendUrl')}/cloud-accounts/new"
               style="background: #3182ce; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
              Connect Cloud Account
            </a>
          </p>
        </div>
      `,
    });
  }
}
