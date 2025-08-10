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

export default function OnboardingSignupStep1() {
  const router = useRouter()
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const {
    name,
    email,
    password,
    setName,
    setEmail,
    setPassword,
    isStep1Valid
  } = useOnboardingStore()

  const handleNext = () => {
    // Clear previous errors
    setErrors({})
    
    // Validate fields
    const newErrors: { [key: string]: string } = {}
    
    if (!name.trim()) {
      newErrors.name = "Name is required"
    }
    
    if (!email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = "Please enter a valid email"
    }
    
    if (!password) {
      newErrors.password = "Password is required"
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    
    // If valid, proceed to next step
    router.push("/onboarding/step-2")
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
            <RetroProgressBar currentStep={1} totalSteps={4} />

            <h2
              className="text-4xl md:text-5xl text-gray-800 mb-8 leading-tight"
              style={{ fontFamily: "Instrument Serif, serif" }}
            >
              Let's start with your account information
            </h2>

            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                  Enter your name
                </Label>
                <Input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black ${
                    errors.name ? "border-red-500" : ""
                  }`}
                />
                {errors.name && (
                  <p className="text-sm text-red-600">{errors.name}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                  Enter your email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black ${
                    errors.email ? "border-red-500" : ""
                  }`}
                />
                {errors.email && (
                  <p className="text-sm text-red-600">{errors.email}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                  Create a password
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black ${
                    errors.password ? "border-red-500" : ""
                  }`}
                />
                {errors.password && (
                  <p className="text-sm text-red-600">{errors.password}</p>
                )}
              </div>

              <div className="flex items-center justify-end pt-4">
                <Button 
                  onClick={handleNext}
                  disabled={!isStep1Valid()}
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
          src="/images/row-of-bags-background.png"
          alt="Row of white grocery bags and a red shopping basket filled with produce"
          fill
          className="object-cover z-0"
          style={{ objectPosition: "center" }}
        />
        <div className="absolute inset-0 bg-red-900/20 z-10"></div>
        <div className="relative z-20 max-w-md text-center">
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-lg shadow-lg">
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-black fill-black" />
              ))}
            </div>
            <blockquote className="text-2xl font-bold text-gray-900 leading-snug mb-6">
              "Club Coop saved me money, time, and my marriage. I love this company so much."
            </blockquote>
            <div className="flex items-center justify-center">
              <Avatar className="w-12 h-12 mr-4">
                <AvatarImage src="/images/eric-d-avatar.png" />
                <AvatarFallback>ED</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold text-gray-900">Eric D.</p>
                <p className="text-sm text-gray-700">Indiana, Trail Mix Lover</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 