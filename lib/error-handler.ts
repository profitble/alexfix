export interface ErrorContext {
  component?: string;
  action?: string;
  metadata?: Record<string, unknown>;
}

export function createErrorHandler(context: ErrorContext) {
  return {
    handle: (error: unknown) => {
    },
  };
}

