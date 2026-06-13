export type CountryCode = 'MY' | 'SG'
export type CurrencyCode = 'MYR' | 'SGD'
export type LangKey = 'en' | 'zh' | 'ms'
export type PayoutMethod = 'DUITNOW' | 'PAYNOW' | 'BANK_TRANSFER'

export interface CountryConfig {
  code:       CountryCode
  name:       string
  domain:     string
  currency:   CurrencyCode
  symbol:     string
  timezone:   string
  languages:  LangKey[]
  payment:    PayoutMethod[]
  states:     { value: string; label: string }[]
  cities:     Record<string, { value: string; label: string }[]>
  defaultCity: string
}

export const COUNTRY_CONFIG: Record<CountryCode, CountryConfig> = {
  MY: {
    code:      'MY',
    name:      'Malaysia',
    domain:    'jio.zone',
    currency:  'MYR',
    symbol:    'RM',
    timezone:  'Asia/Kuala_Lumpur',
    languages: ['en', 'zh', 'ms'],
    payment:   ['DUITNOW', 'BANK_TRANSFER'],
    defaultCity: 'Johor Bahru',
    states: [
      { value: 'Johor',          label: 'Johor'          },
      { value: 'Selangor',       label: 'Selangor'       },
      { value: 'Kuala Lumpur',   label: 'Kuala Lumpur'   },
      { value: 'Penang',         label: 'Penang'         },
      { value: 'Perak',          label: 'Perak'          },
      { value: 'Sabah',          label: 'Sabah'          },
      { value: 'Sarawak',        label: 'Sarawak'        },
      { value: 'Negeri Sembilan',label: 'Negeri Sembilan'},
      { value: 'Melaka',         label: 'Melaka'         },
      { value: 'Kedah',          label: 'Kedah'          },
      { value: 'Kelantan',       label: 'Kelantan'       },
      { value: 'Terengganu',     label: 'Terengganu'     },
      { value: 'Pahang',         label: 'Pahang'         },
      { value: 'Perlis',         label: 'Perlis'         },
      { value: 'Putrajaya',      label: 'Putrajaya'      },
      { value: 'Labuan',         label: 'Labuan'         },
    ],
    cities: {
      'Johor': [
        { value: 'Johor Bahru',  label: 'Johor Bahru'  },
        { value: 'Skudai',       label: 'Skudai'       },
        { value: 'Iskandar Puteri', label: 'Iskandar Puteri' },
        { value: 'Kulai',        label: 'Kulai'        },
        { value: 'Batu Pahat',   label: 'Batu Pahat'   },
        { value: 'Muar',         label: 'Muar'         },
        { value: 'Kluang',       label: 'Kluang'       },
        { value: 'Segamat',      label: 'Segamat'      },
      ],
      'Selangor': [
        { value: 'Petaling Jaya', label: 'Petaling Jaya' },
        { value: 'Shah Alam',     label: 'Shah Alam'     },
        { value: 'Subang Jaya',   label: 'Subang Jaya'   },
        { value: 'Klang',         label: 'Klang'         },
        { value: 'Ampang',        label: 'Ampang'        },
        { value: 'Kajang',        label: 'Kajang'        },
        { value: 'Rawang',        label: 'Rawang'        },
      ],
      'Kuala Lumpur': [
        { value: 'Kuala Lumpur', label: 'Kuala Lumpur' },
        { value: 'Chow Kit',     label: 'Chow Kit'     },
        { value: 'Mont Kiara',   label: 'Mont Kiara'   },
        { value: 'Bangsar',      label: 'Bangsar'      },
        { value: 'Cheras',       label: 'Cheras'       },
      ],
      'Penang': [
        { value: 'George Town',  label: 'George Town'  },
        { value: 'Butterworth',  label: 'Butterworth'  },
        { value: 'Bayan Lepas',  label: 'Bayan Lepas'  },
      ],
      'Perak': [
        { value: 'Ipoh',         label: 'Ipoh'         },
        { value: 'Taiping',      label: 'Taiping'      },
        { value: 'Teluk Intan',  label: 'Teluk Intan'  },
      ],
    },
  },

  SG: {
    code:      'SG',
    name:      'Singapore',
    domain:    'sg.jio.zone',
    currency:  'SGD',
    symbol:    'S$',
    timezone:  'Asia/Singapore',
    languages: ['en', 'zh'],
    payment:   ['PAYNOW', 'BANK_TRANSFER'],
    defaultCity: 'Singapore',
    states: [],  // Singapore has no states
    cities: {
      '': [
        { value: 'Singapore', label: 'Singapore' },
      ],
    },
  },
}

// Helper: format price with correct currency symbol
export function formatPrice(amount: number, currency: CurrencyCode): string {
  const config = Object.values(COUNTRY_CONFIG).find(c => c.currency === currency)
  const symbol = config?.symbol ?? currency
  return `${symbol} ${amount.toFixed(2)}`
}

// Helper: get config by domain
export function getConfigByDomain(hostname: string): CountryConfig {
  return Object.values(COUNTRY_CONFIG).find(c => hostname.includes(c.domain))
    ?? COUNTRY_CONFIG.MY
}

// Helper: get cities for a state
export function getCities(country: CountryCode, state: string) {
  return COUNTRY_CONFIG[country]?.cities[state] ?? []
}
