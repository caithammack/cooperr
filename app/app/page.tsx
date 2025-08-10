"use client"
import Image from "next/image"
import { useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { useRouter } from "next/navigation"

const animationStyles = `
@keyframes basket-bounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-5px);
  }
}
.animate-basket-bounce {
  animation: basket-bounce 1.5s ease-in-out infinite;
}
`

export default function AuthenticatedHomePage() {
  const { session, loading } = useAuth()
  const router = useRouter()

  // Poll for status while the report is being prepared.
  useEffect(() => {
    if (!session || loading) return
    let isMounted = true
    let intervalId: ReturnType<typeof setInterval> | null = null
    const hasTriggeredRef = { current: false }

    const checkStatus = async () => {
      try {
        const res = await fetch('/api/reports/status', {
          headers: { authorization: `Bearer ${session.access_token}` },
        })
        if (!isMounted) return
        if (res.ok) {
          const data = await res.json()
          if (data.status === 'ready') {
            router.replace('/weekly-coop-report')
            return
          }
          if (data.status === 'none' && !hasTriggeredRef.current) {
            hasTriggeredRef.current = true
            // Trigger generation (fire-and-forget)
            fetch('/api/reports/generate', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                authorization: `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({ userPreferences: {} }),
            }).catch(() => {})
          }
        }
      } catch (_) {
        // ignore
      }
    }

    // initial check then poll every 5s
    checkStatus()
    intervalId = setInterval(checkStatus, 5000)

    return () => {
      isMounted = false
      if (intervalId) clearInterval(intervalId)
    }
  }, [session, loading])
  return (
    <>
      <style>{animationStyles}</style>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 md:p-12 main-background-texture">
        <div className="text-center max-w-4xl">
          {/* Main Heading */}
          <h1
            className="text-3xl md:text-5xl font-bold text-gray-800 mb-4"
            style={{ fontFamily: "Instrument Serif, serif" }}
          >
            Your Deals Are Loading...
          </h1>
          <p className="text-lg md:text-xl text-gray-600 mb-8 md:mb-12 italic">Welcome to the club</p>

          {/* Hero Image */}
          <div className="mb-12 md:mb-16">
            <div className="flex flex-col items-center">
              <div className="relative">
                {/* Animated Shopping Basket */}
                <div className="animate-bounce">
                  <Image
                    src="/images/shopping-basket-loading.png"
                    alt="Loading grocery deals"
                    width={120}
                    height={120}
                    className="object-contain md:w-[140px] md:h-[140px]"
                  />
                </div>
              </div>
              <p className="text-gray-500 mt-4 text-sm md:text-base">Your Weekly Coop Report Will Be Available Soon</p>
            </div>
          </div>

          {/* Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {/* Weekly Deal Updates */}
            <div className="text-center">
              <div className="w-full max-w-48 h-32 mx-auto mb-4 rounded-lg overflow-hidden">
                <Image
                  src="/images/thousands-of-stores.png"
                  alt="Assortment of fresh fruits"
                  width={192}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>
              <h3
                className="text-xl md:text-2xl font-bold text-gray-800 mb-2"
                style={{ fontFamily: "Instrument Serif, serif" }}
              >
                Weekly Deal Updates
              </h3>
              <p className="text-sm text-gray-600">Let Coop find deals customized for you.</p>
            </div>

            {/* Thousands of Stores */}
            <div className="text-center">
              <div className="w-full max-w-48 h-32 mx-auto mb-4 rounded-lg overflow-hidden">
                <Image
                  src="/images/thousands-of-stores-new.png"
                  alt="Red shopping basket with question marks"
                  width={192}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>
              <h3
                className="text-xl md:text-2xl font-bold text-gray-800 mb-2"
                style={{ fontFamily: "Instrument Serif, serif" }}
              >
                Thousands of Stores
              </h3>
              <p className="text-sm text-gray-600">Search and discover local store deals near you</p>
            </div>

            {/* >20% Savings Weekly */}
            <div className="text-center">
              <div className="w-full max-w-48 h-32 mx-auto mb-4 rounded-lg overflow-hidden">
                <Image
                  src="/images/savings-weekly.png"
                  alt="Various fresh produce in baskets"
                  width={192}
                  height={128}
                  className="w-full h-full object-cover"
                />
              </div>
              <h3
                className="text-xl md:text-2xl font-bold text-gray-800 mb-2"
                style={{ fontFamily: "Instrument Serif, serif" }}
              >
                &gt;20% Savings Weekly
              </h3>
              <p className="text-sm text-gray-600">Browse your store's weekly flyers and promotions</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
} 