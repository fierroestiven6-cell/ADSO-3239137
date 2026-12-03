import { copyFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDirectory = path.join(projectDirectory, "node_modules", "flag-icons", "flags", "4x3");
const destinationDirectory = path.join(projectDirectory, "assets", "flags");
const files = (await readdir(sourceDirectory)).filter((file) => file.endsWith(".svg"));

await mkdir(destinationDirectory, { recursive: true });
await Promise.all(files.map((file) => copyFile(
  path.join(sourceDirectory, file),
  path.join(destinationDirectory, file)
)));

console.log(`Copied ${files.length} local country flag SVGs.`);
