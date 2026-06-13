import { z } from 'zod'

export const step1Schema = z.object({
  storeName:      z.string().min(2, 'Store name is required'),
  email:          z.string().email('Valid email required'),
  password:       z.string().min(8, 'Minimum 8 characters'),
  category:       z.enum(['FNB', 'RETAIL']),
  subCategory:    z.string().optional(),
  contactNumber:  z.string().min(8, 'Valid phone number required'),
  whatsappNumber: z.string().optional(),
  address:        z.string().min(5, 'Full address required'),
  halalStatus:    z.enum(['HALAL_MALAY_OWNER', 'HALAL_NON_MALAY_OWNER', 'NOT_HALAL']),
  country:        z.string().default('MY'),
  state:          z.string().min(1, 'Please select a state'),
  city:           z.string().min(1, 'Please select a city'),
  payoutMethod:   z.enum(['DUITNOW', 'BANK_TRANSFER']).default('DUITNOW'),
  duitnowId:      z.string().optional(),
  bankName:       z.string().optional(),
  bankAccountNo:  z.string().optional(),
  bankAccountName:z.string().optional(),
})

export type Step1Data = z.infer<typeof step1Schema>
