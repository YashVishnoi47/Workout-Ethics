import fs from "node:fs";

const target = process.argv[2];
const latin = fs.readFileSync(target, "latin1");
fs.writeFileSync(target, latin, "utf8");
console.log(`converted ${target} to utf8`);
