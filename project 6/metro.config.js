// Clean Metro config for Expo SDK 52
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep default resolver/transformer. No custom mainFields or transformers.
// Expo's defaults already handle TypeScript in node_modules like expo-modules-core.

module.exports = config;
