"use client"

import Image from "next/image"
import { Star } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react"
import { supabase } from "@/lib/supabaseClient"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      })

      if (error) {
        setError(error.message)
      } else {
        setIsSubmitted(true)
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.")
      console.error("Password reset error:", err)
    } finally {
      setIsLoading(false)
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
            <div className="w-full max-w-sm border border-gray-800 p-8 sm:p-10">
              <h2 className="text-4xl text-gray-800 mb-8 text-center" style={{ fontFamily: "Instrument Serif, serif" }}>
                Reset Password
              </h2>

              {!isSubmitted ? (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                      Email*
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black"
                    />
                                      </div>

                    {error && <p className="text-sm text-red-600 text-center">{error}</p>}

                    <div className="space-y-4 pt-2">
                      <Button
                        type="submit"
                        className="w-full bg-black text-white rounded-none hover:bg-gray-800 h-12 text-base"
                        disabled={isLoading}
                      >
                        {isLoading ? "Sending..." : "Send Reset Link"}
                      </Button>
                    </div>
                </form>
              ) : (
                <div className="text-center space-y-4">
                  <p className="text-gray-700">
                    If an account with that email exists, we've sent a password reset link.
                  </p>
                  <Link href="/login">
                    <Button className="bg-black text-white rounded-none hover:bg-gray-800">
                      Back to Login
                    </Button>
                  </Link>
                </div>
              )}

              <p className="mt-8 text-center text-sm text-gray-600">
                <Link href="/login" className="font-medium text-gray-800 underline hover:text-black">
                  Back to Login
                </Link>
              </p>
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