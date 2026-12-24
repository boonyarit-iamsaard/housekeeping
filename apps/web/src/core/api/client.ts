import { readClientConfig } from "@/core/env/config";
import { client } from "./generated/client.gen";
import { createUnauthenticatedInterceptor } from "./unauthenticated-interceptor";

let configured = false;

export function configureApiClient(onUnauthenticated: () => void): void {
  if (configured) {
    return;
  }
  const config = readClientConfig();
  client.setConfig({
    baseUrl: config.apiOrigin,
    credentials: "include",
  });
  client.interceptors.response.use(createUnauthenticatedInterceptor(onUnauthenticated));
  configured = true;
}

export function getApiClient() {
  if (!configured) {
    const config = readClientConfig();
    client.setConfig({
      baseUrl: config.apiOrigin,
      credentials: "include",
    });
    configured = true;
  }
  return client;
}
