import { readClientConfig } from "@/core/env/config";
import { client } from "./generated/client.gen";
import { createUnauthenticatedInterceptor } from "./unauthenticated-interceptor";

let configured = false;
let interceptorAttached = false;

function ensureClientConfigured(): void {
  if (configured) {
    return;
  }
  const config = readClientConfig();
  client.setConfig({
    baseUrl: config.apiOrigin,
    credentials: "include",
  });
  configured = true;
}

export function configureApiClient(onUnauthenticated: () => void): void {
  ensureClientConfigured();
  if (interceptorAttached) {
    return;
  }
  client.interceptors.response.use(createUnauthenticatedInterceptor(onUnauthenticated));
  interceptorAttached = true;
}

export function getApiClient() {
  ensureClientConfigured();
  return client;
}
