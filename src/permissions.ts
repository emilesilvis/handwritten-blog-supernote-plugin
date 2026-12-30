import {PluginManager} from 'sn-plugin-lib';
import {callPluginHost} from './pluginHost';

const reasons = {
  INTERNET: 'Internet access is needed to connect to handwritten.blog.',
  'FILE:READ': 'File read access is needed to render the open NOTE.',
  'FILE:WRITE':
    'This Supernote needs file write access to save the latest strokes before sending.',
};

// A one-time grant expires when the host closes the plugin. Never cache it.
export async function requirePermission(
  kind: keyof typeof reasons,
): Promise<void> {
  const permission = `plugin.permission.${kind}`;
  const reason = reasons[kind];
  const status = await callPluginHost(
    `PluginManager.hasPermission(${kind})`,
    () => PluginManager.hasPermission(permission),
  );
  const grant =
    status === 0
      ? await callPluginHost(`PluginManager.requestPermission(${kind})`, () =>
          PluginManager.requestPermission(permission, reason),
        )
      : status;

  if (grant !== 1 && grant !== 2) {
    throw new Error(
      `${reason} Try again or check Settings → Apps → Plugins → handwritten.blog → Permissions.`,
    );
  }
}
