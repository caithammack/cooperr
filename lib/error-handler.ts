// Centralized error handling to prevent data exposure
import { NextResponse } from 'next/server';

export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: any;
}

export class SafeApiError extends Error {
  public status: number;
  public code?: string;
  public details?: any;

  constructor(message: string, status: number = 500, code?: string, details?: any) {
    super(message);
    this.name = 'SafeApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function handleApiError(error: unknown): NextResponse {
  // Log full error details in development only
  if (process.env.NODE_ENV === 'development') {
    console.error('API Error:', error);
  } else {
    // In production, only log sanitized error info
    console.error('API Error occurred:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    });
  }

  // Handle known API errors
  if (error instanceof SafeApiError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        ...(process.env.NODE_ENV === 'development' && error.details && { details: error.details })
      },
      { status: error.status }
    );
  }

  // Handle Supabase errors
  if (error && typeof error === 'object' && 'code' in error) {
    const supabaseError = error as any;
    
    // Map common Supabase errors to user-friendly messages
    const errorMap: Record<string, { message: string; status: number }> = {
      'PGRST116': { message: 'Resource not found', status: 404 },
      '23505': { message: 'This record already exists', status: 409 },
      '23503': { message: 'Referenced resource not found', status: 400 },
      '42501': { message: 'Access denied', status: 403 },
      'auth/invalid-email': { message: 'Invalid email address', status: 400 },
      'auth/weak-password': { message: 'Password is too weak', status: 400 },
      'auth/email-already-in-use': { message: 'Email is already registered', status: 409 },
    };

    const mappedError = errorMap[supabaseError.code];
    if (mappedError) {
      return NextResponse.json(
        { error: mappedError.message, code: supabaseError.code },
        { status: mappedError.status }
      );
    }
  }

  // Handle validation errors
  if (error instanceof Error && error.message.includes('validation')) {
    return NextResponse.json(
      { error: 'Invalid input data provided' },
      { status: 400 }
    );
  }

  // Generic error handler - never expose internal details in production
  const genericMessage = process.env.NODE_ENV === 'development' 
    ? (error instanceof Error ? error.message : 'Unknown error occurred')
    : 'An internal error occurred. Please try again later.';

  return NextResponse.json(
    { error: genericMessage },
    { status: 500 }
  );
}

// Input validation helpers
export function validateRequired(value: any, fieldName: string): void {
  if (value === null || value === undefined || value === '') {
    throw new SafeApiError(`${fieldName} is required`, 400, 'MISSING_FIELD');
  }
}

export function validateEmail(email: string): void {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new SafeApiError('Invalid email format', 400, 'INVALID_EMAIL');
  }
}

export function validateZipCode(zipCode: string): void {
  const zipRegex = /^\d{5}(-\d{4})?$/;
  if (!zipRegex.test(zipCode)) {
    throw new SafeApiError('Invalid ZIP code format', 400, 'INVALID_ZIP');
  }
}