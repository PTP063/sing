import { AppError } from '../utils/errors.js';

export function requirePrincipal(req, _res, next) {
  const principalId = req.header('x-principal-id');

  if (!principalId) {
    return next(new AppError('Missing x-principal-id header', 401));
  }

  req.principalId = principalId;
  return next();
}
