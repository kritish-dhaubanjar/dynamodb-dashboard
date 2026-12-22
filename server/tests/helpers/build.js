import path from "path";
import { execFileSync } from "child_process";

const root = path.resolve(import.meta.dirname, "../..");
const babel = path.join(root, "node_modules/@babel/cli/bin/babel.js");

/** The HTTP tests run the same compiled files that are published to npm. */
export default function setup() {
  execFileSync(process.execPath, [babel, "src", "--out-dir", "build"], { cwd: root });
}
