import { describe, expect, it } from 'vitest'

import {
  isImageToolkitB24Enabled,
  isImageToolkitB25Enabled,
  isImageToolkitB26Enabled,
  isImageToolkitB27Enabled,
  isImageToolkitB28Enabled,
  isImageToolkitB29Enabled,
  isImageToolkitB30Enabled,
  isImageToolkitB31Enabled,
  isImageToolkitB32Enabled,
  isImageToolkitB33Enabled,
  isImageToolkitB34Enabled,
  isImageToolkitB35Enabled,
  isImageToolkitB36Enabled,
  isImageToolkitB37Enabled,
  isCollageEnabled,
  isImageToolkitB2Enabled,
  isImageToolkitB3Enabled,
  isImageToolkitB4Enabled,
  isImageToolkitB5Enabled,
  isImageToolkitB6Enabled,
  isImageToolkitB7Enabled,
  isImageToolkitB8Enabled,
  isImageToolkitB9Enabled,
  isImageToolkitB10Enabled,
  isImageToolkitB11Enabled,
  isImageToolkitB12Enabled,
  isImageToolkitB13Enabled,
  isImageToolkitB14Enabled,
  isImageToolkitB15Enabled,
  isImageToolkitB16Enabled,
  isImageToolkitB17Enabled,
  isImageToolkitB18Enabled,
  isImageToolkitB19Enabled,
  isImageToolkitB20Enabled,
  isImageToolkitB21Enabled,
  isImageToolkitB22Enabled,
  isImageToolkitB23Enabled,
  isImageToolkitEnabled,
} from '../../src/config/features'

describe('isCollageEnabled', () => {
  it('is enabled by default', () => {
    expect(isCollageEnabled({})).toBe(true)
    expect(isCollageEnabled({ VITE_COLLAGE_ENABLED: '' })).toBe(true)
  })

  it('accepts explicit on values', () => {
    for (const value of ['true', '1', 'on', 'TRUE', ' yes ']) {
      expect(isCollageEnabled({ VITE_COLLAGE_ENABLED: value }), value).toBe(true)
    }
  })

  it('disables on explicit off values', () => {
    for (const value of ['false', '0', 'off', 'FALSE']) {
      expect(isCollageEnabled({ VITE_COLLAGE_ENABLED: value }), value).toBe(false)
    }
  })

  it('keeps the tool on for unrecognised values', () => {
    expect(isCollageEnabled({ VITE_COLLAGE_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitEnabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitEnabled({})).toBe(true)
    expect(isImageToolkitEnabled({ VITE_IMAGE_TOOLKIT_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitEnabled({ VITE_IMAGE_TOOLKIT_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitEnabled({ VITE_IMAGE_TOOLKIT_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB2Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB2Enabled({})).toBe(true)
    expect(isImageToolkitB2Enabled({ VITE_IMAGE_TOOLKIT_B2_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB2Enabled({ VITE_IMAGE_TOOLKIT_B2_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB2Enabled({ VITE_IMAGE_TOOLKIT_B2_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB3Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB3Enabled({})).toBe(true)
    expect(isImageToolkitB3Enabled({ VITE_IMAGE_TOOLKIT_B3_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB3Enabled({ VITE_IMAGE_TOOLKIT_B3_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB3Enabled({ VITE_IMAGE_TOOLKIT_B3_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB4Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB4Enabled({})).toBe(true)
    expect(isImageToolkitB4Enabled({ VITE_IMAGE_TOOLKIT_B4_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB4Enabled({ VITE_IMAGE_TOOLKIT_B4_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB4Enabled({ VITE_IMAGE_TOOLKIT_B4_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB5Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB5Enabled({})).toBe(true)
    expect(isImageToolkitB5Enabled({ VITE_IMAGE_TOOLKIT_B5_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB5Enabled({ VITE_IMAGE_TOOLKIT_B5_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB5Enabled({ VITE_IMAGE_TOOLKIT_B5_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB6Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB6Enabled({})).toBe(true)
    expect(isImageToolkitB6Enabled({ VITE_IMAGE_TOOLKIT_B6_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB6Enabled({ VITE_IMAGE_TOOLKIT_B6_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB6Enabled({ VITE_IMAGE_TOOLKIT_B6_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB7Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB7Enabled({})).toBe(true)
    expect(isImageToolkitB7Enabled({ VITE_IMAGE_TOOLKIT_B7_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB7Enabled({ VITE_IMAGE_TOOLKIT_B7_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB7Enabled({ VITE_IMAGE_TOOLKIT_B7_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB8Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB8Enabled({})).toBe(true)
    expect(isImageToolkitB8Enabled({ VITE_IMAGE_TOOLKIT_B8_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB8Enabled({ VITE_IMAGE_TOOLKIT_B8_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB8Enabled({ VITE_IMAGE_TOOLKIT_B8_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB9Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB9Enabled({})).toBe(true)
    expect(isImageToolkitB9Enabled({ VITE_IMAGE_TOOLKIT_B9_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB9Enabled({ VITE_IMAGE_TOOLKIT_B9_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB9Enabled({ VITE_IMAGE_TOOLKIT_B9_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB10Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB10Enabled({})).toBe(true)
    expect(isImageToolkitB10Enabled({ VITE_IMAGE_TOOLKIT_B10_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB10Enabled({ VITE_IMAGE_TOOLKIT_B10_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB10Enabled({ VITE_IMAGE_TOOLKIT_B10_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB11Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB11Enabled({})).toBe(true)
    expect(isImageToolkitB11Enabled({ VITE_IMAGE_TOOLKIT_B11_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB11Enabled({ VITE_IMAGE_TOOLKIT_B11_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB11Enabled({ VITE_IMAGE_TOOLKIT_B11_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB12Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB12Enabled({})).toBe(true)
    expect(isImageToolkitB12Enabled({ VITE_IMAGE_TOOLKIT_B12_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB12Enabled({ VITE_IMAGE_TOOLKIT_B12_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB12Enabled({ VITE_IMAGE_TOOLKIT_B12_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB13Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB13Enabled({})).toBe(true)
    expect(isImageToolkitB13Enabled({ VITE_IMAGE_TOOLKIT_B13_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB13Enabled({ VITE_IMAGE_TOOLKIT_B13_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB13Enabled({ VITE_IMAGE_TOOLKIT_B13_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB14Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB14Enabled({})).toBe(true)
    expect(isImageToolkitB14Enabled({ VITE_IMAGE_TOOLKIT_B14_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB14Enabled({ VITE_IMAGE_TOOLKIT_B14_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB14Enabled({ VITE_IMAGE_TOOLKIT_B14_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB15Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB15Enabled({})).toBe(true)
    expect(isImageToolkitB15Enabled({ VITE_IMAGE_TOOLKIT_B15_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB15Enabled({ VITE_IMAGE_TOOLKIT_B15_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB15Enabled({ VITE_IMAGE_TOOLKIT_B15_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB16Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB16Enabled({})).toBe(true)
    expect(isImageToolkitB16Enabled({ VITE_IMAGE_TOOLKIT_B16_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB16Enabled({ VITE_IMAGE_TOOLKIT_B16_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB16Enabled({ VITE_IMAGE_TOOLKIT_B16_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB17Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB17Enabled({})).toBe(true)
    expect(isImageToolkitB17Enabled({ VITE_IMAGE_TOOLKIT_B17_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB17Enabled({ VITE_IMAGE_TOOLKIT_B17_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB17Enabled({ VITE_IMAGE_TOOLKIT_B17_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB18Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB18Enabled({})).toBe(true)
    expect(isImageToolkitB18Enabled({ VITE_IMAGE_TOOLKIT_B18_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB18Enabled({ VITE_IMAGE_TOOLKIT_B18_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB18Enabled({ VITE_IMAGE_TOOLKIT_B18_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB19Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB19Enabled({})).toBe(true)
    expect(isImageToolkitB19Enabled({ VITE_IMAGE_TOOLKIT_B19_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB19Enabled({ VITE_IMAGE_TOOLKIT_B19_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB19Enabled({ VITE_IMAGE_TOOLKIT_B19_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB20Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB20Enabled({})).toBe(true)
    expect(isImageToolkitB20Enabled({ VITE_IMAGE_TOOLKIT_B20_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB20Enabled({ VITE_IMAGE_TOOLKIT_B20_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB20Enabled({ VITE_IMAGE_TOOLKIT_B20_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB21Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB21Enabled({})).toBe(true)
    expect(isImageToolkitB21Enabled({ VITE_IMAGE_TOOLKIT_B21_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB21Enabled({ VITE_IMAGE_TOOLKIT_B21_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB21Enabled({ VITE_IMAGE_TOOLKIT_B21_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB22Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB22Enabled({})).toBe(true)
    expect(isImageToolkitB22Enabled({ VITE_IMAGE_TOOLKIT_B22_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB22Enabled({ VITE_IMAGE_TOOLKIT_B22_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB22Enabled({ VITE_IMAGE_TOOLKIT_B22_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB23Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB23Enabled({})).toBe(true)
    expect(isImageToolkitB23Enabled({ VITE_IMAGE_TOOLKIT_B23_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB23Enabled({ VITE_IMAGE_TOOLKIT_B23_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB23Enabled({ VITE_IMAGE_TOOLKIT_B23_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB24Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB24Enabled({})).toBe(true)
    expect(isImageToolkitB24Enabled({ VITE_IMAGE_TOOLKIT_B24_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB24Enabled({ VITE_IMAGE_TOOLKIT_B24_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB24Enabled({ VITE_IMAGE_TOOLKIT_B24_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB25Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB25Enabled({})).toBe(true)
    expect(isImageToolkitB25Enabled({ VITE_IMAGE_TOOLKIT_B25_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB25Enabled({ VITE_IMAGE_TOOLKIT_B25_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB25Enabled({ VITE_IMAGE_TOOLKIT_B25_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB26Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB26Enabled({})).toBe(true)
    expect(isImageToolkitB26Enabled({ VITE_IMAGE_TOOLKIT_B26_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB26Enabled({ VITE_IMAGE_TOOLKIT_B26_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB26Enabled({ VITE_IMAGE_TOOLKIT_B26_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB27Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB27Enabled({})).toBe(true)
    expect(isImageToolkitB27Enabled({ VITE_IMAGE_TOOLKIT_B27_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB27Enabled({ VITE_IMAGE_TOOLKIT_B27_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB27Enabled({ VITE_IMAGE_TOOLKIT_B27_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB28Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB28Enabled({})).toBe(true)
    expect(isImageToolkitB28Enabled({ VITE_IMAGE_TOOLKIT_B28_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB28Enabled({ VITE_IMAGE_TOOLKIT_B28_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB28Enabled({ VITE_IMAGE_TOOLKIT_B28_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB29Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB29Enabled({})).toBe(true)
    expect(isImageToolkitB29Enabled({ VITE_IMAGE_TOOLKIT_B29_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB29Enabled({ VITE_IMAGE_TOOLKIT_B29_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB29Enabled({ VITE_IMAGE_TOOLKIT_B29_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB30Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB30Enabled({})).toBe(true)
    expect(isImageToolkitB30Enabled({ VITE_IMAGE_TOOLKIT_B30_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB30Enabled({ VITE_IMAGE_TOOLKIT_B30_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB30Enabled({ VITE_IMAGE_TOOLKIT_B30_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB31Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB31Enabled({})).toBe(true)
    expect(isImageToolkitB31Enabled({ VITE_IMAGE_TOOLKIT_B31_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB31Enabled({ VITE_IMAGE_TOOLKIT_B31_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB31Enabled({ VITE_IMAGE_TOOLKIT_B31_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB32Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB32Enabled({})).toBe(true)
    expect(isImageToolkitB32Enabled({ VITE_IMAGE_TOOLKIT_B32_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB32Enabled({ VITE_IMAGE_TOOLKIT_B32_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB32Enabled({ VITE_IMAGE_TOOLKIT_B32_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB33Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB33Enabled({})).toBe(true)
    expect(isImageToolkitB33Enabled({ VITE_IMAGE_TOOLKIT_B33_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB33Enabled({ VITE_IMAGE_TOOLKIT_B33_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB33Enabled({ VITE_IMAGE_TOOLKIT_B33_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB35Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB35Enabled({})).toBe(true)
    expect(isImageToolkitB35Enabled({ VITE_IMAGE_TOOLKIT_B35_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB35Enabled({ VITE_IMAGE_TOOLKIT_B35_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB35Enabled({ VITE_IMAGE_TOOLKIT_B35_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB36Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB36Enabled({})).toBe(true)
    expect(isImageToolkitB36Enabled({ VITE_IMAGE_TOOLKIT_B36_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB36Enabled({ VITE_IMAGE_TOOLKIT_B36_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB36Enabled({ VITE_IMAGE_TOOLKIT_B36_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB37Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB37Enabled({})).toBe(true)
    expect(isImageToolkitB37Enabled({ VITE_IMAGE_TOOLKIT_B37_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB37Enabled({ VITE_IMAGE_TOOLKIT_B37_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB37Enabled({ VITE_IMAGE_TOOLKIT_B37_ENABLED: 'maybe' })).toBe(true)
  })
})

describe('isImageToolkitB34Enabled', () => {
  it('is enabled by default and has a real off switch', () => {
    expect(isImageToolkitB34Enabled({})).toBe(true)
    expect(isImageToolkitB34Enabled({ VITE_IMAGE_TOOLKIT_B34_ENABLED: 'off' })).toBe(false)
    expect(isImageToolkitB34Enabled({ VITE_IMAGE_TOOLKIT_B34_ENABLED: 'false' })).toBe(false)
    expect(isImageToolkitB34Enabled({ VITE_IMAGE_TOOLKIT_B34_ENABLED: 'maybe' })).toBe(true)
  })
})
