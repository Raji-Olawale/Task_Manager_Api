export function getTestDatabaseUri(uri) {
  if (!uri) {
    throw new Error("MONGODB_TEST_URI is not configured");
  }

  let databaseName;
  try {
    const parsedUri = new URL(uri);
    databaseName = decodeURIComponent(parsedUri.pathname.split("/").filter(Boolean)[0] ?? "");
  } catch {
    throw new Error("MONGODB_TEST_URI must be a valid MongoDB connection string");
  }

  if (!databaseName.toLowerCase().endsWith("_test")) {
    throw new Error("MONGODB_TEST_URI must target a database whose name ends with _test");
  }

  return uri;
}