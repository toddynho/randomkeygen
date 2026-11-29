import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Fixed bottom-center dark pill for short status flashes
 * ("Generated new passwords", "Exported 25 passwords — handle with care").
 */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/12 bg-[rgba(22,24,30,0.94)] px-[18px] py-2.5 text-14 font-medium text-white shadow-[0_10px_32px_rgba(0,0,0,0.28)] backdrop-blur-md"
    >
      <span aria-hidden="true" className="font-bold text-[#7fe0a8]">✓</span>
      <span>{message}</span>
    </div>
  )
}

/** Returns [message, flash]. flash(msg) shows the toast for ~1.5s. */
export function useToast(duration = 1500): [string | null, (msg: string) => void] {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const flash = useCallback(
    (msg: string) => {
      clearTimeout(timer.current)
      setMessage(msg)
      timer.current = setTimeout(() => setMessage(null), duration)
    },
    [duration],
  )

  return [message, flash]
}
