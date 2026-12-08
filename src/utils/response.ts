import { HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';

export const successResponse = (
  res: Response,
  message: string,
  items: unknown,
  meta: unknown = null,
  status = 200,
) => {
  return res.status(status).json({
    success: true,
    message,
    data: {
      items,
      meta,
    },
  });
};

export const errorResponse = (
  res: Response,
  message: string,
  stack_trace: string | null = null,
  status = 400,
) => {
  return res.status(status).json({
    success: false,
    message,
    stack_trace,
  });
};

export const handleErrorResponse = (res: Response, error: unknown) => {
  const status =
    error instanceof HttpException
      ? error.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

  const payload = error instanceof HttpException ? error.getResponse() : null;
  const message =
    typeof payload === 'object' && payload !== null && 'message' in payload
      ? [payload.message as string | string[]].flat().join(', ')
      : error instanceof Error
        ? error.message
        : 'Internal server error';

  // Do not leak stack traces in production responses.
  const stackTrace =
    process.env.NODE_ENV === 'production'
      ? null
      : error instanceof Error
        ? (error.stack ?? null)
        : null;

  console.log(message, stackTrace)

  return errorResponse(res, message, stackTrace, status);
};
