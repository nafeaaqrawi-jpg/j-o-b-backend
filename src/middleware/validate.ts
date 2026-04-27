import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

/**
 * Express middleware that validates req.body against the provided Zod schema.
 * On failure it sends a structured 422 response without calling next().
 * On success it replaces req.body with the parsed (coerced + stripped) value.
 */
export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const fieldErrors = (result.error as ZodError).flatten().fieldErrors;
      // Return the first meaningful message for each failing field
      const errors: Record<string, string> = {};
      for (const [field, messages] of Object.entries(fieldErrors)) {
        if (messages && messages.length > 0) {
          errors[field] = messages[0] ?? 'Invalid value';
        }
      }
      res.status(422).json({
        success: false,
        error: 'Validation failed. Please check the highlighted fields.',
        code: 'VALIDATION_ERROR',
        details: errors,
      });
      return;
    }

    req.body = result.data;
    next();
  };
}
