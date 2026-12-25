export function makeError(service, errorCode, message) {
  return {
    service,
    status: "ERROR",
    error_code: errorCode,
    message,
    timestamp: new Date().toISOString()
  };
}

export class ServiceError extends Error {
  constructor(service, errorCode, message) {
    super(message);
    this.name = "ServiceError";
    this.payload = makeError(service, errorCode, message);
  }
}
