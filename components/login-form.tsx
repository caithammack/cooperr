"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supabase } from "@/lib/supabaseClient"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        setError(error.message)
      } else if (data.user) {
        // Redirect to main app after successful login. Weekly page will be shown when ready.
        router.push("/app")
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.")
      // Log error for debugging (remove in production)
      if (process.env.NODE_ENV === 'development') {
        console.error("Login error:", err)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-sm border border-gray-800 p-8 sm:p-10">
      <h2 className="text-4xl text-gray-800 mb-8 text-center" style={{ fontFamily: "Instrument Serif, serif" }}>
        Login to the Club
      </h2>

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
            disabled={isLoading}
            className="bg-transparent border-gray-800 rounded-none focus-visible:ring-offset-0 focus-visible:ring-1 focus-visible:ring-black"
          />
        </div>
        <div className="space-y-2">
          <div className="flex justify-between items-baseline">
            <Label htmlFor="password" className="text-sm font-medium text-gray-700">
              Password*
            </Label>
            <Link href="/auth/forgot-password" className="text-sm text-gray-600 hover:underline">
              Forgot your password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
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
            {isLoading ? "Logging in..." : "Log in"}
          </Button>
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-gray-600">
        {"Don't have an account? "}
        <Link href="/onboarding/step-1" className="font-medium text-gray-800 underline hover:text-black">
          Sign Up
        </Link>
      </p>
    </div>
  )
} 