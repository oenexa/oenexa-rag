export interface RedactedDocumentPayload {
  rawText: string;
  sanitizedText: string;
  redactedPiiCount: number;
  containsSensitiveData: boolean;
  detectedTypes: string[];
}

export class BankingPiiRedactionGuard {
  // Regex patterns for financial & personal identifying data (GDPR / PCI-DSS)
  private readonly IBAN_REGEX = /[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}/gi;
  private readonly CREDIT_CARD_REGEX = /\b(?:\d{4}[ -]?){3}\d{4}\b/g;
  private readonly SSN_OR_TAX_ID_REGEX = /\b\d{3}-\d{2}-\d{4}\b/g;
  private readonly EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  private readonly ETH_PRIVATE_KEY_REGEX = /\b(?:0x)?[a-fA-F0-9]{64}\b/g;

  public sanitizeForEmbedding(text: string): RedactedDocumentPayload {
    let sanitized = text;
    let count = 0;
    const detected: string[] = [];

    // 1. Scrub Raw Private Keys / Seeds (Zero Leaks to Vector DB)
    if (this.ETH_PRIVATE_KEY_REGEX.test(sanitized)) {
      sanitized = sanitized.replace(this.ETH_PRIVATE_KEY_REGEX, (match) => {
        // Exclude standard 0x00.. null hashes or block hashes if necessary, but scrub high-entropy 64-char strings
        count++;
        detected.push('PRIVATE_KEY_SECRET');
        return '[REDACTED_CRYPTOGRAPHIC_SECRET]';
      });
    }

    // 2. Scrub Primary Account Numbers (PAN / Credit Cards)
    if (this.CREDIT_CARD_REGEX.test(sanitized)) {
      sanitized = sanitized.replace(this.CREDIT_CARD_REGEX, () => {
        count++;
        detected.push('CREDIT_CARD_PAN');
        return '[REDACTED_PCI_PAN]';
      });
    }

    // 3. Scrub International Bank Account Numbers (IBAN)
    if (this.IBAN_REGEX.test(sanitized)) {
      sanitized = sanitized.replace(this.IBAN_REGEX, () => {
        count++;
        detected.push('BANK_IBAN');
        return '[REDACTED_BANK_IBAN]';
      });
    }

    // 4. Scrub Social Security / Tax Identifiers
    if (this.SSN_OR_TAX_ID_REGEX.test(sanitized)) {
      sanitized = sanitized.replace(this.SSN_OR_TAX_ID_REGEX, () => {
        count++;
        detected.push('TAX_ID_SSN');
        return '[REDACTED_NATIONAL_ID]';
      });
    }

    // 5. Mask Personal Emails
    if (this.EMAIL_REGEX.test(sanitized)) {
      sanitized = sanitized.replace(this.EMAIL_REGEX, () => {
        count++;
        detected.push('PERSONAL_EMAIL');
        return '[REDACTED_USER_EMAIL]';
      });
    }

    return {
      rawText: text,
      sanitizedText: sanitized,
      redactedPiiCount: count,
      containsSensitiveData: count > 0,
      detectedTypes: Array.from(new Set(detected)),
    };
  }
}
