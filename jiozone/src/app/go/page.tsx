import { redirect } from 'next/navigation'

interface Props {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

function sp(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

export default async function GoPage({ searchParams }: Props) {
  const params = await searchParams

  const to      = sp(params.to)
  const scan    = sp(params.scan)
  const ref     = sp(params.ref)
  const coupon  = sp(params.coupon)
  const action  = sp(params.action)

  // /go?to=/some/path&ref=xxx  → direct path redirect
  if (to) {
    const qs = ref ? `?ref=${ref}` : ''
    redirect(`${to.startsWith('/') ? to : `/${to}`}${qs}`)
  }

  // /go?scan=merchantSlug&ref=xxx  → merchant store page (NFC / QR scan)
  if (scan) {
    const qs = ref ? `?ref=${ref}` : ''
    redirect(`/${scan}${qs}`)
  }

  // /go?action=coupon  → user coupon list
  if (action === 'coupon' || coupon) {
    redirect('/user/dashboard/coupons')
  }

  // /go?action=earn  → user earnings
  if (action === 'earn' || action === 'earnings') {
    redirect('/user/dashboard/earnings')
  }

  // /go?action=scan  → merchant scan page
  if (action === 'scan') {
    redirect('/merchant/dashboard/scan')
  }

  // fallback
  redirect('/')
}
