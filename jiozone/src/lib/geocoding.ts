export interface GeocodeResult {
  latitude:  number
  longitude: number
  formatted: string
  state?:    string
  city?:     string
}

function isPreciseEnough(result: any): boolean {
  const types: string[] = result.types ?? []
  const isCountryOnly = types.includes('country')
  const isStateOnly   = types.every((t: string) =>
    ['administrative_area_level_1', 'country', 'political'].includes(t)
  )
  if (isCountryOnly || isStateOnly) return false
  const componentTypes: string[] = (result.address_components ?? [])
    .flatMap((c: any) => c.types as string[])
  return componentTypes.some(t =>
    ['locality', 'sublocality', 'sublocality_level_1', 'neighborhood'].includes(t)
  )
}

function extractComponent(result: any, type: string): string | undefined {
  const components = result.address_components ?? []
  const found = components.find((c: any) => c.types.includes(type))
  return found?.long_name
}

export async function geocodeAddress(address: string): Promise<GeocodeResult | null> {
  const key = process.env.GOOGLE_GEOCODING_KEY
  if (!key) {
    console.warn('[geocoding] GOOGLE_GEOCODING_KEY not set, skipping')
    return null
  }

  try {
    const query = encodeURIComponent(`${address}, Malaysia`)
    const url   = `https://maps.googleapis.com/maps/api/geocode/json?address=${query}&key=${key}&region=my&language=en`
    const res   = await fetch(url, { next: { revalidate: 0 } })
    const data  = await res.json()

    if (data.status !== 'OK' || !data.results?.length) {
      console.warn('[geocoding] failed:', data.status, address)
      return null
    }

    const result = data.results[0]

    if (!isPreciseEnough(result)) {
      console.warn('[geocoding] result too vague:', result.formatted_address)
      return null
    }

    const location = result.geometry.location

    // Extract state and city from address components
    const state = extractComponent(result, 'administrative_area_level_1')
    const city  = extractComponent(result, 'locality')
              ?? extractComponent(result, 'sublocality_level_1')
              ?? extractComponent(result, 'neighborhood')

    return {
      latitude:  location.lat,
      longitude: location.lng,
      formatted: result.formatted_address,
      state,
      city,
    }
  } catch (err) {
    console.error('[geocoding] error:', err)
    return null
  }
}
