"use client"

import type React from "react"
import { RetroProgressBar } from "@/components/retro-progress-bar"
import { useState } from "react"
import Image from "next/image"
import { Star, X, Plus } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { useOnboardingStore } from "@/lib/onboarding-store"
import { useSettingsStore } from "@/lib/settings-store"
import { useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"

export default function OnboardingSignupStep4() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const [inputValue, setInputValue] = useState("")
  
  const {
    name,
    email,
    password,
    zipCode,
    favoriteStores,
    watchList,
    addWatchItem,
    removeWatchItem,
    isStep4Valid,
    clearOnboarding
  } = useOnboardingStore()

  const { loadSettings } = useSettingsStore()
  const { toast } = useToast()

  const quickSelectItems = [
    "Eggs",
    "Milk",
    "Butter",
    "Cheese",
    "Steak",
    "Salmon",
    "Chicken",
    "Bread",
    "Ground Beef",
    "Coffee",
  ]

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && inputValue.trim() !== "") {
      event.preventDefault()
      const newItem = inputValue.trim()
      if (!watchList.find((item) => item.toLowerCase() === newItem.toLowerCase())) {
        addWatchItem(newItem)
      }
      setInputValue("")
    }
  }

  const addQuickSelectItem = (item: string) => {
    if (!watchList.find((existingItem) => existingItem.toLowerCase() === item.toLowerCase())) {
      addWatchItem(item)
    }
  }

  const removeItem = (itemToRemove: string) => {
    removeWatchItem(itemToRemove)
  }

  const handleSubmit = async () => {
    // Clear previous errors
    setErrors({})
    
    // Validate that at least one item is selected
    if (watchList.length === 0) {
      setErrors({ items: "Please add at least one item to your watch list" })
      return
    }
    
    setIsSubmitting(true)
    
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
          zipCode,
          favoriteStores,
          watchList
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to create account")
      }

      // Show success toast
      toast({
        title: "Check your email, your membership is waiting",
        description: "We've sent you a confirmation email to complete your registration.",
      })

      // Clear onboarding data
      clearOnboarding()
      
      // Load settings into the main settings store
      await loadSettings()
      
      // Redirect to main app landing; weekly page will be shown when ready
      router.push("/app")
      
    } catch (error) {
      console.error("Signup error:", error)
      setErrors({ submit: error instanceof Error ? error.message : "Failed to create account" })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleBack = () => {
    router.push("/onboarding/step-3")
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
            <RetroProgressBar currentStep={4} totalSteps={4} />

            <h2
              className="text-4xl md:text-5xl text-gray-800 mb-2 leading-tight"
              style={{ fontFamily: "Instrument Serif, serif" }}
            >
              Nearly done. What items should we always be looking for?
            </h2>
            <p className="text-gray-600 mb-8">Cooper will be sure to find deals on these items every week</p>

            <div className="space-y-6">
              {/* Popular Choices */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Popular choices:</Label>
                <div className="flex flex-wrap gap-2">
                  {quickSelectItems.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => addQuickSelectItem(item)}
                      disabled={watchList.some((existingItem) => existingItem.toLowerCase() === item.toLowerCase())}
                      className="px-3 py-1 text-sm border border-gray-400 rounded-none hover:border-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:border-gray-400 transition-colors"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="items" className="text-sm font-medium text-gray-700">
                  Items
                </Label>
                <div className="relative">
                  <Input
                    id="items"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black pr-10"
                  />
                  <Plus className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4 pointer-events-none" />
                </div>
              </div>

              {watchList.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {watchList.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 bg-transparent border border-gray-800 text-sm px-3 py-1 rounded-none"
                    >
                      <span>{item}</span>
                      <button type="button" onClick={() => removeItem(item)} className="text-gray-600 hover:text-black">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {errors.items && (
                <p className="text-sm text-red-600">{errors.items}</p>
              )}

              {errors.submit && (
                <p className="text-sm text-red-600">{errors.submit}</p>
              )}

              <div className="flex items-center justify-between pt-4">
                <Button
                  onClick={handleBack}
                  variant="outline"
                  className="bg-transparent text-brand border-2 border-brand rounded-full hover:bg-teal-50 hover:text-brand px-8 py-3 font-semibold transition-colors"
                >
                  Back
                </Button>
                <Button 
                  onClick={handleSubmit}
                  disabled={!isStep4Valid() || isSubmitting}
                  className="bg-brand text-white rounded-full hover:bg-brand-dark border-2 border-black px-8 py-3 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? "Creating Account..." : "Join Club Coop"}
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
          src="/images/fruit-still-life-background.png"
          alt="Still life of various fruits including oranges, grapes, strawberries, and pineapple"
          fill
          className="object-cover z-0"
          style={{ objectPosition: "center top" }}
        />
        <div className="absolute inset-0 bg-black/20 z-10"></div>
        <div className="relative z-20 max-w-md text-center">
          <div className="bg-white/90 backdrop-blur-sm p-8 rounded-lg shadow-lg">
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-6 h-6 text-black fill-black" />
              ))}
            </div>
            <blockquote className="text-2xl font-bold text-gray-900 leading-snug mb-6">
              "If you hate saving money, DO NOT join Club Coop."
            </blockquote>
            <div className="flex items-center justify-center">
              <Avatar className="w-12 h-12 mr-4">
                <AvatarImage src="/images/emily-c-avatar.png" />
                <AvatarFallback>EC</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold text-gray-900">Emily C.</p>
                <p className="text-sm text-gray-700">California, Club Coop Power User</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 