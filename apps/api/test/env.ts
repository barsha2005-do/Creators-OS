import os from "node:os";
import path from "node:path";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/postroom_test";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "postroom-test-uploads");
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.WEB_ORIGIN = "http://localhost:3100";
