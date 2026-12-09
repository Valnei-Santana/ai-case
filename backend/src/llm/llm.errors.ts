export type LlmErrorKind = 'TIMEOUT' | 'UNAVAILABLE' | 'REJECTED' | 'NETWORK' | 'EMPTY';

export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: LlmErrorKind,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}
