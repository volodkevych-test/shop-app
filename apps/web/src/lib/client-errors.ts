export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Reads the `message` of a JSON error response, falling back to a generic text. */
export async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
    return body.message;
  }
  return GENERIC_ERROR_MESSAGE;
}
