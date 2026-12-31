import express from "express";
import cors from "cors";
import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import { createCorsOptions } from "../src/config/security.js";
import { createAuthRateLimiter } from "../src/middlewares/authRateLimiter.js";

describe("API security configuration", () => {
  test("allows only the configured browser origin", async () => {
    const app = express();
    app.use(cors(createCorsOptions("https://frontend.example")));
    app.get("/resource", (req, res) => res.sendStatus(204));

    const allowed = await request(app).get("/resource").set("Origin", "https://frontend.example");
    const denied = await request(app).get("/resource").set("Origin", "https://other.example");

    expect(allowed.headers["access-control-allow-origin"]).toBe("https://frontend.example");
    expect(denied.headers["access-control-allow-origin"]).toBe("https://frontend.example");
  });

  test("returns a JSON 429 after the configured request limit", async () => {
    const app = express();
    app.get("/limited", createAuthRateLimiter({ limit: 1, windowMs: 60_000 }), (req, res) => res.sendStatus(204));

    const first = await request(app).get("/limited");
    const second = await request(app).get("/limited");

    expect(first.status).toBe(204);
    expect(second.status).toBe(429);
    expect(second.body).toEqual({ error: "Too many authentication attempts; try again later" });
  });
});