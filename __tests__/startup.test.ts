// Run the real entry point and SDK. Only the tablet's native modules are absent.
import {AppRegistry} from 'react-native';
import {NativePluginManager} from 'sn-plugin-lib';
import config from '../PluginConfig.json';
import {version} from '../package.json';
import {PLUGIN_VERSION} from '../src/diagnostics';
import '../index';

jest.mock('react-native', () => {
  const manager = {
    onMounted: jest.fn(),
    reportSdkVersion: jest.fn(),
    registerButtonRes: jest.fn().mockResolvedValue(true),
  };
  return {
    AppRegistry: {registerComponent: jest.fn()},
    Image: {resolveAssetSource: () => ({uri: 'icon.png'})},
    StyleSheet: {create: (styles: object) => styles},
    DeviceEventEmitter: {addListener: jest.fn()},
    TurboModuleRegistry: {
      getEnforcing: (name: string) =>
        name === 'NativePluginManager' ? manager : {},
    },
  };
});

test('reports the SDK version to PluginHost and registers the NOTE button', () => {
  expect(AppRegistry.registerComponent).toHaveBeenCalledWith(
    config.pluginKey,
    expect.any(Function),
  );
  expect(NativePluginManager.reportSdkVersion).toHaveBeenCalledWith('0.2.5');
  expect(NativePluginManager.registerButtonRes).toHaveBeenCalledWith(
    1,
    ['NOTE'],
    expect.objectContaining({id: 147, showType: 1}),
  );
});

test('upgrades the existing plugin in place and identifies the release in traces', () => {
  expect(config.pluginID).toBe('hwblog147device1');
  expect(Number(config.versionCode)).toBeGreaterThan(5);
  expect(config.versionName).toBe(version);
  expect(PLUGIN_VERSION).toBe(version);
});
