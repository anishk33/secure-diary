import { body } from 'express-validator';
/**
 * Sanitize string input
 */
export function sanitizeString(input) {
    return input
        .trim()
        .replace(/[<>]/g, '') // Remove angle brackets
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/on\w+\s*=/gi, ''); // Remove event handlers
}
/**
 * Sanitize email
 */
export function sanitizeEmail(email) {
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
    string: (field) => body(field)
        .trim()
        .customSanitizer((value) => sanitizeString(value)),
};
