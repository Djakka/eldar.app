const fs = require("node:fs");

const { devices } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
for (const [runtime, list] of Object.entries(devices).sort(([a], [b]) =>
  b.localeCompare(a),
)) {
  if (!runtime.startsWith("com.apple.CoreSimulator.SimRuntime.iOS-")) continue;
  const phones = list.filter(
    (device) =>
      device.isAvailable &&
      device.name.startsWith("iPhone") &&
      !/Duo|Fold/i.test(device.name),
  );
  const phone =
    phones.find((device) => device.name === "iPhone 17 Pro") ||
    phones.find((device) => device.name === "iPhone 18 Pro") ||
    phones[0];
  if (phone) {
    console.log(phone.udid);
    process.exit(0);
  }
}
throw new Error("No available single-display iPhone simulator.");
