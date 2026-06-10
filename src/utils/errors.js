export class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function assertFound(entity, label = 'Resource') {
  if (!entity) {
    throw new AppError(`${label} not found`, 404);
  }
  return entity;
}
