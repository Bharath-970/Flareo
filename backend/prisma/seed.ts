import { PrismaClient, CloudProvider, AccountStatus, RecommendationType, RecommendationStatus, BudgetPeriod, AlertThresholdType, AnomalySeverity } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

const USER_EMAIL = process.env.SEED_EMAIL ?? 'demo@flareo.in';
const ORG_SLUG   = 'acme-corp';

const AWS_SERVICES = [
  { name: 'Amazon EC2',             region: 'ap-south-1', base: 420, variance: 60 },
  { name: 'Amazon RDS',             region: 'ap-south-1', base: 180, variance: 20 },
  { name: 'Amazon S3',              region: 'us-east-1',  base: 45,  variance: 15 },
  { name: 'AWS Lambda',             region: 'ap-south-1', base: 12,  variance: 8  },
  { name: 'Amazon CloudFront',      region: 'us-east-1',  base: 55,  variance: 20 },
  { name: 'Elastic Load Balancing', region: 'ap-south-1', base: 22,  variance: 5  },
  { name: 'Amazon Route 53',        region: 'us-east-1',  base: 8,   variance: 2  },
  { name: 'Amazon CloudWatch',      region: 'ap-south-1', base: 14,  variance: 4  },
  { name: 'AWS Data Transfer',      region: 'ap-south-1', base: 30,  variance: 10 },
];

function jitter(base: number, variance: number) {
  return +(base + (Math.random() - 0.5) * variance * 2).toFixed(6);
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function main() {
  console.log(`\nSeeding for user: ${USER_EMAIL}\n`);

  const user = await prisma.user.findUnique({ where: { email: USER_EMAIL } });
  if (!user) {
    console.error(`❌  No user with email "${USER_EMAIL}". Register first or set SEED_EMAIL=your@email.com`);
    process.exit(1);
  }
  console.log(`✓  User: ${user.firstName} ${user.lastName}`);

  const org = await prisma.organization.upsert({
    where:  { slug: ORG_SLUG },
    update: {},
    create: {
      name:     'Acme Corp',
      slug:     ORG_SLUG,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      subscription: {
        create: {
          tier:               'PROFESSIONAL',
          status:             'ACTIVE',
          cloudAccountLimit:  10,
          seats:              5,
          currentPeriodStart: daysAgo(30),
          currentPeriodEnd:   new Date(Date.now() + 30 * 86400000),
        },
      },
    },
  });
  console.log(`✓  Org: ${org.name}`);

  await prisma.organizationMember.upsert({
    where:  { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: {},
    create: { organizationId: org.id, userId: user.id, role: 'ADMIN' },
  });

  const account = await prisma.cloudAccount.upsert({
    where:  { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id:             '00000000-0000-0000-0000-000000000001',
      organizationId: org.id,
      provider:       CloudProvider.AWS,
      name:           'Production AWS',
      accountId:      '123456789012',
      encryptedCreds: Buffer.from('{"accessKeyId":"DEMO","secretAccessKey":"DEMO"}').toString('base64'),
      credIv:         crypto.randomBytes(12).toString('hex'),
      status:         AccountStatus.ACTIVE,
      lastSyncAt:     new Date(),
      metadata:       { region: 'ap-south-1' },
    },
  });
  console.log(`✓  Cloud account: ${account.name}`);

  console.log(`   Generating 90 days of cost data...`);
  const costRecords: any[] = [];
  const dailySummaries: any[] = [];

  for (let d = 89; d >= 0; d--) {
    const date = daysAgo(d);
    const trend = 1 + (89 - d) * 0.0015;
    const anomaly = d === 20;
    let dayTotal = 0;
    const breakdown: Record<string, number> = {};

    for (const svc of AWS_SERVICES) {
      let amount = jitter(svc.base, svc.variance) * trend;
      if (anomaly && svc.name === 'Amazon EC2') amount *= 3.2;
      amount = +amount.toFixed(6);
      dayTotal += amount;
      breakdown[svc.name] = +(breakdown[svc.name] ?? 0) + amount;
      costRecords.push({
        cloudAccountId: account.id,
        date,
        service:        svc.name,
        region:         svc.region,
        amount,
        currency:       'USD',
      });
    }

    dailySummaries.push({
      cloudAccountId: account.id,
      date,
      totalAmount:    +dayTotal.toFixed(6),
      currency:       'USD',
      breakdown,
    });
  }

  await prisma.costRecord.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.dailyCostSummary.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.costRecord.createMany({ data: costRecords, skipDuplicates: true });
  await prisma.dailyCostSummary.createMany({ data: dailySummaries, skipDuplicates: true });
  console.log(`✓  ${costRecords.length} cost records + 90 daily summaries`);

  await prisma.costAnomaly.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.costAnomaly.create({
    data: {
      cloudAccountId: account.id,
      date:           daysAgo(20),
      service:        'Amazon EC2',
      region:         'ap-south-1',
      expectedAmount: 420,
      actualAmount:   1344,
      deviation:      2.2,
      severity:       AnomalySeverity.HIGH,
      description:    'EC2 spend spiked 3.2× above baseline — possibly a runaway autoscaling event.',
    },
  });
  console.log(`✓  1 anomaly (EC2 spike 20 days ago)`);

  await prisma.recommendation.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.recommendation.createMany({
    data: [
      {
        cloudAccountId: account.id, type: RecommendationType.RIGHTSIZING, status: RecommendationStatus.OPEN,
        title: 'Downsize over-provisioned EC2 instances',
        description: '14 EC2 instances in ap-south-1 are at <15% avg CPU over 30 days. Downsizing to t3.small saves ~38%.',
        resourceType: 'EC2 Instance', region: 'ap-south-1', estimatedMonthlySavings: 13247, currency: 'INR', effort: 'Low', priority: 1,
      },
      {
        cloudAccountId: account.id, type: RecommendationType.RESERVED_INSTANCE, status: RecommendationStatus.OPEN,
        title: 'Purchase 1-year Reserved Instances for RDS',
        description: 'RDS cluster has run continuously for 60+ days. 1-year RI saves ~42% vs on-demand.',
        resourceType: 'RDS Instance', region: 'ap-south-1', estimatedMonthlySavings: 6275, currency: 'INR', effort: 'Low', priority: 2,
      },
      {
        cloudAccountId: account.id, type: RecommendationType.STORAGE_OPTIMIZATION, status: RecommendationStatus.OPEN,
        title: 'Enable S3 Intelligent-Tiering',
        description: '3 S3 buckets have cold objects not accessed in 30+ days. Intelligent-Tiering cuts storage cost automatically.',
        resourceType: 'S3 Bucket', region: 'us-east-1', estimatedMonthlySavings: 1511, currency: 'INR', effort: 'Low', priority: 3,
      },
      {
        cloudAccountId: account.id, type: RecommendationType.IDLE_RESOURCE, status: RecommendationStatus.IN_PROGRESS,
        title: 'Terminate idle Load Balancer',
        description: '1 ALB has received 0 requests in 14 days, costing ~₹1,328/month with no traffic.',
        resourceType: 'Application Load Balancer', region: 'ap-south-1', estimatedMonthlySavings: 1328, currency: 'INR', effort: 'Low', priority: 4,
      },
    ],
  });
  console.log(`✓  4 recommendations`);

  await prisma.budget.deleteMany({ where: { organizationId: org.id } });
  await prisma.budget.create({
    data: {
      organizationId:  org.id,
      name:            'Monthly Cloud Budget',
      amount:          25000,
      currency:        'INR',
      period:          BudgetPeriod.MONTHLY,
      startDate:       new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      cloudAccountIds: [account.id],
      services:        [],
      currentSpend:    18200,
      alertRules: {
        create: [
          { thresholdType: AlertThresholdType.PERCENTAGE, thresholdValue: 80,  notifyEmails: [user.email] },
          { thresholdType: AlertThresholdType.PERCENTAGE, thresholdValue: 100, notifyEmails: [user.email] },
        ],
      },
    },
  });
  console.log(`✓  Budget: ₹25,000/month (72.8% used)`);

  console.log(`\n✅  Done! Open http://localhost:3001 and log in.\n`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
