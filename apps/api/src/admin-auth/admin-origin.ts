const LOCAL_WEB_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];

export function allowedAdminOrigins() {
  return [
    ...new Set([
      ...LOCAL_WEB_ORIGINS,
      ...(process.env.WEB_ORIGIN ? [process.env.WEB_ORIGIN] : []),
    ]),
  ];
}

export function isAllowedAdminOrigin(origin?: string) {
  if (!origin) return false;

  try {
    const parsedOrigin = new URL(origin).origin;
    return parsedOrigin === origin && allowedAdminOrigins().includes(origin);
  } catch {
    return false;
  }
}
