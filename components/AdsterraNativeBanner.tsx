'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  ADSTERRA_CONTAINER_ID,
  ADSTERRA_SCRIPT_ID,
  ADSTERRA_SCRIPT_SRC,
  adsterraAllowed,
  adsterraEnabled,
} from '@/lib/adsterra'
import { CONSENT_GRANTED_EVENT, hasConsent } from '@/lib/analytics'

/**
 * Adsterra Native Banner for free public pages.
 *
 * React will not run a script tag it creates, so the publisher script is
 * added by hand after mount. Only one copy is kept in the document: moving
 * to another allowed page replaces that tag so the container can fill again,
 * and leaving an allowed page removes the tag with the container. The unit
 * loads only after the visitor taps Accept, matching the other advertising
 * tags on this site.
 */
export default function AdsterraNativeBanner() {
  const pathname = usePathname()
  const allowed =
    adsterraEnabled() && !!pathname && adsterraAllowed(pathname)
  const [consented, setConsented] = useState(false)

  useEffect(() => {
    setConsented(hasConsent())
    const onAccept = () => setConsented(true)
    window.addEventListener(CONSENT_GRANTED_EVENT, onAccept)
    return () => window.removeEventListener(CONSENT_GRANTED_EVENT, onAccept)
  }, [])

  const show = allowed && consented

  useEffect(() => {
    if (!show) {
      document.getElementById(ADSTERRA_SCRIPT_ID)?.remove()
      return
    }

    const container = document.getElementById(ADSTERRA_CONTAINER_ID)
    if (!container) return

    document.getElementById(ADSTERRA_SCRIPT_ID)?.remove()
    container.replaceChildren()

    const script = document.createElement('script')
    script.id = ADSTERRA_SCRIPT_ID
    script.async = true
    script.src = ADSTERRA_SCRIPT_SRC
    script.setAttribute('fetchpriority', 'high')
    script.setAttribute('data-cfasync', 'false')
    container.parentNode?.insertBefore(script, container)

    return () => {
      document.getElementById(ADSTERRA_SCRIPT_ID)?.remove()
    }
  }, [show, pathname])

  if (!show) return null

  return (
    <aside
      className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6"
      aria-label="Advertisement"
    >
      <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-widest text-gray-400">
        Advertisement
      </p>
      {/* 4:1 native layout: reserve height so the fill does not shove the footer. */}
      <div
        className="relative w-full overflow-hidden rounded-xl bg-gray-50"
        style={{ aspectRatio: '4 / 1', minHeight: 90 }}
      >
        <div id={ADSTERRA_CONTAINER_ID} className="h-full w-full" />
      </div>
    </aside>
  )
}
