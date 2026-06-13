// src/app/user/login/page.tsx
import { Suspense } from 'react'
import UserLoginForm from './UserLoginForm'

export default function UserLoginPage() {
  return (
    <Suspense>
      <UserLoginForm />
    </Suspense>
  )
}
