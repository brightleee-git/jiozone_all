import { NextRequest, NextResponse } from 'next/server'
import { geocodeAddress } from '@/lib/geocoding'

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address')
  if (!address || address.trim().length < 5) {
    return NextResponse.json({ found: false })
  }

  const result = await geocodeAddress(address)
  if (!result) {
    return NextResponse.json({ found: false })
  }

  return NextResponse.json({
    found:     true,
    formatted: result.formatted,
    latitude:  result.latitude,
    longitude: result.longitude,
    state:     result.state,
    city:      result.city,
  })
}
