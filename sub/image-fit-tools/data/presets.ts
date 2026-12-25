import { mmToPixels } from '../core/limits'
import type { AvatarPreset, DocumentPreset, FitKind, FitPreset } from '../core/types'

/**
 * Document / passport photo sizes.
 *
 * These are common physical sizes. They intentionally do not promise that a photo
 * will be accepted: cropping, background, head-size and recency rules vary by
 * authority. The UI links users back to their issuer's current instructions.
 *
 * `dpi` is the common print resolution for that document. The tool recalculates
 * pixel dimensions when the user changes DPI.
 */
function documentPreset(
  id: string,
  nameKey: string,
  group: 'china' | 'passport' | 'print',
  widthMm: number,
  heightMm: number,
  dpi = 300,
  sourceUrl?: string,
): DocumentPreset {
  return {
    id,
    nameKey,
    group,
    kind: 'document',
    widthMm,
    heightMm,
    dpi,
    width: mmToPixels(widthMm, dpi),
    height: mmToPixels(heightMm, dpi),
    ...(sourceUrl ? { sourceUrl } : {}),
  }
}

export const documentPresets: DocumentPreset[] = [
  documentPreset('cn-1-inch', 'documentPhoto.preset.oneInch', 'china', 25, 35),
  documentPreset('cn-small-1-inch', 'documentPhoto.preset.smallOneInch', 'china', 22, 32),
  documentPreset('cn-2-inch', 'documentPhoto.preset.twoInch', 'china', 35, 49),
  documentPreset('cn-small-2-inch', 'documentPhoto.preset.smallTwoInch', 'china', 35, 45),
  documentPreset('cn-large-2-inch', 'documentPhoto.preset.largeTwoInch', 'china', 35, 53),
  documentPreset('cn-3-inch', 'documentPhoto.preset.threeInch', 'china', 55, 84),
  documentPreset('cn-id-card', 'documentPhoto.preset.idCard', 'china', 26, 32, 350),
  documentPreset('cn-driver-license', 'documentPhoto.preset.driverLicense', 'china', 22, 32),
  documentPreset('cn-passport', 'documentPhoto.preset.passport', 'china', 33, 48),
  documentPreset('cn-social-security', 'documentPhoto.preset.socialSecurity', 'china', 26, 32, 350),
  documentPreset('passport-icao', 'documentPhoto.preset.icao', 'passport', 35, 45),
  documentPreset(
    'passport-us',
    'documentPhoto.preset.usPassportVisa',
    'passport',
    50.8,
    50.8,
    300,
    'https://travel.state.gov/content/travel/en/passports/how-apply/photos.html',
  ),
  documentPreset(
    'passport-canada',
    'documentPhoto.preset.canadaPassport',
    'passport',
    50,
    70,
    300,
    'https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html',
  ),
  documentPreset('print-2-5-inch', 'documentPhoto.preset.printTwoPointFive', 'print', 63.5, 88.9),
  documentPreset('print-3-inch', 'documentPhoto.preset.printThree', 'print', 76.2, 101.6),
  documentPreset('print-3-inch-id', 'documentPhoto.preset.threeInchId', 'print', 55, 84),
]

/**
 * Square avatar upload sizes for social and creator profiles.
 *
 * Platforms display avatars in circles or rounded squares and typically downscale
 * large uploads, so these are common recommended *upload* sizes rather than a
 * guarantee about on-page display pixels.
 */
function avatarPreset(
  id: string,
  group: 'social' | 'creator' | 'developer',
  size: number,
  sourceUrl?: string,
): AvatarPreset {
  return {
    id,
    nameKey: `socialAvatar.preset.${id}`,
    group,
    kind: 'avatar',
    width: size,
    height: size,
    ...(sourceUrl ? { sourceUrl } : {}),
  }
}

export const avatarPresets: AvatarPreset[] = [
  avatarPreset('instagram', 'social', 320),
  avatarPreset('instagram-hd', 'social', 1080),
  avatarPreset('facebook', 'social', 720),
  avatarPreset('x', 'social', 400),
  avatarPreset('linkedin', 'social', 400),
  avatarPreset('youtube', 'social', 800),
  avatarPreset('tiktok', 'social', 200),
  avatarPreset('whatsapp', 'social', 640),
  avatarPreset('telegram', 'social', 512),
  avatarPreset('discord', 'creator', 128),
  avatarPreset('pinterest', 'social', 165),
  avatarPreset('reddit', 'social', 256),
  avatarPreset('snapchat', 'social', 320),
  avatarPreset('threads', 'social', 320),
  avatarPreset('wechat', 'social', 640),
  avatarPreset('weibo', 'social', 640),
  avatarPreset('douyin', 'creator', 512),
  avatarPreset('bilibili', 'creator', 512),
  avatarPreset('github', 'developer', 500),
  avatarPreset('twitch', 'creator', 256),
  avatarPreset('bluesky', 'social', 1000),
  avatarPreset('spotify', 'creator', 640),
]

export function presetsForKind(kind: FitKind): FitPreset[] {
  return kind === 'document' ? documentPresets : avatarPresets
}

export function findPreset(kind: FitKind, id: string | undefined): FitPreset | undefined {
  if (!id) return undefined
  return presetsForKind(kind).find((preset) => preset.id === id)
}

export const DEFAULT_PRESET_IDS: Record<FitKind, string> = {
  document: 'cn-1-inch',
  avatar: 'instagram',
}
