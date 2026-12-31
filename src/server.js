import "dotenv/config";
import app from "./app.js";
import { connectToDatabase } from "./config/database.js";
import { validateEnvironment } from "./config/environment.js";
import { ensureDefaultCategories } from "./services/categoryService.js";

try {
  const { port } = validateEnvironment();
  await connectToDatabase();
  await ensureDefaultCategories();
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}