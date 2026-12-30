import express from "express";

const app = express();

app.use(express.json()); // lets us read JSON sent to us

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

export default app;