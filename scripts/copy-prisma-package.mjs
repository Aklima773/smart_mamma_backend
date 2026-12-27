import fs from "node:fs";
import path from "node:path";

const source = "prisma/src/generated/prisma/package.json";
const destination = "dist/prisma/src/generated/prisma/package.json";

fs.mkdirSync(path.dirname(destination), { recursive: true });

const packageJson = JSON.parse(fs.readFileSync(source, "utf8"));

// The generated JavaScript is CommonJS, so tell Node explicitly.
packageJson.type = "commonjs";

fs.writeFileSync(
  destination,
  JSON.stringify(packageJson, null, 2)
);

console.log("Prisma package.json copied successfully.");