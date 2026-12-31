import { describe, expect, jest, test } from "@jest/globals";
import request from "supertest";
import app from "../src/app.js";
import { errorHandler } from "../src/middlewares/errorHandler.js";

describe("error handling", () => {
  test("returns a JSON 404 for an unknown route", async () => {
    const response = await request(app).get("/route-that-does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Route not found" });
  });

  test("hides internal error details", () => {
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      headersSent: false,
    };

    errorHandler(new Error("database credentials leaked"), {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: "Internal server error" });
  });
});