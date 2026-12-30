import {PluginManager} from 'sn-plugin-lib';
import {pair, uploadNotebook} from '../src/api';
import config from '../PluginConfig.json';

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {hasPermission: jest.fn(), requestPermission: jest.fn()},
}));

const originalFetch = global.fetch;
const internet = 'plugin.permission.INTERNET';
const check = jest.mocked(PluginManager.hasPermission);
const request = jest.mocked(PluginManager.requestPermission);

beforeEach(() => {
  jest.resetAllMocks();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({status: 'paired'}),
  }) as jest.Mock;
  check.mockResolvedValue(0);
});

afterEach(() => {
  global.fetch = originalFetch;
});

test.each([0, -1, 3])(
  'pairing stops before sending the code when permission returns %i',
  async result => {
    request.mockResolvedValue(result);
    await expect(pair('TEST-ONLY')).rejects.toThrow(/internet/i);
    expect(global.fetch).not.toHaveBeenCalled();
  },
);

test.each([1, 2])(
  'pairing accepts grant %i and only asks for internet',
  async grant => {
    request.mockResolvedValue(grant);
    await pair('TEST-ONLY');
    expect(config).toHaveProperty(
      'uses-permissions',
      expect.arrayContaining([internet]),
    );
    expect(request).toHaveBeenCalledWith(internet, expect.any(String));
    expect(request).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  },
);

test('rechecks internet on upload after the pairing grant expires', async () => {
  check.mockResolvedValueOnce(1);
  await pair('TEST-ONLY');
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValue(0);
  await expect(
    uploadNotebook('https://example.test/imports', 'token', {}, []),
  ).rejects.toThrow(/internet/i);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
