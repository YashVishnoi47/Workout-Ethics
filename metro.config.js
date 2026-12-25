const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
const personal = process.env.WORKOUT_VARIANT === "personal";
const adapter = require.resolve(personal ? "./personal/index.js" : "./lib/localSync.js");
const resolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, name, platform) => {
  if (name === "workout-sync/settings") return { type: "sourceFile", filePath: personal ? require.resolve("./personal/Settings.js") : adapter };
  if (name === "workout-sync") return { type: "sourceFile", filePath: adapter };
  return (resolve ?? context.resolveRequest)(context, name, platform);
};
config.cacheVersion = [config.cacheVersion, path.basename(adapter)].join("-");
module.exports = config;
