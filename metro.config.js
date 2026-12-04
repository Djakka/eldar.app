const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

const nativeWindConfig = withNativeWind(config, { input: "./src/global.css" });
const enhanceMiddleware = nativeWindConfig.server.enhanceMiddleware;

nativeWindConfig.server.enhanceMiddleware = (middleware, metroServer) => {
  const handler = enhanceMiddleware(middleware, metroServer);
  return (request, response, next) => {
    const url = new URL(request.url || "/", "http://localhost");
    if (
      url.pathname.endsWith(".bundle") &&
      url.searchParams.get("platform") === "android"
    ) {
      // The Android development client's multipart reader can corrupt bundle bytes.
      request.headers.accept = "application/javascript";
    }
    return handler(request, response, next);
  };
};

module.exports = nativeWindConfig;
