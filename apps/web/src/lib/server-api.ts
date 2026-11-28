import { type ApiClient, createApiClient } from './api-client';

/** Builds the API client from `API_URL`, which is only known at runtime, never at build time. */
export function serverApiClient(): ApiClient {
  const apiUrl = process.env.API_URL;
  if (!apiUrl || !URL.canParse(apiUrl)) {
    throw new Error('API_URL must be set to the absolute URL of the shop API');
  }
  return createApiClient(apiUrl);
}
