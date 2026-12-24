module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? []), './withScreenSlides'];
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

  // Match the exact family names used by @expo/vector-icons so Android
  // registers them before React mounts, even when Metro is unavailable.
  const fonts = './node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts';
  plugins.push(['expo-font', {
    android: {
      fonts: [
        { fontFamily: 'material-community', fontDefinitions: [{ path: fonts + '/MaterialCommunityIcons.ttf', weight: 400 }] },
        { fontFamily: 'ionicons', fontDefinitions: [{ path: fonts + '/Ionicons.ttf', weight: 400 }] },
      ],
    },
  }]);

  if (!plugins.some((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-status-bar')) {
    plugins.push('expo-status-bar');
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