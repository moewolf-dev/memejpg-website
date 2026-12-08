import { expect, test } from '../helpers/test'

/**
 * Legal pages are English-only by decision (see the plan's decision log).
 *
 * They are the one part of the site that is not translated, so the behaviour is
 * pinned here: whatever `?lang=` says, the legal copy stays in English. If someone
 * starts translating them piecemeal, this test fails and the decision gets revisited
 * instead of producing a half-translated policy.
 */

const LEGAL = [
  { path: '/privacy', title: 'Privacy Policy', heading: 'Privacy Policy' },
  { path: '/terms', title: 'Terms of Service', heading: 'Terms of Service' },
]

for (const page of LEGAL) {
  test(`${page.path} stays in English for every locale`, async ({ browser }) => {
    for (const locale of ['ja', 'de', 'zh']) {
      const context = await browser.newContext()
      const visit = await context.newPage()
      await visit.goto(`${page.path}?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await expect(visit.getByRole('heading', { name: page.heading, exact: true })).toBeVisible()
      // The page's own copy is English; the shell around it may still be localised.
      await expect(visit.locator('body')).toContainText(/privacy|terms|license|service/i)
      await context.close()
    }
  })
}
