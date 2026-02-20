# Security Documentation

## Encryption Model

### Key Derivation

- **Algorithm**: scrypt
- **Location**: Client-side only
- **Parameters**: 
  - N: 32768
  - r: 8
  - p: 1
  - Derived key length: 32 bytes (256 bits)

### Content Encryption

- **Algorithm**: AES-GCM
- **Key Size**: 256 bits
- **IV Length**: 96 bits (12 bytes)
- **Salt**: 128 bits (16 bytes), randomly generated per encryption

### Key Management

- Encryption keys are derived from user password client-side
- Keys are never sent to the server
- Recovery passphrase can be used to re-derive keys
- **Warning**: Loss of password and recovery passphrase = permanent data loss

## Authentication Security

### Password Requirements

- Minimum length: 12 characters
- Must contain: uppercase, lowercase, number
- Entropy check using zxcvbn
- Strength meter displayed during signup

### Password Storage

- Server: bcrypt with cost factor 12
- Client: Never stored, used only for key derivation

### Account Protection

- Rate limiting: 5 attempts per 15 minutes
- Account lockout: 30 minutes after 5 failed attempts
- Password reset tokens expire after 1 hour
- Passwordless codes expire after 10 minutes

## API Security

### Rate Limiting

- Auth endpoints: 5 requests per 15 minutes
- General API: 100 requests per 15 minutes
- Password reset: 3 requests per hour

### Security Headers

- Content-Security-Policy
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- X-XSS-Protection: 1; mode=block
- Strict-Transport-Security (HSTS)
- Referrer-Policy: strict-origin-when-cross-origin

### Input Validation

- All inputs validated and sanitized
- SQL injection prevention via parameterized queries
- XSS prevention via content sanitization
- File type validation for attachments

## Data Privacy

### Server Storage

- Only encrypted blobs stored
- No plaintext content in database or logs
- Email addresses hashed (SHA-256) before storage
- No PII in logs

### Client Storage

- Local data in IndexedDB
- Encryption keys never stored (derived on-demand)
- Tokens stored securely (HttpOnly cookies preferred)

## GDPR Compliance

### Data Deletion

- Full account deletion endpoint: `DELETE /api/account`
- Deletes all entries, attachments, and metadata
- Removes encrypted blobs from object storage
- No recovery possible after deletion

### Data Export

- Encrypted export functionality
- User controls encryption password
- Export includes all entries and metadata

## Best Practices

1. **Never log sensitive data**
2. **Use HTTPS in production**
3. **Rotate JWT secrets regularly**
4. **Monitor for suspicious activity**
5. **Keep dependencies updated**
6. **Regular security audits**

## Penetration Testing Checklist

- [ ] SQL injection testing
- [ ] XSS vulnerability testing
- [ ] CSRF protection
- [ ] Authentication bypass attempts
- [ ] Rate limiting effectiveness
- [ ] Encryption strength verification
- [ ] File upload security
- [ ] API authorization testing
