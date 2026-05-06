export class UserFacingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "UserFacingError";
  }
}

export function normalizeProviderError(error: unknown): UserFacingError {
  if (error instanceof UserFacingError) {
    return error;
  }

  if (error instanceof Error) {
    return new UserFacingError(error.message, "provider_error", error);
  }

  return new UserFacingError("Provider request failed.", "provider_error", error);
}
