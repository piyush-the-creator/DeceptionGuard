export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "RESOURCE_NOT_FOUND"
  | "CONFLICT_ERROR"
  | "EVIDENCE_ERROR"
  | "POLICY_ERROR"
  | "EXCEPTION_ERROR"
  | "AI_PROVIDER_ERROR"
  | "AI_EXTRACTION_ERROR"
  | "DATABASE_ERROR"
  | "SIMULATION_ERROR"
  | "RATE_LIMIT_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;

  constructor(code: AppErrorCode, message: string, statusCode = 500) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function toErrorResponse(error: unknown) {
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      body: {
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      success: false,
      error: {
        code: "INTERNAL_ERROR" as AppErrorCode,
        message: "An unexpected internal error occurred.",
      },
    },
  };
}
