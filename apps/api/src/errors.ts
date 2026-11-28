export class NotFoundError extends Error {
  constructor(resource: string, id: string) {
    super(`${resource} '${id}' was not found`);
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestError';
  }
}

export class CartConflictError extends Error {
  constructor(cartId: string) {
    super(`cart '${cartId}' was modified or ordered concurrently`);
    this.name = 'CartConflictError';
  }
}
