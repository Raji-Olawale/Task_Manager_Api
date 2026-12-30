import { afterAll, describe, expect, test } from "@jest/globals";
import { connectToDatabase } from "../src/config/database.js";

const originalMongoUri = process.env.MONGODB_URI;

afterAll(() => {
  if (originalMongoUri === undefined) {
    delete process.env.MONGODB_URI;
  } else {
    process.env.MONGODB_URI = originalMongoUri;
  }
});

describe("connectToDatabase", () => {
  test("rejects when MONGODB_URI is missing", async () => {
    delete process.env.MONGODB_URI;

    await expect(connectToDatabase()).rejects.toThrow("MONGODB_URI is not configured");
  });
});