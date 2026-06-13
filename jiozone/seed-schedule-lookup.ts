// prisma/seed-schedule-lookup.ts
// Run once to seed Admin-configurable default schedule templates into Lookup table.
// New merchants seeded from these on registration.
//
// JSON shape: { "hourSlot": "ScenarioType", ... }
// Unspecified hours default to NORMAL.
//
// To apply:  npx ts-node prisma/seed-schedule-lookup.ts

import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

// ─── Template definitions ─────────────────────────────────
// key = hourSlot (0-23), value = ScenarioType

const NORMAL_TEMPLATE = {
  weekday: {
    // CLOSED: early morning + late night
    0:'CLOSED',1:'CLOSED',2:'CLOSED',3:'CLOSED',4:'CLOSED',5:'CLOSED',6:'CLOSED',
    7:'QUIET',8:'QUIET',9:'NORMAL',10:'NORMAL',11:'NORMAL',
    // PEAK: lunch
    12:'PEAK',13:'PEAK',
    14:'NORMAL',15:'NORMAL',16:'NORMAL',17:'NORMAL',
    // PEAK: dinner
    18:'PEAK',19:'PEAK',20:'PEAK',
    21:'NORMAL',
    22:'CLOSED',23:'CLOSED',
  },
  weekend: {
    0:'CLOSED',1:'CLOSED',2:'CLOSED',3:'CLOSED',4:'CLOSED',5:'CLOSED',6:'CLOSED',7:'CLOSED',
    8:'QUIET',9:'NORMAL',10:'NORMAL',
    // PEAK: longer lunch on weekends
    11:'PEAK',12:'PEAK',13:'PEAK',14:'PEAK',
    15:'NORMAL',16:'NORMAL',17:'NORMAL',
    // PEAK: dinner
    18:'PEAK',19:'PEAK',20:'PEAK',21:'PEAK',
    22:'NORMAL',23:'CLOSED',
  },
}

async function main() {
  const templates = [
    { code: 'WEEKDAY',    name: JSON.stringify(NORMAL_TEMPLATE.weekday)  },
    { code: 'WEEKEND_PH', name: JSON.stringify(NORMAL_TEMPLATE.weekend) },
  ]

  for (const tpl of templates) {
    await prisma.lookup.upsert({
      where:  { type_code_country_lang: { type: 'DEFAULT_SCHEDULE', code: tpl.code, country: 'MY', lang: 'en' } },
      update: { name: tpl.name },
      create: {
        type:      'DEFAULT_SCHEDULE',
        code:      tpl.code,
        country:   'MY',
        lang:      'en',
        name:      tpl.name,
        isActive:  true,
        sortOrder: 0,
      },
    })
    console.log(`Seeded DEFAULT_SCHEDULE ${tpl.code}`)
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
