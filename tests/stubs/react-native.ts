export const Platform = { OS: "android", select: <T,>(o: { android?: T; default?: T }) => o.android ?? o.default };
export const NativeModules = {};
export class NativeEventEmitter { addListener() { return { remove() {} }; } }
export const PermissionsAndroid = { PERMISSIONS: {}, RESULTS: { GRANTED: "granted" }, request: async () => "granted", check: async () => true };
