export function logInfo(
  event: string,
  fields: Record<string, unknown> = {}
): void {
  console.log(
    JSON.stringify({
      level: "info",
      event,
      timestamp: Date.now(),
      ...fields,
    })
  );
}

export function logWarn(
  event: string,
  fields: Record<string, unknown> = {}
): void {
  console.warn(
    JSON.stringify({
      level: "warn",
      event,
      timestamp: Date.now(),
      ...fields,
    })
  );
}

export function logError(
  event: string,
  fields: Record<string, unknown> = {}
): void {
  console.error(
    JSON.stringify({
      level: "error",
      event,
      timestamp: Date.now(),
      ...fields,
    })
  );
}
