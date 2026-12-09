// Expo + Sentry source map 수집을 위한 metro 설정.
// @sentry/react-native 설치 후 반드시 필요.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
