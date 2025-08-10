"use client"

import Image from "next/image"
import { Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { RetroProgressBar } from "@/components/retro-progress-bar"
import { useOnboardingStore } from "@/lib/onboarding-store"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Label } from "@/components/ui/label"
import { supabase } from "@/lib/supabaseClient"

interface AvailableStore {
  id: string
  name: string
}

export default function OnboardingSignupStep3() {
  const router = useRouter()
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const {
    favoriteStores,
    addFavoriteStore,
    removeFavoriteStore,
    isStep3Valid,
    zipCode
  } = useOnboardingStore()

  const [availableStores, setAvailableStores] = useState<AvailableStore[]>([])
  const [loadingStores, setLoadingStores] = useState<boolean>(false)
  const [storesError, setStoresError] = useState<string>("")

  useEffect(() => {
    let isCancelled = false
    async function loadStores() {
      if (!zipCode || !/^\d{5}$/.test(zipCode)) {
        setAvailableStores([])
        return
      }
      setLoadingStores(true)
      setStoresError("")
      try {
        // Step 1: Get merchant_ids that appear in items for this ZIP
        const { data: itemRows, error: itemsError } = await supabase
          .from("item")
          .select("merchant_id, api_results!inner(zip_code)")
          .eq("api_results.zip_code", zipCode)
          .not("merchant_id", "is", null)
          .limit(5000)

        if (itemsError) {
          console.error("Failed to load stores for zip", zipCode, itemsError)
          if (!isCancelled) setStoresError("Unable to load stores for your area.")
          return
        }

        const merchantIdSet = new Set<number>()
        for (const row of (itemRows ?? []) as Array<{ merchant_id: number | null }>) {
          if (row.merchant_id != null) merchantIdSet.add(row.merchant_id)
        }

        if (merchantIdSet.size === 0) {
          if (!isCancelled) setAvailableStores([])
          return
        }

        // Step 2: Load merchant details from merchant table
        const merchantIds = Array.from(merchantIdSet)
        const { data: merchants, error: merchantsError } = await supabase
          .from("merchant")
          .select("id,name,logo_url")
          .in("id", merchantIds)

        if (merchantsError) {
          console.error("Failed to load merchant details:", merchantsError)
          if (!isCancelled) setStoresError("Unable to load stores for your area.")
          return
        }

        const stores: AvailableStore[] = (merchants ?? [])
          .map((m: any) => ({ id: String(m.id), name: m.name || String(m.id) }))
          .sort((a, b) => a.name.localeCompare(b.name))

        if (!isCancelled) setAvailableStores(stores)
      } catch (e) {
        console.error("Unexpected error loading stores:", e)
        if (!isCancelled) setStoresError("Unable to load stores for your area.")
      } finally {
        if (!isCancelled) setLoadingStores(false)
      }
    }

    loadStores()
    return () => {
      isCancelled = true
    }
  }, [zipCode])

  const handleNext = () => {
    // Clear previous errors
    setErrors({})
    
    // Validate that at least one store is selected
    if (favoriteStores.length === 0) {
      setErrors({ stores: "Please select at least one store" })
      return
    }
    
    // If valid, proceed to next step
    router.push("/onboarding/step-4")
  }

  const handleBack = () => {
    router.push("/onboarding/step-2")
  }

  const toggleStore = (storeId: string) => {
    if (favoriteStores.includes(storeId)) {
      removeFavoriteStore(storeId)
    } else {
      addFavoriteStore(storeId)
    }
  }

  return (
    <div className="min-h-screen w-full lg:grid lg:grid-cols-2">
      {/* Left Column: Form Panel */}
      <div className="flex flex-col justify-between p-8 sm:p-12 bg-gradient-to-br from-stone-50 to-yellow-50">
        <div className="w-full max-w-md mx-auto">
          <header>
            <Link href="/">
              <h1 className="text-4xl text-gray-800" style={{ fontFamily: "Mr Dafoe, cursive" }}>
                Club Coop
              </h1>
            </Link>
          </header>

          <main className="mt-12">
            <RetroProgressBar currentStep={3} totalSteps={4} />

            <h2
              className="text-4xl md:text-5xl text-gray-800 mb-2 leading-tight"
              style={{ fontFamily: "Instrument Serif, serif" }}
            >
              Which stores do you shop at most?
            </h2>
            <p className="text-gray-600 mb-8">Cooper will prioritize deals from your favorite stores</p>

            <div className="space-y-6">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">
                  Select your favorite stores:
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  {loadingStores && (
                    <div className="col-span-2 text-sm text-gray-600">Loading stores for {zipCode}…</div>
                  )}
                  {!loadingStores && storesError && (
                    <div className="col-span-2 text-sm text-red-600">{storesError}</div>
                  )}
                  {!loadingStores && !storesError && availableStores.length === 0 && (
                    <div className="col-span-2 text-sm text-gray-600">No stores found yet for {zipCode}. Try another ZIP.</div>
                  )}
                  {!loadingStores && availableStores.map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => toggleStore(store.id)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        favoriteStores.includes(store.id)
                          ? "bg-teal-50 border-teal-200 text-teal-800"
                          : "bg-white border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <div className="font-medium">{store.name}</div>
                      <div className="text-sm text-gray-500">
                        {favoriteStores.includes(store.id) ? "Selected" : "Click to select"}
                      </div>
                    </button>
                  ))}
                </div>
                {errors.stores && (
                  <p className="text-sm text-red-600">{errors.stores}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-4">
                <Button
                  onClick={handleBack}
                  variant="outline"
                  className="bg-transparent text-brand border-2 border-brand rounded-full hover:bg-teal-50 hover:text-brand px-8 py-3 font-semibold transition-colors"
                >
                  Back
                </Button>
                <Button 
                  onClick={handleNext}
                  disabled={!isStep3Valid()}
                  className="bg-brand text-white rounded-full hover:bg-brand-dark border-2 border-black px-8 py-3 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </Button>
              </div>
            </div>
          </main>
        </div>

        <footer className="text-center lg:text-left mt-12">
          <p className="text-xs text-gray-500">© 2025 Club Coop</p>
        </footer>
      </div>

      {/* Right Column: Testimonial Panel */}
      <div className="hidden lg:flex items-center justify-center relative p-12">
        <Image
          src="/images/print-produce-background.png"
          alt="Various fresh produce including carrots, tomatoes, and leafy greens"
          fill
          className="object-cover z-0"
          style={{ objectPosition: "center" }}
        />
        <div className="absolute inset-0 bg-green-900/20 z-10"></div>
        <div className="relative z-20 max-w-md text-center">
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-lg shadow-lg">
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-black fill-black" />
              ))}
            </div>
            <blockquote className="text-2xl font-bold text-gray-900 leading-snug mb-6">
              "Lifechanging!"
            </blockquote>
            <div className="flex items-center justify-center">
              <Avatar className="w-12 h-12 mr-4">
                <AvatarImage src="/images/cait-h-avatar.png" />
                <AvatarFallback>SM</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold text-gray-900">Cait H.</p>
                <p className="text-sm text-gray-700">Indiana, Budget Shopper</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 