export class HttpError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message)
    this.name = this.constructor.name
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export class RequestValidationError extends HttpError {
  constructor(message) {
    super(400, 'VALIDATION_ERROR', message)
  }
}

export class ServiceUnavailableError extends HttpError {
  constructor(message) {
    super(503, 'SERVICE_UNAVAILABLE', message)
  }
}

export class AuthenticationError extends HttpError {
  constructor(message) {
    super(401, 'AUTHENTICATION_FAILED', message)
  }
}

export class AuthorizationError extends HttpError {
  constructor(message) {
    super(403, 'FORBIDDEN', message)
  }
}

export class NotFoundError extends HttpError {
  constructor(message) {
    super(404, 'NOT_FOUND', message)
  }
}

export class ConflictError extends HttpError {
  constructor(message, details) {
    super(409, 'CONFLICT', message, details)
  }
}
