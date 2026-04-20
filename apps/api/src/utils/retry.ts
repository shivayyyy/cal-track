/**
 * Standardised retry utility with exponential backoff.
 * Used to handle intermittent database connectivity issues (e.g., Neon cold starts).
 */

interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  factor?: number;
  retryIf?: (error: any) => boolean;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  initialDelayMs: 500,
  maxDelayMs: 5000,
  factor: 2,
  retryIf: (error: any) => {
    // Specifically target Prisma and Network/Connection errors
    const errorMessage = error?.message?.toLowerCase() || '';
    const errorStack = error?.stack?.toLowerCase() || '';
    const errorCode = error?.code || '';

    return (
      errorMessage.includes('can\'t reach database server') ||
      errorMessage.includes('connection timed out') ||
      errorMessage.includes('etimedout') ||
      errorMessage.includes('econnrefused') ||
      errorMessage.includes('socket hang up') ||
      errorMessage.includes('bad connection') ||
      errorMessage.includes('pool timeout') ||
      errorCode.startsWith('P1') || // Prisma common connection errors (P1000, P1001, etc.)
      errorCode === 'P2024'        // Pool timeout
    );
  },
};

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxAttempts, initialDelayMs, maxDelayMs, factor, retryIf } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  let lastError: any;
  let delay = initialDelayMs;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;

      const shouldRetry = attempt < maxAttempts && retryIf(error);

      if (!shouldRetry) {
        throw error;
      }

      console.warn(
        `[retry] Attempt ${attempt} failed. Retrying in ${delay}ms... Error: ${error.message}`
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * factor, maxDelayMs);
    }
  }

  throw lastError;
}
