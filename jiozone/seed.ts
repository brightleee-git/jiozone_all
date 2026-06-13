import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding subscription plans...')

  await prisma.subscriptionPlan.upsert({
    where: { code: 'FREE_TRIAL' },
    update: {},
    create: {
      name: 'Free Trial',
      code: 'FREE_TRIAL',
      country: 'MY',
      currency: 'MYR',
      durationDays: 60,
      priceMyr: 0,
      couponSharing: false,
      vipCoupons: false,
      birthdayCampaign: false,
      horoscopeCampaign: false,
      consumerReports: false,
      maxVipTiers: 0,
      descriptionEn: '60-day trial. Check-in scan only. No coupon sharing or VIP features.',
      isDefaultTrial: true,
      status: 'ACTIVE',
    },
  })

  await prisma.subscriptionPlan.upsert({
    where: { code: 'STANDARD' },
    update: {},
    create: {
      name: 'Standard',
      code: 'STANDARD',
      country: 'MY',
      currency: 'MYR',
      durationDays: 365,
      priceMyr: 1000,
      couponSharing: true,
      vipCoupons: true,
      birthdayCampaign: true,
      horoscopeCampaign: true,
      consumerReports: true,
      maxVipTiers: 3,
      descriptionEn: 'Full access. Coupon sharing, VIP tiers, campaigns, reports. Annual plan.',
      isDefaultTrial: false,
      status: 'ACTIVE',
    },
  })

  console.log('Done!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
