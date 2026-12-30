import React from 'react';
import {Text} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {PluginFileAPI} from 'sn-plugin-lib';
import App from '../App';
import {API_BASE_URL} from '../src/api';
import {PLUGIN_VERSION} from '../src/diagnostics';

jest.mock('sn-plugin-lib', () => {
  const response = <T,>(result: T) => ({success: true, result, error: null});

  return {
    FileUtils: {
      deleteDir: jest.fn().mockResolvedValue(true),
      deleteFile: jest.fn().mockResolvedValue(true),
      exists: jest.fn().mockResolvedValue(true),
      listFiles: jest
        .fn()
        .mockResolvedValue([{path: '/plugin/PluginConfig.json', type: 1}]),
      makeDir: jest.fn().mockResolvedValue(true),
    },
    PluginCommAPI: {
      getCurrentFilePath: jest
        .fn()
        .mockResolvedValue(response('/storage/emulated/0/Note/Morning.note')),
    },
    PluginDocAPI: {
      getCurrentTotalPages: jest.fn().mockResolvedValue(response(1)),
    },
    PluginFileAPI: {
      generateNotePng: jest.fn().mockResolvedValue(response(true)),
      getNoteTotalPageNum: jest
        .fn()
        .mockRejectedValue(new TypeError('undefined is not a function')),
    },
    PluginManager: {
      hasPermission: jest.fn().mockResolvedValue(1),
      closePluginView: jest.fn(),
      getPluginDirPath: jest.fn().mockResolvedValue('/plugin'),
    },
    PluginNoteAPI: {
      saveCurrentNote: jest.fn().mockResolvedValue(response(true)),
    },
  };
});

function visibleText(renderer: TestRenderer.ReactTestRenderer): string {
  return renderer.root
    .findAllByType(Text)
    .flatMap(node => node.props.children)
    .filter(child => typeof child === 'string')
    .join(' ');
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('sends with the current-document page-count fallback', async () => {
  const uploadUrl = 'https://example.test/imports';
  const network = jest
    .spyOn(global, 'fetch')
    .mockRejectedValue(new Error('Unexpected request'))
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({bearer: 'sn_local_repro', upload_url: uploadUrl}),
    } as Response)
    .mockResolvedValueOnce({
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    } as Response)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({status: 'accepted'}),
    } as Response);

  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<App />);
  });

  await act(async () => {
    renderer.root
      .findByProps({accessibilityLabel: 'Pairing code'})
      .props.onChangeText('ABCD-EFGH');
  });
  await act(async () => {
    await renderer.root
      .findByProps({accessibilityRole: 'button', disabled: false})
      .props.onPress();
  });
  expect(network).toHaveBeenCalledWith(
    API_BASE_URL + '/pairings',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({code: 'ABCD-EFGH'}),
    }),
  );

  await act(async () => {
    await renderer.root
      .findByProps({accessibilityRole: 'button', disabled: false})
      .props.onPress();
  });

  expect(network).toHaveBeenCalledWith(
    uploadUrl,
    expect.objectContaining({
      headers: {Authorization: 'Bearer sn_local_repro'},
      body: expect.any(FormData),
    }),
  );
  expect(visibleText(renderer)).toContain('Upload accepted');
  expect(visibleText(renderer)).not.toContain('undefined is not a function');

  (PluginFileAPI.generateNotePng as jest.Mock).mockRejectedValue(
    'native render failure',
  );
  await act(async () => {
    await renderer.root
      .findByProps({accessibilityRole: 'button', disabled: false})
      .props.onPress();
  });

  const diagnostic = visibleText(renderer);
  expect(diagnostic).toContain('Diagnostic trace');
  expect(diagnostic).toContain('Plugin ' + PLUGIN_VERSION);
  expect(diagnostic).toContain('STAGE render NOTE');
  expect(diagnostic).toContain('CALL PluginFileAPI.generateNotePng');
  expect(diagnostic).toContain(
    'ERROR PluginFileAPI.generateNotePng: native render failure',
  );
  expect(diagnostic).not.toContain('/storage/emulated/0/Note/Morning.note');
});
