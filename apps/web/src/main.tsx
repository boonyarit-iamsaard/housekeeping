import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApiClient } from "./core/api/client";
import { resetSessionCache } from "./core/auth/session";
import { createQueryClient } from "./core/query/query-client";
import { createAppRouter } from "./core/router/router";
import "./index.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

const queryClient = createQueryClient();
const router = createAppRouter(queryClient);

configureApiClient(() => {
  resetSessionCache(queryClient);
  void router.navigate({ to: "/sign-in", replace: true });
});

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
