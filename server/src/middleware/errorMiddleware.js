import AppError from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(404, 'Not found.'));
}

export function errorHandler(error, _req, res, _next) {
  let statusCode = 500;
  let message = 'Internal server error.';

  if (error.code === 11000) {
    statusCode = 409;
    message = 'An account with this email already exists.';
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'The provided data is invalid.';
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'The provided data is invalid.';
  } else if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
  }

  if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 499) {
    statusCode = 500;
    message = 'Internal server error.';
  }

  res.status(statusCode).json({ error: { message } });
}
