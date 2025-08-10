"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MapPin, Plus, X } from "lucide-react"
import { useSettingsStore } from "@/lib/settings-store"
import { useUIStore } from "@/lib/ui-store"

const AVAILABLE_STORES = [
  { name: "Walmart", id: "walmart" },
  { name: "Target", id: "target" },
  { name: "Kroger", id: "kroger" },
  { name: "Schnucks", id: "schnucks" },
  { name: "Aldi", id: "aldi" },
]

export function SettingsModal() {
  const { isSettingsModalOpen, closeSettingsModal } = useUIStore()
  const {
    zipCode,
    name,
    email,
    preferred_merchants,
    watchList,
    useCurrentLocation,
    isLoading,
    setZipCode,
    setName,
    setEmail,
    setUseCurrentLocation,
    togglePreferredMerchant,
    addWatchItem,
    removeWatchItem,
    loadSettings,
    saveSettings,
  } = useSettingsStore()

  const [newWatchItem, setNewWatchItem] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isSettingsModalOpen) {
      loadSettings()
    }
  }, [isSettingsModalOpen, loadSettings])

  const handleLocationShare = async () => {
    if (navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject)
        })
        setUseCurrentLocation(true)
        console.log("Location:", position.coords.latitude, position.coords.longitude)
      } catch (error) {
        console.error("Location access denied")
        setUseCurrentLocation(false)
      }
    }
  }

  const handleAddWatchItem = () => {
    if (newWatchItem.trim()) {
      addWatchItem(newWatchItem.trim())
      setNewWatchItem("")
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const ok = await saveSettings()
      if (ok) closeSettingsModal()
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <Dialog open={isSettingsModalOpen} onOpenChange={closeSettingsModal}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle className="text-xl font-semibold">Settings</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-600 mx-auto mb-4"></div>
            <p className="text-stone-600">Loading settings...</p>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isSettingsModalOpen} onOpenChange={closeSettingsModal}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle className="text-xl font-semibold">Settings</DialogTitle>
        </DialogHeader>

        <div className="px-6 py-6 space-y-8">
          {/* Location Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Location</h3>

            <button
              onClick={handleLocationShare}
              className="flex items-center gap-2 text-teal-600 hover:text-teal-700 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              <span className="text-sm">Share current location</span>
            </button>

            <div className="space-y-2">
              <Label htmlFor="zip-code" className="text-sm text-gray-600">
                Or enter your ZIP code manually
              </Label>
              <Input
                id="zip-code"
                type="text"
                placeholder="Enter ZIP code"
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Personal Information</h3>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name" className="text-sm text-gray-600">
                  Name
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full"
                />
              </div>
              <div>
                <Label htmlFor="email" className="text-sm text-gray-600">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Favorite Stores */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Favorite Stores</h3>
            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_STORES.map((store) => (
                <button
                  key={store.id}
                  onClick={() => togglePreferredMerchant(store.id)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    preferred_merchants.includes(store.id)
                      ? "bg-teal-50 border-teal-200 text-teal-800"
                      : "bg-white border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="font-medium">{store.name}</div>
                  <div className="text-sm text-gray-500">
                    {preferred_merchants.includes(store.id) ? "Selected" : "Click to select"}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Watch List */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Watch List</h3>
            <div className="space-y-3">
              {watchList.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm">{item.name}</span>
                  <button
                    onClick={() => removeWatchItem(item.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  placeholder="Add item to watch list"
                  value={newWatchItem}
                  onChange={(e) => setNewWatchItem(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleAddWatchItem()}
                  className="flex-1"
                />
                <Button onClick={handleAddWatchItem} size="sm">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="pt-4 border-t">
            <Button onClick={handleSave} disabled={isSaving} className="w-full">
              {isSaving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
