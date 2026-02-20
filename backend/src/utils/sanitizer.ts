import { body, validationResult } from 'express-validator';

/**
 * Sanitize string input
 */
export function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove angle brackets
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+\s*=/gi, ''); // Remove event handlers
}

/**
 * Sanitize email
 */
export function sanitizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/**
 * Validation middleware for common inputs
 */
export const validateAndSanitize = {
  email: body('email')
    .isEmail()
    .normalizeEmail()
    .customSanitizer((value) => sanitizeEmail(value)),
  
  string: (field: string) =>
    body(field)
      .trim()
      .customSanitizer((value) => sanitizeString(value)),
};
