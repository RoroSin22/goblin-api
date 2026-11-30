export class HttpError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown): HttpError {
    return new HttpError(400, message, details);
  }

  static unauthorized(message = 'Требуется авторизация'): HttpError {
    return new HttpError(401, message);
  }

  static forbidden(message = 'Недостаточно прав'): HttpError {
    return new HttpError(403, message);
  }

  static notFound(message = 'Ресурс не найден', details?: unknown): HttpError {
    return new HttpError(404, message, details);
  }

  static conflict(message: string, details?: unknown): HttpError {
    return new HttpError(409, message, details);
  }

  static unprocessable(message: string, details?: unknown): HttpError {
    return new HttpError(422, message, details);
  }
}