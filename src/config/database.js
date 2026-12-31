import mongoose from "mongoose";
import dns from "node:dns";

export function parseMongoDnsServers(value) {
  return value?.split(",").map((server) => server.trim()).filter(Boolean) ?? [];
}

export async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  try {
    const dnsServers = parseMongoDnsServers(process.env.MONGODB_DNS_SERVERS);
    if (dnsServers.length > 0) {
      dns.setServers(dnsServers);
    }

    await mongoose.connect(uri);
  } catch {
    throw new Error("Could not connect to MongoDB; check MONGODB_URI, DNS settings, and database availability");
  }
}