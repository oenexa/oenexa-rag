import { describe, it, expect, beforeEach } from 'vitest';
import { BankingPiiRedactionGuard } from '../service/BankingPiiRedactionGuard.js';

describe('BankingPiiRedactionGuard GDPR/PCI-DSS Scrubbing', () => {
  let guard: BankingPiiRedactionGuard;

  beforeEach(() => {
    guard = new BankingPiiRedactionGuard();
  });

  it('redacts credit card numbers (PCI-DSS PAN) and emails before indexing', () => {
    const raw = 'Payment processed for user alice@bankcorp.de using card 4532-1234-5678-9012.';
    const res = guard.sanitizeForEmbedding(raw);

    expect(res.containsSensitiveData).toBe(true);
    expect(res.sanitizedText).toContain('[REDACTED_PCI_PAN]');
    expect(res.sanitizedText).toContain('[REDACTED_USER_EMAIL]');
    expect(res.sanitizedText).not.toContain('4532-1234-5678-9012');
    expect(res.sanitizedText).not.toContain('alice@bankcorp.de');
    expect(res.detectedTypes).toContain('CREDIT_CARD_PAN');
    expect(res.detectedTypes).toContain('PERSONAL_EMAIL');
  });

  it('redacts European IBAN account numbers', () => {
    const raw = 'Wire payout instruction to DE89370400440532013000 at Deutsche Bank.';
    const res = guard.sanitizeForEmbedding(raw);

    expect(res.containsSensitiveData).toBe(true);
    expect(res.sanitizedText).toContain('[REDACTED_BANK_IBAN]');
    expect(res.sanitizedText).not.toContain('DE89370400440532013000');
  });

  it('leaves sanitized non-sensitive financial queries unaltered', () => {
    const raw = 'What is the current 24-hour volume for BTC/USDT and ONXC native staking yield?';
    const res = guard.sanitizeForEmbedding(raw);

    expect(res.containsSensitiveData).toBe(false);
    expect(res.sanitizedText).toBe(raw);
    expect(res.redactedPiiCount).toBe(0);
  });
});
