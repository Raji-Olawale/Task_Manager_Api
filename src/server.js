import "dotenv/config";
import app from "./app.js";
import { connectToDatabase } from "./config/database.js";

const PORT = process.env.PORT || 5000;

try {
  await connectToDatabase();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}