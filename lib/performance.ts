// Performance monitoring utilities

interface PerformanceMetric {
  operation: string;
  duration: number;
  timestamp: number;
  success: boolean;
  error?: string;
}

class PerformanceMonitor {
  private static metrics: PerformanceMetric[] = [];
  private static maxMetrics = 1000; // Keep last 1000 metrics

  static startTimer(operation: string): () => void {
    const startTime = performance.now();
    
    return (error?: string) => {
      const duration = performance.now() - startTime;
      const metric: PerformanceMetric = {
        operation,
        duration,
        timestamp: Date.now(),
        success: !error,
        error,
      };

      this.metrics.push(metric);
      
      // Keep only the last maxMetrics
      if (this.metrics.length > this.maxMetrics) {
        this.metrics = this.metrics.slice(-this.maxMetrics);
      }

      // Log slow operations
      if (duration > 1000) {
        console.warn(`Slow operation detected: ${operation} took ${duration.toFixed(2)}ms`);
      }
    };
  }

  static getMetrics(operation?: string): PerformanceMetric[] {
    if (operation) {
      return this.metrics.filter(m => m.operation === operation);
    }
    return this.metrics;
  }

  static getAverageDuration(operation: string): number {
    const metrics = this.getMetrics(operation);
    if (metrics.length === 0) return 0;
    
    const total = metrics.reduce((sum, m) => sum + m.duration, 0);
    return total / metrics.length;
  }

  static getErrorRate(operation: string): number {
    const metrics = this.getMetrics(operation);
    if (metrics.length === 0) return 0;
    
    const errors = metrics.filter(m => !m.success).length;
    return errors / metrics.length;
  }

  static clearMetrics(): void {
    this.metrics = [];
  }
}

// Database performance wrapper
export async function withPerformanceMonitoring<T>(
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  const endTimer = PerformanceMonitor.startTimer(operation);
  
  try {
    const result = await fn();
    endTimer();
    return result;
  } catch (error) {
    endTimer(error instanceof Error ? error.message : String(error));
    throw error;
  }
}

// API response time middleware
export function createResponseTimeMiddleware() {
  return async (req: Request, next: () => Promise<Response>) => {
    const startTime = performance.now();
    const response = await next();
    const duration = performance.now() - startTime;
    
    // Add response time header
    response.headers.set('X-Response-Time', `${duration.toFixed(2)}ms`);
    
    return response;
  };
}

export { PerformanceMonitor }; 