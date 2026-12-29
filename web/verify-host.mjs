import { readFileSync } from "node:fs";
const origin = process.env.VITE_API_ORIGIN;
const rules = JSON.parse(readFileSync("vercel.json", "utf8")).rewrites;
if (process.env.VERCEL_ENV === "preview") {
  console.log("Sample workspace only");
} else if (
  !origin &&
  JSON.parse(readFileSync("pilot.json", "utf8")).url &&
  readFileSync("middleware.js", "utf8").includes("pilot_route")
) {
  console.log("Scheduled pilot with a dynamic API route");
} else if (rules[0]?.source === "/api/:path*") {
  if (
    origin ||
    !/^https:\/\/[a-zA-Z0-9.-]+\/api\/:path\*$/.test(rules[0].destination)
  )
    throw Error("Invalid or conflicting API rewrite");
} else if (
  !origin ||
  !/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) ||
  origin.endsWith(".example") ||
  origin.includes("localhost")
) {
  throw Error(
    "Configure a real HTTPS API origin or a same-origin API rewrite before production.",
  );
}
