module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (androidGoogleMapsApiKey) {
    plugins.push([
      'react-native-maps',
      { androidGoogleMapsApiKey },
    ]);
  }

  return { ...config, plugins };
};
