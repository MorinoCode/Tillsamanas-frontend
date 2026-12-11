/** Error codes that can cross the API boundary. */
export type AuthTransportCode = 'mismatch' | 'unavailable' | 'invalid-policy' | 'cors';
export type ApiErrorCode = AuthTransportCode | 'network' | 'invalid-response';

/** Base error for every typed API failure. */
export class ApiError extends Error {
  public constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * The API and this web build disagree about the refresh transport, or the
 * capability cannot be trusted. The message is shown next to the sign-in form.
 */
export class AuthTransportError extends ApiError {
  public constructor(public readonly code: AuthTransportCode, message: string) {
    super(code, message);
    this.name = 'AuthTransportError';
  }
}

/** A request never reached an HTTP response. */
export class ApiNetworkError extends ApiError {
  public constructor(message: string) {
    super('network', message);
    this.name = 'ApiNetworkError';
  }
}

/** A response arrived but its JSON body could not be read. */
export class ApiResponseError extends ApiError {
  public constructor(message: string, status: number) {
    super('invalid-response', message, status);
    this.name = 'ApiResponseError';
  }
}

/**
 * Read a JSON body. The result stays `unknown`: shape checks happen in
 * `parse.ts`, where a missing or renamed field throws `ApiShapeError` instead
 * of turning into `undefined` behind a typed object.
 */
export async function readApiJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiResponseError(
      `The API returned invalid JSON for HTTP ${response.status}.`,
      response.status
    );
  }
}
