import { mkdirSync } from "node:fs";
import { join } from "node:path";

export const dataDir = process.env.DATA_DIR?.trim() || "data";
export const videoDir = join(dataDir, "videos");

mkdirSync(videoDir, { recursive: true });
