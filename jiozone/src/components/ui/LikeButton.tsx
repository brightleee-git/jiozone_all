'use client'
// src/components/ui/LikeButton.tsx
// Drop into store page: <LikeButton merchantId={id} initialLiked={liked} />
import { useState } from 'react'
import { Heart } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'

interface Props {
  merchantId:   string
  initialLiked: boolean
  size?:        'sm' | 'md'
}

export default function LikeButton({ merchantId, initialLiked, size = 'md' }: Props) {
  const { data: session } = useSession()
  const sessionUser       = session?.user as any
  const isUser            = sessionUser?.role === 'user'
  const router            = useRouter()
  const [liked,   setLiked]   = useState(initialLiked)
  const [loading, setLoading] = useState(false)

  const toggle = async () => {
    if (!isUser) {
      router.push(`/user/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`)
      return
    }
    setLoading(true)
    const newLiked = !liked
    setLiked(newLiked) // optimistic
    try {
      await fetch('/api/user/like', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ merchantId, action: newLiked ? 'like' : 'unlike' }),
      })
    } catch {
      setLiked(!newLiked) // revert
    } finally {
      setLoading(false)
    }
  }

  const cls = size === 'sm'
    ? 'w-8 h-8 rounded-xl text-sm'
    : 'w-10 h-10 rounded-2xl'

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={liked ? 'Unlike' : 'Like this store'}
      className={`${cls} flex items-center justify-center border transition-all ${
        liked
          ? 'bg-red-50 border-red-200 text-red-500'
          : 'bg-white border-gray-200 text-gray-400 hover:text-red-400 hover:border-red-200'
      } disabled:opacity-60`}
    >
      <Heart
        className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5'}
        fill={liked ? 'currentColor' : 'none'}
      />
    </button>
  )
}
