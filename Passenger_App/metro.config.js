const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.transformer.babelTransformerPath = require.resolve('react-native-svg-transformer/expo');
config.resolver.assetExts = config.resolver.assetExts.filter((extension) => extension !== 'svg');
config.resolver.sourceExts = [...config.resolver.sourceExts, 'svg'];

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'android' && !process.env.GOOGLE_MAPS_API_KEY && moduleName === 'react-native-maps') {
    return { filePath: path.resolve(__dirname, 'src/components/DemoMap.tsx'), type: 'sourceFile' };
  }
  if (platform === 'web' && moduleName === 'react-native-maps') {
    return {
      filePath: path.resolve(__dirname, 'src/components/ReactNativeMaps.web.tsx'),
      type: 'sourceFile',
    };
  }

  return context.resolveRequest(context, moduleName, platform);
};

// Serve simulated rides only on the development server, never the profile API.
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const metro = enhance ? enhance(middleware, server) : middleware;
  let demo;
  return (req, res, next) => {
    if (!req.url?.startsWith('/__yellaride-demo/')) return metro(req, res, next);
    demo ??= import('./server/demoRewards.mjs').then(mod => mod.demoRewards(__dirname));
    demo.then(handle => handle(req, res)).catch(next);
  };
};

module.exports = config;
