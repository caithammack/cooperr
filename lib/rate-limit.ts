// Simple rate limiting for API protection
const requestCounts = new Map<string, { count: number; resetTime: number }>();

export function rateLimit(
  identifier: string, 
  maxRequests: number = 10, 
  windowMs: number = 60000 // 1 minute
): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;
  
  // Clean up old entries
  for (const [key, data] of requestCounts) {
    if (data.resetTime < now) {
      requestCounts.delete(key);
    }
  }
  
  const current = requestCounts.get(identifier);
  
  if (!current) {
    requestCounts.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }
  
  if (current.count >= maxRequests) {
    return false;
  }
  
  current.count++;
  return true;
}

export function getRateLimitInfo(identifier: string) {
  const current = requestCounts.get(identifier);
  if (!current) {
    return { remaining: 10, resetTime: Date.now() + 60000 };
  }
  
  return {
    remaining: Math.max(0, 10 - current.count),
    resetTime: current.resetTime
  };
}