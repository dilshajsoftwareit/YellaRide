const { withAppBuildGradle, withMainApplication } = require('expo/config-plugins');

// Keep Metro development available unless the build explicitly requests an offline APK.
module.exports = function withStandaloneDebug(config) {
  withAppBuildGradle(config, mod => {
    let text = mod.modResults.contents;
    if (!text.includes('yellaStandalone')) {
      text = text.replace(/react \{\r?\n/, match => match +
        "    if (project.hasProperty('yellaStandalone')) debuggableVariants = []\n");
      text = text.replace("storeFile file('debug.keystore')",
        "storeFile file('debug.keystore').exists() ? file('debug.keystore') : new File(System.getProperty('user.home'), '.android/debug.keystore')");
      text = text.replace('defaultConfig {', `defaultConfig {
        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }
        buildConfigField "boolean", "OFFLINE_BUILD", project.hasProperty('yellaStandalone').toString()`);
    }
    mod.modResults.contents = text;
    return mod;
  });
  return withMainApplication(config, mod => {
    if (!mod.modResults.contents.includes('BuildConfig.OFFLINE_BUILD')) {
      mod.modResults.contents = mod.modResults.contents.replace('context = applicationContext,',
        'context = applicationContext,\n      useDevSupport = BuildConfig.DEBUG && !BuildConfig.OFFLINE_BUILD,');
    }
    return mod;
  });
};
