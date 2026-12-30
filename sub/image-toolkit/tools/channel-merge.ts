import { DEFAULT_CHANNEL_MERGE_CONFIG, normalizeChannelMergeConfig, type ChannelMergeConfig } from '../core/channel-merge'
import { processChannelMergeFiles } from '../browser/channel-merge-process'
import { configureSchema } from '../automation/schemas/channel-merge'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'channel-merge',
  apiTool: 'channel-merge',
  prefix: 'merge',
  apiPrefix: 'MERGE',
  picker: { mode: 'append', maxFiles: 4 },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_CHANNEL_MERGE_CONFIG }),
  normalizeConfig: (input, base) => normalizeChannelMergeConfig(input, base as ChannelMergeConfig),
  processFile: (entry, config, usedNames, context) => processChannelMergeFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) => processChannelMergeFiles(entries.map((entry) => entry.file), config, { id: entries[0]?.id ?? 'merge', usedNames, isCancelled: context.isCancelled }).then((result) => [result]),
  minFiles: 1,
  capabilities: (config) => toolkitApi('channel-merge', 4, ['image/png'], { expectedFiles: config.alpha ? 4 : 3, optionalAlpha: true, sourceOrder: ['red', 'green', 'blue', 'alpha'], grayscale: 'Rec.709 luma; source alpha ignored', sizeMustMatch: true }),
}
