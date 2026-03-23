import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { format, eachDayOfInterval } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

interface DoInvoiceItem {
  product: string;
  name: string;
  amount: string;
  duration: string;
  duration_unit: string;
}

interface DoInvoice {
  invoice_uuid: string;
  amount: string;
  invoice_period: string;
  updated_at: string;
  invoice_items?: DoInvoiceItem[];
}

@Injectable()
export class DigitalOceanProvider implements ICloudProvider {
  private readonly logger = new Logger(DigitalOceanProvider.name);
  private readonly doApiBase = 'https://api.digitalocean.com/v2';

  private getAxios(credentials: CloudProviderCredentials): AxiosInstance {
    // Support both legacy apiToken and OAuth accessToken
    const token = credentials.apiToken ?? credentials.accessToken;
    return axios.create({
      baseURL: this.doApiBase,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 25000,
    });
  }

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    try {
      const client = this.getAxios(credentials);
      const response = await client.get<{ account: { uuid: string } }>('/account');
      return !!response.data.account;
    } catch (err) {
      this.logger.warn(`DO credential verification failed: ${(err as Error).message}`);
      return false;
    }
  }

  async getAccountId(credentials: CloudProviderCredentials): Promise<string> {
    try {
      const client = this.getAxios(credentials);
      const response = await client.get<{ account: { uuid: string } }>('/account');
      return response.data.account.uuid;
    } catch {
      return 'unknown';
    }
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const results: CostDataPoint[] = [];

    try {
      const client = this.getAxios(credentials);

      // Get invoices list
      const invoicesResponse = await client.get<{ invoices: DoInvoice[] }>('/customers/my/invoices');
      const invoices = invoicesResponse.data.invoices ?? [];

      // Filter invoices that overlap with our date range
      const startMonth = format(startDate, 'yyyy-MM');
      const endMonth = format(endDate, 'yyyy-MM');

      for (const invoice of invoices) {
        const invoicePeriod = invoice.invoice_period; // format: "2024-01"
        if (invoicePeriod < startMonth || invoicePeriod > endMonth) continue;

        // Get invoice details
        const detailResponse = await client.get<{ invoice_items: DoInvoiceItem[] }>(
          `/customers/my/invoices/${invoice.invoice_uuid}`,
        );
        const items = detailResponse.data.invoice_items ?? [];

        // Distribute costs across days in the period
        const periodStart = new Date(`${invoicePeriod}-01`);
        const periodEnd = new Date(periodStart);
        periodEnd.setMonth(periodEnd.getMonth() + 1);
        periodEnd.setDate(periodEnd.getDate() - 1);

        const clampedStart = startDate > periodStart ? startDate : periodStart;
        const clampedEnd = endDate < periodEnd ? endDate : periodEnd;
        const days = eachDayOfInterval({ start: clampedStart, end: clampedEnd });

        for (const item of items) {
          const totalAmount = parseFloat(item.amount);
          const dailyAmount = days.length > 0 ? totalAmount / days.length : totalAmount;

          for (const day of days) {
            results.push({
              date: day,
              service: item.product,
              region: undefined,
              amount: dailyAmount,
              currency: 'USD',
              usageType: item.name,
            });
          }
        }
      }
    } catch (err) {
      this.logger.error(`DigitalOcean cost fetch failed: ${(err as Error).message}`);
    }

    this.logger.log(`DigitalOcean: fetched ${results.length} cost records`);
    return results;
  }
}
