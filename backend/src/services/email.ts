// Email service stub - in production, integrate with SendGrid, AWS SES, etc.
export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
    
    const options: EmailOptions = {
      to: email,
      subject: 'Password Reset Request',
      html: `
        <h1>Password Reset Request</h1>
        <p>You requested to reset your password. Click the link below to reset it:</p>
        <p><a href="${resetUrl}">Reset Password</a></p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
      text: `Password Reset Request\n\nClick this link to reset your password: ${resetUrl}\n\nThis link expires in 1 hour.`,
    };

    await this.sendEmail(options);
  }

  async sendPasswordlessCode(email: string, code: string): Promise<void> {
    const options: EmailOptions = {
      to: email,
      subject: 'Your Login Code',
      html: `
        <h1>Your Login Code</h1>
        <p>Your one-time login code is:</p>
        <h2 style="font-size: 32px; letter-spacing: 4px;">${code}</h2>
        <p>This code will expire in 10 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
      text: `Your Login Code\n\nYour one-time login code is: ${code}\n\nThis code expires in 10 minutes.`,
    };

    await this.sendEmail(options);
  }

  private async sendEmail(options: EmailOptions): Promise<void> {
    // In production, integrate with email service
    // For now, log to console
    console.log('Email would be sent:', {
      to: options.to,
      subject: options.subject,
      // Don't log full content in production
    });
    
    // TODO: Integrate with actual email service
    // Example: await sendGrid.send(options);
  }
}
