import express from "express";
import { describe, expect, test } from "@jest/globals";
import request from "supertest";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { registrationValidator } from "../src/validators/registrationValidator.js";

const app = express();
app.use(express.json());
app.post("/register", registrationValidator, (req, res) => res.json({ email: req.body.email }));
app.use(errorHandler);

describe("registration input validation", () => {
  test("accepts valid credentials and trims email", async () => {
    const response = await request(app)
      .post("/register")
      .send({ email: "  Person@Example.com ", password: "secure-pass-123" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ email: "Person@Example.com" });
  });

  test("rejects invalid email addresses", async () => {
    const response = await request(app)
      .post("/register")
      .send({ email: "not-an-email", password: "secure-pass-123" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("A valid email is required");
  });

  test("rejects short passwords", async () => {
    const response = await request(app)
      .post("/register")
      .send({ email: "person@example.com", password: "short" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Password must be at least 8 characters");
  });

  test("rejects a client-supplied role", async () => {
    const response = await request(app)
      .post("/register")
      .send({ email: "person@example.com", password: "secure-pass-123", role: "admin" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Only email and password are allowed");
  });
});