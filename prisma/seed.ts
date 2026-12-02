import { PrismaClient, Role, BillingInterval, SubscriptionStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin123!', 10);
  const customerPasswordHash = await bcrypt.hash('Customer123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@subscriptx.dev' },
    update: {},
    create: {
      email: 'admin@subscriptx.dev',
      passwordHash: adminPasswordHash,
      fullName: 'SubscriptX Admin',
      role: Role.ADMIN,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@subscriptx.dev' },
    update: {},
    create: {
      email: 'customer@subscriptx.dev',
      passwordHash: customerPasswordHash,
      fullName: 'Demo Customer',
      role: Role.CUSTOMER,
    },
  });

  const starterPlan = await prisma.plan.upsert({
    where: { id: 'seed-plan-starter' },
    update: {},
    create: {
      id: 'seed-plan-starter',
      name: 'Starter',
      description: 'Entry-level plan for small projects',
      interval: BillingInterval.MONTHLY,
      priceCents: 1900,
      usageLimit: 1000,
    },
  });

  const proPlan = await prisma.plan.upsert({
    where: { id: 'seed-plan-pro' },
    update: {},
    create: {
      id: 'seed-plan-pro',
      name: 'Pro',
      description: 'For growing SaaS teams',
      interval: BillingInterval.MONTHLY,
      priceCents: 4900,
      usageLimit: 10000,
    },
  });

  await prisma.plan.upsert({
    where: { id: 'seed-plan-enterprise' },
    update: {},
    create: {
      id: 'seed-plan-enterprise',
      name: 'Enterprise',
      description: 'Unlimited usage, annual billing',
      interval: BillingInterval.YEARLY,
      priceCents: 499900,
      usageLimit: null,
    },
  });

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  await prisma.subscription.upsert({
    where: { id: 'seed-subscription-demo' },
    update: {},
    create: {
      id: 'seed-subscription-demo',
      userId: customer.id,
      planId: starterPlan.id,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    },
  });

  console.log('Seed complete:', { admin: admin.email, customer: customer.email, plans: [starterPlan.name, proPlan.name] });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
