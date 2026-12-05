const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.EXPO_PUBLIC_DEMO_MODE === 'false') {
  const RELEASE_EXCLUDED_MOCKS = [
    /src[\\/]mocks[\\/]driverData(\.[jt]sx?)?$/,
    /src[\\/]mocks[\\/]opsData(\.[jt]sx?)?$/,
    /src[\\/]mocks[\\/]data(\.[jt]sx?)?$/,
    /src[\\/]mock[\\/]wallet[\\/](seedDataset|disputesAndOps|driver|payoutMethods|index)(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]api[\\/]mockAdapter(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]api[\\/]mockOpsHandlers(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]wallet[\\/]mockWalletApis(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]kyc[\\/]mockKycAdapter(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]kyc[\\/]mockLivenessAdapter(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]communication[\\/]mockCommAdapters(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]profile[\\/]mockProfileApi(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]identity[\\/]mockIdentityApi(\.[jt]sx?)?$/,
    /src[\\/]services[\\/]streaks[\\/]mockStreakApi(\.[jt]sx?)?$/,
    /src[\\/]components[\\/]wallet[\\/](DemoControlsSheet|FakeCheckoutSheet)(\.[jt]sx?)?$/,
    /src[\\/]screens[\\/]account[\\/]SystemStatesPreviewScreen(\.[jt]sx?)?$/,
  ];

  const defaultResolveRequest = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolved = defaultResolveRequest
      ? defaultResolveRequest(context, moduleName, platform)
      : context.resolveRequest(context, moduleName, platform);
    if (
      resolved &&
      resolved.type === 'sourceFile' &&
      RELEASE_EXCLUDED_MOCKS.some((rx) => rx.test(resolved.filePath))
    ) {
      return { type: 'empty' };
    }
    return resolved;
  };
}

module.exports = config;
