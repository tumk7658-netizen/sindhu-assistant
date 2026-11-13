const { withAndroidManifest } = require("expo/config-plugins");

const SERVICE_NAME = "expo.modules.sindhuvoice.SindhuVoiceService";
const LISTENER_NAME = "expo.modules.sindhuvoice.SindhuNotificationListener";
const NOTIFICATION_LISTENER_ACTION =
  "android.service.notification.NotificationListenerService";

function ensurePermission(manifest, name) {
  const permissions = manifest["uses-permission"] || [];
  if (!permissions.some((item) => item.$?.["android:name"] === name)) {
    permissions.push({ $: { "android:name": name } });
  }
  manifest["uses-permission"] = permissions;
}

function ensureService(application, className, attributes) {
  const services = application.service || [];
  let service = services.find((item) => item.$?.["android:name"] === className);
  if (!service) {
    service = { $: { "android:name": className } };
    services.push(service);
  }
  service.$ = { ...service.$, ...attributes, "android:name": className };
  application.service = services;
  return service;
}

function ensureIntentQuery(manifest, actionName) {
  const queries = manifest.queries || [];
  const exists = queries.some((query) =>
    (query.intent || []).some((intent) =>
      (intent.action || []).some((action) => action.$?.["android:name"] === actionName),
    ),
  );
  if (!exists) {
    queries.push({ intent: [{ action: [{ $: { "android:name": actionName } }] }] });
  }
  manifest.queries = queries;
}

const withSindhuVoiceAndroid = (config) =>
  withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    [
      "android.permission.RECORD_AUDIO",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MICROPHONE",
      "android.permission.POST_NOTIFICATIONS",
    ].forEach((permission) => ensurePermission(manifest, permission));

    const application = manifest.application?.[0];
    if (!application) {
      throw new Error("SindhuVoice requires an Android manifest application element.");
    }

    ensureIntentQuery(manifest, "android.speech.RecognitionService");

    ensureService(application, SERVICE_NAME, {
      "android:exported": "false",
      "android:foregroundServiceType": "microphone",
    });

    const listener = ensureService(application, LISTENER_NAME, {
      "android:exported": "true",
      "android:permission": "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
    });
    const filters = listener["intent-filter"] || [];
    const hasListenerAction = filters.some((filter) =>
      (filter.action || []).some(
        (action) =>
          action.$?.["android:name"] === NOTIFICATION_LISTENER_ACTION,
      ),
    );
    if (!hasListenerAction) {
      filters.push({
        action: [{ $: { "android:name": NOTIFICATION_LISTENER_ACTION } }],
      });
    }
    listener["intent-filter"] = filters;

    return modConfig;
  });

module.exports = withSindhuVoiceAndroid;
