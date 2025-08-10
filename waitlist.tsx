"use client"

import type React from "react"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useOnboardingStore } from "@/lib/onboarding-store"
import { supabase } from "@/lib/supabaseClient"
import { Star } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export default function UnsupportedAreaPage() {
  const [email, setEmail] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const { name, zipCode, email: onboardingEmail } = useOnboardingStore()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Pre-fill email from onboarding state if available
    if (!email && onboardingEmail) {
      setEmail(onboardingEmail)
    }
  }, [onboardingEmail, email])

  useEffect(() => {
    if (searchParams?.get("saved") === "1") {
      setSubmitted(true)
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    try {
      const { error } = await supabase
        .from("waitlist_signups")
        .insert({
          full_name: name || null,
          email: email.trim(),
          zip_code: zipCode || null,
          metadata: { source: "onboarding_step_2", ts: new Date().toISOString() }
        })
      if (error) {
        console.error("Failed to save to waitlist:", error)
        return
      }
      setSubmitted(true)
    } catch (err) {
      console.error("Unexpected waitlist error:", err)
    }
  }

  return (
    // Full-width two-column grid like other steps so the right image is flush
    <div className="min-h-screen w-full lg:grid lg:grid-cols-2 bg-stone-50">
      {/* Left column */}
      <div className="w-full flex flex-col px-6 sm:px-10 lg:px-12 py-12">
        <header>
          <Link href="/">
            <h1 className="text-4xl text-gray-800" style={{ fontFamily: "Mr Dafoe, cursive" }}>
              Club Coop
            </h1>
          </Link>
        </header>

        <main className="flex flex-col gap-6 cc-left-shell">
          {/* Bubble + child */}
          <div className="relative flex items-start gap-5">
            <div className="bubble relative bg-white border-2 border-black rounded-3xl shadow-xl px-5 py-4 max-w-[320px] md:max-w-[360px] leading-snug cc-bubble">
              <p className="text-gray-900 text-[15px] md:text-base">
                {"Hold on there partner. We haven't launched in your area yet."}
              </p>
            </div>

            <div className="relative flex flex-col items-center cc-figure">
              <div className="relative w-[130px] md:w-[170px] aspect-[3/4] -mt-[2px]">
                <Image
                  src="/images/waitlistguy.png"
                  alt="Barney M., Chief Waitlist Officer"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
              <div className="mt-3 text-center cc-figure-caption">
                <p className="text-sm font-semibold text-gray-900 leading-tight">Barney M.</p>
                <p className="text-xs text-gray-600">Chief Waitlist Officer, Club Coop</p>
              </div>
            </div>
          </div>

          {/* Waitlist form */}
          <section className="max-w-xl md:mx-0 cc-waitlist-block">
            <h2 className="text-3xl sm:text-4xl text-gray-900 mb-6" style={{ fontFamily: "Instrument Serif, serif" }}>
              Join our waitlist.
            </h2>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-gray-800">
                  {"What's your email?"}
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-white border-gray-300"
                  required
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Link href="/onboarding/step-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="bg-transparent text-gray-900 border-gray-800 rounded-none"
                  >
                    Back
                  </Button>
                </Link>
                <Button
                  type="submit"
                  className="bg-black text-white rounded-none hover:bg-gray-900"
                  disabled={submitted}
                >
                  {submitted ? "Added to Waitlist ✓" : "Join the Waitlist"}
                </Button>
              </div>
            </form>
          </section>
        </main>
      </div>

      {/* Right column: image fills entire side and is flush with the right edge */}
      <div className="hidden lg:flex relative w-full min-h-screen">
        <Image
          src="/images/print-produce-background.png"
          alt="Still life of various fresh produce including lemons, cabbage, tomatoes, and carrots"
          fill
          className="object-cover"
          style={{ objectPosition: "center" }}
          priority
        />
        <div className="absolute inset-0 bg-gray-900/20" />
        <div className="relative z-10 w-full flex items-center justify-center p-12">
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-lg shadow-lg max-w-md text-center">
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-black fill-black" />
              ))}
            </div>
            <blockquote className="text-2xl font-bold text-gray-900 leading-snug mb-6">
              {"My son is the CEO of Club Coop and asked me for a quote to put on this page."}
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

      {/* Scoped tweaks */}
      <style jsx>{`
  /* Bubble tail (unchanged) */
  .cc-bubble {
    --cc-tail-top: 66%;
    --cc-tail-out: 14px;
    --cc-tail-w: 16px;
    --cc-tail-h: 11px;
    position: relative;
  }
  .cc-bubble::after,
  .cc-bubble::before {
    content: "";
    position: absolute;
    top: var(--cc-tail-top);
    transform: translateY(-50%);
    width: 0;
    height: 0;
    border-style: solid;
  }
  .cc-bubble::after {
    right: calc(-1 * var(--cc-tail-out));
    border-width: var(--cc-tail-h) 0 var(--cc-tail-h) var(--cc-tail-w);
    border-color: transparent transparent transparent #ffffff;
  }
  .cc-bubble::before {
    right: calc(-1 * var(--cc-tail-out) - 4px);
    border-width: calc(var(--cc-tail-h) + 2px) 0 calc(var(--cc-tail-h) + 2px) calc(var(--cc-tail-w) + 2px);
    border-color: transparent transparent transparent #000000;
  }
  @media (max-width: 768px) {
    .cc-bubble { --cc-tail-top: 63%; --cc-tail-out: 12px; }
  }

  /* Step-1 rhythm for left column */
  .cc-left-shell { padding-top: 96px; }
  @media (max-width: 1024px) { .cc-left-shell { padding-top: 72px; } }
  @media (max-width: 640px)  { .cc-left-shell { padding-top: 56px; } }

  /* Lift the waitlist block slightly more toward center (Option 1) */
  .cc-waitlist-block { margin-top: clamp(-144px, -14vh, -72px); }
  @media (max-width: 1024px) { .cc-waitlist-block { margin-top: clamp(-96px, -10vh, -56px); } }
  @media (max-width: 640px)  { .cc-waitlist-block { margin-top: -20px; } }

  /* Tighten heading-to-input rhythm after lifting */
  .cc-waitlist-block h1,
  .cc-waitlist-block h2 { margin-top: 0; margin-bottom: 12px; }

  /* Center the child vertically with the bubble and nudge it slightly up */
  .cc-figure {
    align-self: center;            /* keep centering within the row */
    transform: translateY(-56px);  /* stronger upward nudge */
  }
  @media (min-width: 768px) {
    .cc-figure {
      transform: translateY(-72px);
    }
  }
  @media (min-width: 1280px) {
    .cc-figure {
      transform: translateY(-80px);
    }
  }

  /* Keep caption tight under the image */
  .cc-figure-caption {
    margin-top: 4px;
    line-height: 1.2;
  }
`}</style>
    </div>
  )
}
