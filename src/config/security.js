export function createCorsOptions(clientOrigin = process.env.CLIENT_ORIGIN) {
  return {
    origin: clientOrigin || false,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  };
}