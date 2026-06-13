'use client'
// src/components/layout/PageTransition.tsx
//
// Wraps each dashboard page with a subtle fade + slide-up transition.
// Uses framer-motion AnimatePresence + usePathname as key.
//
// Install once: npm install framer-motion
//
// Effect: page fades in + slides up 8px over 220ms.
// Feels like native tab switching without being distracting.

import { motion, AnimatePresence } from 'framer-motion'
import { usePathname }             from 'next/navigation'

interface Props {
  children: React.ReactNode
}

const variants = {
  hidden:  { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -4 },
}

export default function PageTransition({ children }: Props) {
  const pathname = usePathname()

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        variants={variants}
        initial="hidden"
        animate="visible"
        exit="exit"
        transition={{
          duration: 0.22,
          ease:     [0.16, 1, 0.3, 1],  // ease-out-expo
        }}
        // Full height so layout doesn't collapse during transition
        style={{ minHeight: '100%' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
