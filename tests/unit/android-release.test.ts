import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Android release signing config', () => {
  const buildGradle = readFileSync('android/app/build.gradle', 'utf8');
  const androidIgnore = readFileSync('android/.gitignore', 'utf8');
  const rootIgnore = readFileSync('.gitignore', 'utf8');

  it('reads the release keystore from environment variables only', () => {
    for (const name of [
      'ANDROID_KEYSTORE_PATH',
      'ANDROID_KEYSTORE_PASSWORD',
      'ANDROID_KEY_ALIAS',
      'ANDROID_KEY_PASSWORD',
    ]) {
      expect(buildGradle).toContain(`System.getenv('${name}')`);
    }
    expect(buildGradle).toMatch(/signingConfigs\s*\{\s*release\s*\{/);
    expect(buildGradle).toContain('signingConfig signingConfigs.release');
    expect(buildGradle).toContain('storePassword releaseSigningEnv.ANDROID_KEYSTORE_PASSWORD');
    expect(buildGradle).toContain('keyPassword releaseSigningEnv.ANDROID_KEY_PASSWORD');
  });

  it('keeps keystores and signed bundles out of git', () => {
    for (const ignore of [androidIgnore, rootIgnore]) {
      expect(ignore).toMatch(/^\*\.jks$/m);
      expect(ignore).toMatch(/^\*\.keystore$/m);
    }
    expect(androidIgnore).toMatch(/^\*\.aab$/m);
    expect(rootIgnore).toMatch(/^keystore\.properties$/m);
  });
});
