import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import app from "../src/app.js";

describe("GET /health", () => {
  test("returns the API health status", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});