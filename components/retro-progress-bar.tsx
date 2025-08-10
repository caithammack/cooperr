interface RetroProgressBarProps {
  currentStep: number
  totalSteps: number
}

export function RetroProgressBar({ currentStep, totalSteps }: RetroProgressBarProps) {
  const progressPercentage = (currentStep / totalSteps) * 100

  return (
    <div className="mb-8">
      <p className="text-sm text-gray-600 mb-1">
        Step {currentStep}/{totalSteps}
      </p>
      <div className="relative w-full h-4 bg-gray-300 border-2 border-gray-800 rounded-none shadow-inner">
        <div
          className="h-full bg-gradient-to-r from-pink-300 to-pink-400 relative overflow-hidden"
          style={{ width: `${progressPercentage}%` }}
        >
          {/* Retro striped pattern overlay */}
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage: `repeating-linear-gradient(
                45deg,
                transparent,
                transparent 2px,
                rgba(255,255,255,0.3) 2px,
                rgba(255,255,255,0.3) 4px
              )`,
            }}
          />
          {/* Highlight effect */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white to-transparent opacity-40" />
        </div>
        {/* Inner shadow effect */}
        <div className="absolute inset-0 shadow-inner pointer-events-none" />
      </div>
    </div>
  )
} 