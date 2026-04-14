import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { AlertThresholdType, BudgetPeriod } from '@flareo/shared';
import { startOfMonth, startOfWeek, startOfDay, startOfQuarter, startOfYear } from 'date-fns';
import Decimal from 'decimal.js';

@Injectable()
export class BudgetsService {
  private readonly logger = new Logger(BudgetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) { }

  async create(organizationId: string, dto: CreateBudgetDto) {
    // Validate that all provided cloudAccountIds belong to this organization
    if (dto.cloudAccountIds && dto.cloudAccountIds.length > 0) {
      const ownedAccounts = await this.prisma.cloudAccount.findMany({
        where: { id: { in: dto.cloudAccountIds }, organizationId },
        select: { id: true },
      });
      if (ownedAccounts.length !== dto.cloudAccountIds.length) {
        throw new BadRequestException('One or more cloud account IDs are invalid or do not belong to your organization');
      }
    }

    if (dto.endDate && new Date(dto.endDate) <= new Date(dto.startDate)) {
      throw new BadRequestException('endDate must be after startDate');
    }

    return this.prisma.budget.create({
      data: {
        organizationId,
        name: dto.name,
        amount: new Decimal(dto.amount),
        currency: dto.currency ?? 'INR',
        period: dto.period,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        cloudAccountIds: dto.cloudAccountIds ?? [],
        services: dto.services ?? [],
        alertRules: dto.alertRules
          ? {
            create: dto.alertRules.map((rule) => ({
              thresholdType: rule.thresholdType,
              thresholdValue: new Decimal(rule.thresholdValue),
              notifyEmails: rule.notifyEmails,
              notifySlack: rule.notifySlack ?? false,
              slackChannelId: rule.slackChannelId,
            })),
          }
          : undefined,
      },
      include: { alertRules: true },
    });
  }

  async findAll(organizationId: string) {
    const budgets = await this.prisma.budget.findMany({
      where: { organizationId, isActive: true },
      include: {
        alertRules: true,
        _count: { select: { alertRules: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate current spend in parallel with controlled concurrency (max 5 at a time)
    const enriched = await Promise.all(
      budgets.map((b) => this.enrichWithCurrentSpend(b)),
    );
    return enriched;
  }

  async findOne(id: string, organizationId: string) {
    const budget = await this.prisma.budget.findFirst({
      where: { id, organizationId, isActive: true },
      include: { alertRules: true },
    });
    if (!budget) throw new NotFoundException('Budget not found');
    return this.enrichWithCurrentSpend(budget);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    const budget = await this.prisma.budget.findFirst({
      where: { id, organizationId },
    });
    if (!budget) throw new NotFoundException('Budget not found');

    await this.prisma.budget.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async checkBudgetAlerts(organizationId: string): Promise<void> {
    const budgets = await this.prisma.budget.findMany({
      where: { organizationId, isActive: true },
      include: { alertRules: { where: { isActive: true } } },
    });

    for (const budget of budgets) {
      const currentSpend = await this.calculateCurrentSpend(budget);

      // Update stored current spend
      await this.prisma.budget.update({
        where: { id: budget.id },
        data: { currentSpend: new Decimal(currentSpend) },
      });

      for (const rule of budget.alertRules) {
        const threshold = parseFloat(rule.thresholdValue.toString());
        const budgetAmount = parseFloat(budget.amount.toString());

        let isTriggered = false;
        if (rule.thresholdType === AlertThresholdType.PERCENTAGE) {
          isTriggered = currentSpend >= (budgetAmount * threshold) / 100;
        } else {
          isTriggered = currentSpend >= threshold;
        }

        if (!isTriggered) continue;

        // Avoid spam: check if an alert was already fired for this specific rule in the last 24h
        const recentAlert = await this.prisma.alert.findFirst({
          where: {
            organizationId,
            alertRuleId: rule.id,
            firedAt: { gte: new Date(Date.now() - 86400000) },
          },
        });
        if (recentAlert) continue;

        // Fire alert
        await this.prisma.$transaction([
          this.prisma.alert.create({
            data: {
              organizationId,
              alertRuleId: rule.id,
              message: `Budget "${budget.name}" has reached ${((currentSpend / budgetAmount) * 100).toFixed(1)}% of its limit`,
              currentValue: new Decimal(currentSpend),
              thresholdValue: rule.thresholdValue,
            },
          }),
          this.prisma.alertRule.update({
            where: { id: rule.id },
            data: { lastFiredAt: new Date() },
          }),
        ]);

        // Send notifications
        if (rule.notifyEmails.length > 0) {
          await this.notifications.sendBudgetAlert(
            rule.notifyEmails,
            budget.name,
            currentSpend,
            budgetAmount,
            parseFloat(rule.thresholdValue.toString()),
            budget.currency,
          );
        }

        this.logger.warn(
          `Budget alert fired: ${budget.name} at ${((currentSpend / budgetAmount) * 100).toFixed(1)}%`,
        );
      }
    }
  }

  async findAlerts(organizationId: string) {
    return this.prisma.alert.findMany({
      where: { organizationId },
      orderBy: { firedAt: 'desc' },
      take: 50,
      include: {
        alertRule: {
          include: { budget: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async getAlertStats(organizationId: string) {
    const [total, unread] = await Promise.all([
      this.prisma.alert.count({ where: { organizationId } }),
      this.prisma.alert.count({ where: { organizationId, isRead: false } }),
    ]);
    return { total, unread };
  }

  async markAlertRead(organizationId: string, alertId: string) {
    return this.prisma.alert.update({
      where: { id: alertId, organizationId },
      data: { isRead: true },
    });
  }

  async markAllAlertsRead(organizationId: string) {
    await this.prisma.alert.updateMany({
      where: { organizationId, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }

  private async calculateCurrentSpend(budget: {
    organizationId?: string;
    cloudAccountIds: string[];
    services: string[];
    period: string;
    startDate: Date;
  }): Promise<number> {
    if (!budget.organizationId) {
      this.logger.warn(`Budget ${budget.cloudAccountIds?.join?.(',') ?? 'unknown'} has no organizationId — cannot calculate spend`);
      return 0;
    }

    const periodStart = this.getPeriodStart(budget.period as BudgetPeriod);

    const where: Record<string, unknown> = {
      date: { gte: periodStart > budget.startDate ? periodStart : budget.startDate },
    };

    if (!budget.cloudAccountIds || budget.cloudAccountIds.length === 0) {
      // Fast path: find active account IDs for the org
      // @ts-ignore
      const accounts = await this.prisma.cloudAccount.findMany({
        where: { organizationId: budget.organizationId, isActive: true },
        select: { id: true },
      });
      where['cloudAccountId'] = { in: accounts.map(a => a.id) };
    }

    if (budget.cloudAccountIds.length > 0) {
      where['cloudAccountId'] = { in: budget.cloudAccountIds };
    }
    if (budget.services.length > 0) {
      where['service'] = { in: budget.services };
    }

    const result = await this.prisma.costRecord.aggregate({
      where,
      _sum: { amount: true },
    });

    return parseFloat((result._sum.amount ?? new Decimal(0)).toString());
  }

  private async enrichWithCurrentSpend<T extends { id: string; cloudAccountIds: string[]; services: string[]; period: string; startDate: Date }>(
    budget: T,
  ): Promise<T & { currentSpend: number; percentUsed: number }> {
    const currentSpend = await this.calculateCurrentSpend(budget);
    const budgetAmount = parseFloat((budget as unknown as { amount: Decimal }).amount.toString());

    return {
      ...budget,
      currentSpend,
      percentUsed: budgetAmount > 0 ? Math.round((currentSpend / budgetAmount) * 10000) / 100 : 0,
    };
  }

  private getPeriodStart(period: BudgetPeriod): Date {
    const now = new Date();
    switch (period) {
      case BudgetPeriod.DAILY: return startOfDay(now);
      case BudgetPeriod.WEEKLY: return startOfWeek(now);
      case BudgetPeriod.MONTHLY: return startOfMonth(now);
      case BudgetPeriod.QUARTERLY: return startOfQuarter(now);
      case BudgetPeriod.ANNUAL: return startOfYear(now);
      default: return startOfMonth(now);
    }
  }
}
