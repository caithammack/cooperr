"use client"

import Image from "next/image"
import { Star } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { RetroProgressBar } from "@/components/retro-progress-bar"
import { useOnboardingStore } from "@/lib/onboarding-store"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"

export default function OnboardingSignupStep2() {
  const router = useRouter()
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const {
    name,
    email,
    zipCode,
    setZipCode,
    isStep2Valid
  } = useOnboardingStore()

  const handleNext = async () => {
    // Clear previous errors
    setErrors({})
    
    // Validate zip code
    if (!zipCode.trim()) {
      setErrors({ zipCode: "Zip code is required" })
      return
    }
    
    if (!/^\d{5}$/.test(zipCode.trim())) {
      setErrors({ zipCode: "Please enter a valid 5-digit zip code" })
      return
    }

    // Check if zip exists in DB; if not, redirect to waitlist
    try {
      const { data, error } = await supabase
        .from("zip")
        .select("id")
        .eq("zip_code", zipCode.trim())
        .limit(1)

      if (error) {
        // If lookup fails unexpectedly, allow user to continue, but log to console
        console.error("Zip lookup error:", error)
        router.push("/onboarding/step-3")
        return
      }

      const zipFound = Array.isArray(data) ? data.length > 0 : Boolean(data)
      if (!zipFound) {
        // Auto-save to waitlist, then redirect to waitlist page
        try {
          const { error: insertError } = await supabase
            .from("waitlist_signups")
            .insert({
              full_name: name || null,
              email: (email || "").trim(),
              zip_code: zipCode.trim(),
              metadata: { source: "onboarding_step_2_redirect", ts: new Date().toISOString() }
            })
          if (insertError) {
            // Ignore unique violations (already on waitlist)
            const code = (insertError as any)?.code || (insertError as any)?.details
            if (code !== "23505") {
              console.error("Waitlist insert failed:", insertError)
            }
          }
          router.push("/waitlist?saved=1")
        } catch (insertErr) {
          console.error("Unexpected waitlist insert error:", insertErr)
          router.push("/waitlist")
        }
        return
      }

      // Zip is supported; proceed to next step
      router.push("/onboarding/step-3")
    } catch (err) {
      console.error("Unexpected zip check error:", err)
      router.push("/onboarding/step-3")
    }
  }

  const handleBack = () => {
    router.push("/onboarding/step-1")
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
            <RetroProgressBar currentStep={2} totalSteps={4} />

            <h2
              className="text-4xl md:text-5xl text-gray-800 mb-8 leading-tight"
              style={{ fontFamily: "Instrument Serif, serif" }}
            >
              Cooper will search your area for the latest deals
            </h2>

            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="zip-code" className="text-sm font-medium text-gray-700">
                  What is your zip code?
                </Label>
                <Input
                  id="zip-code"
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="12345"
                  maxLength={5}
                  className={`bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black ${
                    errors.zipCode ? "border-red-500" : ""
                  }`}
                />
                {errors.zipCode && (
                  <p className="text-sm text-red-600">{errors.zipCode}</p>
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
                  disabled={!isStep2Valid()}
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
          alt="Still life of various fresh produce including lemons, cabbage, tomatoes, and carrots"
          fill
          className="object-cover z-0"
          style={{ objectPosition: "center" }}
        />
        <div className="absolute inset-0 bg-gray-900/20 z-10"></div>
        <div className="relative z-20 max-w-md text-center">
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-lg shadow-lg">
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-black fill-black" />
              ))}
            </div>
            <blockquote className="text-2xl font-bold text-gray-900 leading-snug mb-6">
              "My son is the CEO of Club Coop and asked me for a quote to put on this page."
            </blockquote>
            <div className="flex items-center justify-center">
              <Avatar className="w-12 h-12 mr-4">
                <AvatarImage src="/images/mary-r-avatar.png" />
                <AvatarFallback>MR</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold text-gray-900">Mary R.</p>
                <p className="text-sm text-gray-700">California, Baking Enthusiast</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 