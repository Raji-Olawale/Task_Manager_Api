import mongoose from "mongoose";

export async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  try {
    await mongoose.connect(uri);
  } catch {
    throw new Error("Could not connect to MongoDB; check MONGODB_URI and database availability");
  }
}