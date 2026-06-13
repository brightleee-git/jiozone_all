// src/lib/scheduleTemplates.ts
// Shared between Admin (seed/edit) and Merchant (load)

export type ScenarioType = 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED'
export type ScheduleTemplate = Record<number, ScenarioType>
export type TemplateKey = 'EARLY_BIRD' | 'REGULAR' | 'NIGHT_MARKET' | '24H'

export interface ScheduleTemplateConfig {
  key:         TemplateKey
  labelEn:     string
  labelZh:     string
  labelMs:     string
  descEn:      string
  descZh:      string
  descMs:      string
  weekday:     ScheduleTemplate
  weekend:     ScheduleTemplate
}

// ─── Helper ───────────────────────────────────────────────

function build(map: [number[], ScenarioType][]): ScheduleTemplate {
  const tpl: ScheduleTemplate = {}
  for (const [hours, sc] of map) {
    for (const h of hours) tpl[h] = sc
  }
  // Fill remaining hours as NORMAL
  for (let h = 0; h < 24; h++) {
    if (!(h in tpl)) tpl[h] = 'NORMAL'
  }
  return tpl
}

function range(from: number, to: number): number[] {
  // inclusive both ends
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

// ─── Templates ────────────────────────────────────────────

export const SCHEDULE_TEMPLATES: ScheduleTemplateConfig[] = [
  {
    key:     'EARLY_BIRD',
    labelEn: 'Early bird',
    labelZh: '早市',
    labelMs: 'Awal pagi',
    descEn:  '6am – 3pm · Breakfast & brunch focus',
    descZh:  '早上 6 时至下午 3 时 · 以早餐为主',
    descMs:  '6pg – 3ptg · Fokus sarapan & brunch',
    weekday: build([
      [range(0, 5),   'CLOSED'],
      [range(6, 8),   'PEAK'  ],  // breakfast rush
      [range(9, 10),  'NORMAL'],
      [range(11, 13), 'QUIET' ],  // winding down before close
      [range(14, 23), 'CLOSED'],
    ]),
    weekend: build([
      [range(0, 5),   'CLOSED'],
      [range(6, 9),   'PEAK'  ],  // weekend brunch longer
      [range(10, 11), 'NORMAL'],
      [range(12, 14), 'QUIET' ],
      [range(15, 23), 'CLOSED'],
    ]),
  },
  {
    key:     'REGULAR',
    labelEn: 'Regular',
    labelZh: '正常营业',
    labelMs: 'Biasa',
    descEn:  '10am – 10pm · Standard F&B hours',
    descZh:  '早上 10 时至晚上 10 时 · 标准餐饮营业时间',
    descMs:  '10pg – 10mlm · Waktu biasa F&B',
    weekday: build([
      [range(0, 9),   'CLOSED'],
      [range(10, 11), 'NORMAL'],
      [range(12, 13), 'PEAK'  ],  // lunch
      [range(14, 17), 'QUIET' ],  // afternoon lull
      [range(18, 20), 'PEAK'  ],  // dinner
      [range(21, 22), 'NORMAL'],
      [range(23, 23), 'CLOSED'],
    ]),
    weekend: build([
      [range(0, 8),   'CLOSED'],
      [range(9, 10),  'NORMAL'],
      [range(11, 14), 'PEAK'  ],  // longer lunch on weekends
      [range(15, 17), 'QUIET' ],
      [range(18, 21), 'PEAK'  ],  // longer dinner
      [range(22, 23), 'NORMAL'],
    ]),
  },
  {
    key:     'NIGHT_MARKET',
    labelEn: 'Night market',
    labelZh: '夜市',
    labelMs: 'Pasar malam',
    descEn:  '5pm – 2am · Evening & supper crowd',
    descZh:  '下午 5 时至凌晨 2 时 · 夜市宵夜',
    descMs:  '5ptg – 2pg · Waktu malam & supper',
    weekday: build([
      [range(0, 1),   'QUIET' ],  // last supper crowd
      [range(2, 16),  'CLOSED'],
      [range(17, 18), 'NORMAL'],
      [range(19, 22), 'PEAK'  ],  // night market peak
      [range(23, 23), 'QUIET' ],  // late night wind down
    ]),
    weekend: build([
      [range(0, 2),   'QUIET' ],  // longer weekend late night
      [range(3, 15),  'CLOSED'],
      [range(16, 17), 'NORMAL'],
      [range(18, 23), 'PEAK'  ],  // weekend peak longer
    ]),
  },
  {
    key:     '24H',
    labelEn: '24 hours',
    labelZh: '24 小时',
    labelMs: '24 jam',
    descEn:  'Always open · No closed slots',
    descZh:  '全天营业 · 无休息时段',
    descMs:  'Sentiasa buka · Tiada waktu tutup',
    weekday: build([
      [range(0, 5),   'QUIET' ],  // deep night — higher discount
      [range(6, 9),   'NORMAL'],
      [range(10, 11), 'NORMAL'],
      [range(12, 13), 'PEAK'  ],  // lunch
      [range(14, 17), 'NORMAL'],
      [range(18, 20), 'PEAK'  ],  // dinner
      [range(21, 23), 'NORMAL'],
    ]),
    weekend: build([
      [range(0, 5),   'QUIET' ],
      [range(6, 10),  'NORMAL'],
      [range(11, 14), 'PEAK'  ],
      [range(15, 17), 'NORMAL'],
      [range(18, 22), 'PEAK'  ],
      [range(23, 23), 'NORMAL'],
    ]),
  },
]

export const TEMPLATE_MAP = Object.fromEntries(
  SCHEDULE_TEMPLATES.map(t => [t.key, t])
) as Record<TemplateKey, ScheduleTemplateConfig>
