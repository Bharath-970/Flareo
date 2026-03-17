import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Role, PlanTier, SubscriptionStatus } from '../../packages/shared/src/types/enums';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create demo user
  const passwordHash = await bcrypt.hash('Demo@1234!', 12);

  const user = await prisma.user.upsert({
    where: { email: 'demo@flareo.in' },
    update: { passwordHash },
    create: {
      email: 'demo@flareo.in',
      passwordHash,
      firstName: 'Demo',
      lastName: 'User',
      isEmailVerified: true,
    },
  });

  console.log(`✅ User: ${user.email}`);

  // Create demo organization
  const org = await prisma.organization.upsert({
    where: { slug: 'demo-org' },
    update: {},
    create: {
      name: 'Demo Organization',
      slug: 'demo-org',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    },
  });

  console.log(`✅ Organization: ${org.name}`);

  // Add user as admin
  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: {},
    create: {
      organizationId: org.id,
      userId: user.id,
      role: Role.ADMIN,
    },
  });

  // Create starter subscription (trial)
  await prisma.subscription.upsert({
    where: { organizationId: org.id },
    update: {},
    create: {
      organizationId: org.id,
      tier: PlanTier.STARTER,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days trial
    },
  });

  console.log(`✅ Subscription: ${PlanTier.STARTER} (trial)`);
  console.log('');
  console.log('🎉 Seed complete!');
  console.log('   Email:    demo@flareo.in');
  console.log('   Password: Demo@1234!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
