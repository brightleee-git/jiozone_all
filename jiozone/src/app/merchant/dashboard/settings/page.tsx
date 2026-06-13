// src/app/merchant/dashboard/settings/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import SettingsClient       from './SettingsClient'

export default async function SettingsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')
  const merchantId = (session.user as any).merchantId
  if (!merchantId)   redirect('/merchant/login')

  const merchant = await prisma.merchant.findUnique({
    where:  { id: merchantId },
    select: {
      id:             true,
      slug:           true,
      storeName:      true,
      storeNameZh:    true,
      storeNameMs:    true,
      subCategory:    true,
      contactNumber:  true,
      whatsappNumber: true,
      descriptionEn:  true,
      descriptionZh:  true,
      descriptionMs:  true,
      businessHours:  true,
      halalStatus:    true,
      photos: {
        select:  { id: true, url: true, type: true, order: true },
        orderBy: { order: 'asc' },
      },
    },
  })

  if (!merchant) redirect('/merchant/login')

  const logoPhoto     = merchant.photos.find(p => p.type === 'LOGO')
  const bannerPhoto   = merchant.photos.find(p => p.type === 'BANNER')
  const galleryPhotos = merchant.photos
    .filter(p => p.type === 'GALLERY')
    .map(p => ({ id: p.id, url: p.url, order: p.order }))

  return (
    <SettingsClient
      merchant={{
        id:             merchant.id,
        slug:           merchant.slug ?? '',
        storeName:      merchant.storeName,
        storeNameZh:    merchant.storeNameZh ?? '',
        storeNameMs:    merchant.storeNameMs ?? '',
        subCategory:    merchant.subCategory ?? '',
        contactNumber:  merchant.contactNumber,
        whatsappNumber: merchant.whatsappNumber ?? '',
        descriptionEn:  merchant.descriptionEn ?? '',
        descriptionZh:  merchant.descriptionZh ?? '',
        descriptionMs:  merchant.descriptionMs ?? '',
        businessHours:  merchant.businessHours ?? '',
        halalStatus:    merchant.halalStatus,
        logoUrl:        logoPhoto?.url    ?? null,
        logoId:         logoPhoto?.id     ?? null,
        bannerUrl:      bannerPhoto?.url  ?? null,
        bannerId:       bannerPhoto?.id   ?? null,
        galleryPhotos,
      }}
    />
  )
}
