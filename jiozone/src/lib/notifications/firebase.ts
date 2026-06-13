import type { App } from 'firebase-admin/app'

let app: App | null = null

export function getFirebaseAdmin(): App {
  if (app) return app

  // Lazy import so build doesn't fail if firebase-admin isn't installed yet
  const { initializeApp, getApps, cert } = require('firebase-admin/app')

  if (getApps().length > 0) {
    app = getApps()[0]
    return app!
  }

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!serviceAccount) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON env var not set')

  app = initializeApp({ credential: cert(JSON.parse(serviceAccount)) })
  return app!
}
