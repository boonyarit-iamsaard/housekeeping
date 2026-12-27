import * as z from "zod";

/** RFC 9457 problem details as the API answers every failure. */
export interface ApiProblem {
  status: number;
  code: string;
  title: string;
  detail?: string;
  /** Rejections addressed to request fields, each by JSON Pointer. */
  errors?: readonly ApiProblemFieldError[];
}

export interface ApiProblemFieldError {
  pointer: string;
  code: string;
  detail?: string;
  [member: string]: unknown;
}

const apiProblemSchema = z.looseObject({
  status: z.number().int(),
  code: z.string(),
  title: z.string(),
  detail: z.string().optional(),
  errors: z
    .array(
      z.looseObject({
        pointer: z.string(),
        code: z.string(),
        detail: z.string().optional(),
      }),
    )
    .optional(),
});

/**
 * The problem an unsuccessful response carries, or one standing in for it
 * when the body is not a problem document (a proxy page or empty body).
 */
export function parseApiProblem(body: unknown, response: Response): ApiProblem {
  const parsed = apiProblemSchema.safeParse(body);
  if (parsed.success) {
    return parsed.data;
  }
  return {
    status: response.status,
    code: response.status >= 500 ? "internal-error" : "bad-request",
    title: response.statusText || `Request failed with status ${response.status}`,
  };
}

/** The shape every generated client call resolves to: a body or a failure. */
export interface ApiClientResult<Output> {
  data?: Output;
  error?: unknown;
  response?: Response;
}

/** A request the API refused; thrown so the query layer sees the failure. */
export class ApiProblemError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem) {
    super(problem.detail ?? problem.title);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

/** Unwraps a generated client response, returning `undefined` for `204` or throwing `ApiProblemError`. */
export function unwrapApiResponse<Output>(result: Readonly<ApiClientResult<Output>>): Output {
  if (result.response?.ok) {
    if (result.response.status === 204) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the generated client types a 204 body as void, which the generic Output cannot express
      return undefined as Output;
    }
    if (result.data !== undefined) {
      return result.data;
    }
  }
  const fallbackResponse = result.response ?? new Response(null, { status: 500 });
  throw new ApiProblemError(parseApiProblem(result.error, fallbackResponse));
}

/** Generates a client-side `Idempotency-Key` header value for mutating requests. */
export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
