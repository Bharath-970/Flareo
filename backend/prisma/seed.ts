import { PrismaClient, CloudProvider, AccountStatus, RecommendationType, RecommendationStatus, BudgetPeriod, AlertThresholdType, AnomalySeverity } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

const USER_EMAIL = process.env.SEED_EMAIL ?? 'demo@flareo.in';
const ORG_SLUG   = 'acme-corp';

const AWS_SERVICES = [
  { name: 'Amazon EC2',             region: 'ap-south-1', base: 680,  variance: 120 },
  { name: 'Amazon RDS',             region: 'ap-south-1', base: 290,  variance: 40  },
  { name: 'Amazon S3',              region: 'us-east-1',  base: 85,   variance: 30  },
  { name: 'AWS Lambda',             region: 'ap-south-1', base: 28,   variance: 18  },
  { name: 'Amazon CloudFront',      region: 'us-east-1',  base: 110,  variance: 50  },
  { name: 'Elastic Load Balancing', region: 'ap-south-1', base: 38,   variance: 8   },
  { name: 'Amazon Route 53',        region: 'us-east-1',  base: 12,   variance: 3   },
  { name: 'Amazon CloudWatch',      region: 'ap-south-1', base: 22,   variance: 8   },
  { name: 'AWS Data Transfer',      region: 'ap-south-1', base: 65,   variance: 25  },
];

// Spike events: { daysAgo, service, multiplier }
const SPIKES = [
  { day: 65, service: 'Amazon EC2',        mult: 4.1  }, // big EC2 runaway
  { day: 42, service: 'Amazon CloudFront', mult: 5.8  }, // traffic surge
  { day: 28, service: 'Amazon RDS',        mult: 2.9  }, // RDS overload
  { day: 14, service: 'Amazon EC2',        mult: 2.4  }, // smaller EC2 event
  { day: 6,  service: 'AWS Data Transfer', mult: 6.2  }, // recent data egress spike
  { day: 3,  service: 'Amazon EC2',        mult: 1.8  }, // ongoing elevated EC2
];

function jitter(base: number, variance: number) {
  // Skew slightly positive to feel realistic (cloud costs rarely go negative)
  return +(base + (Math.random() * variance * 1.4 - variance * 0.4)).toFixed(6);
}

// Weekend factor — costs dip ~20% Sat/Sun
function weekendFactor(date: Date): number {
  const day = date.getDay();
  return (day === 0 || day === 6) ? 0.78 : 1;
}

// Gradual growth trend — costs rise ~18% over 90 days
function growthFactor(daysFromStart: number): number {
  return 1 + daysFromStart * 0.002;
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
    const date  = daysAgo(d);
    const gf    = growthFactor(89 - d);
    const wf    = weekendFactor(date);
    let dayTotal = 0;
    const breakdown: Record<string, number> = {};

    for (const svc of AWS_SERVICES) {
      let amount = jitter(svc.base, svc.variance) * gf * wf;

      // Apply spike multipliers
      const spike = SPIKES.find(s => s.day === d && s.service === svc.name);
      if (spike) amount *= spike.mult;

      amount = +Math.max(amount, 0.01).toFixed(6);
      dayTotal += amount;
      breakdown[svc.name] = +((breakdown[svc.name] ?? 0) + amount).toFixed(4);

      costRecords.push({
        cloudAccountId: account.id,
        date,
        service:  svc.name,
        region:   svc.region,
        amount,
        currency: 'INR',
      });
    }

    dailySummaries.push({
      cloudAccountId: account.id,
      date,
      totalAmount: +dayTotal.toFixed(6),
      currency:    'INR',
      breakdown,
    });
  }

  await prisma.costRecord.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.dailyCostSummary.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.costRecord.createMany({ data: costRecords, skipDuplicates: true });
  await prisma.dailyCostSummary.createMany({ data: dailySummaries, skipDuplicates: true });
  console.log(`✓  ${costRecords.length} cost records + 90 daily summaries`);

  await prisma.costAnomaly.deleteMany({ where: { cloudAccountId: account.id } });
  await prisma.costAnomaly.createMany({
    data: [
      {
        cloudAccountId: account.id, date: daysAgo(65),
        service: 'Amazon EC2', region: 'ap-south-1',
        expectedAmount: 680, actualAmount: 2788, deviation: 3.1, severity: AnomalySeverity.CRITICAL,
        description: 'EC2 spend spiked 4.1× above baseline — runaway autoscaling group in ap-south-1.',
      },
      {
        cloudAccountId: account.id, date: daysAgo(42),
        service: 'Amazon CloudFront', region: 'us-east-1',
        expectedAmount: 110, actualAmount: 638, deviation: 4.8, severity: AnomalySeverity.HIGH,
        description: 'CloudFront data transfer spiked 5.8× — potential DDoS or viral traffic event.',
      },
      {
        cloudAccountId: account.id, date: daysAgo(28),
        service: 'Amazon RDS', region: 'ap-south-1',
        expectedAmount: 290, actualAmount: 841, deviation: 1.9, severity: AnomalySeverity.HIGH,
        description: 'RDS CPU and I/O spiked 2.9× — long-running queries or missing index detected.',
      },
      {
        cloudAccountId: account.id, date: daysAgo(6),
        service: 'AWS Data Transfer', region: 'ap-south-1',
        expectedAmount: 65, actualAmount: 403, deviation: 5.2, severity: AnomalySeverity.CRITICAL,
        description: 'Data transfer spiked 6.2× in the last 6 days — possible large uncompressed export.',
      },
    ],
  });
  console.log(`✓  4 anomalies seeded`);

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
      currentSpend:    41800,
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
