const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// Native stack uses these Android resources for slide_from_right and its pop.
// Android ignores animationDuration, so override only the four translations.
module.exports = function withScreenSlides(config) {
  return withDangerousMod(config, ['android', async mod => {
    const dir = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/anim');
    await fs.mkdir(dir, { recursive: true });
    const slides = {
      rns_slide_in_from_right: [100, 0],
      rns_slide_out_to_left: [0, -100],
      rns_slide_in_from_left: [-100, 0],
      rns_slide_out_to_right: [0, 100],
    };
    for (const [name, [from, to]] of Object.entries(slides)) {
      await fs.writeFile(path.join(dir, name + '.xml'), `<translate xmlns:android="http://schemas.android.com/apk/res/android"
    android:duration="250"
    android:fromXDelta="${from}%"
    android:toXDelta="${to}%" />
`);
    }
    return mod;
  }]);
};
