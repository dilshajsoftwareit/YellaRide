module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

  // Plugins that Expo could not add automatically to this file.
  for (const name of ['expo-font', 'expo-status-bar']) {
    if (!plugins.some((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === name)) {
      plugins.push(name);
    }
  }

  if (!plugins.some((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-secure-store')) {
    plugins.push('expo-secure-store');
  }

  if (!plugins.some((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === '@react-native-community/datetimepicker')) {
    plugins.push('@react-native-community/datetimepicker');
  }

  if (androidGoogleMapsApiKey) {
    plugins.push([
      'react-native-maps',
      { androidGoogleMapsApiKey },
    ]);
  }

  return {
    ...config,
    plugins,
    assetBundlePatterns: [
      ...(config.assetBundlePatterns ?? []),
      'assets/vehicles/*',
    ],
    android: androidGoogleMapsApiKey
      ? {
          ...config.android,
          config: {
            ...config.android?.config,
            googleMaps: {
              ...config.android?.config?.googleMaps,
              apiKey: androidGoogleMapsApiKey,
            },
          },
        }
      : config.android,
  };
};