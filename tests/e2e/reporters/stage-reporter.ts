/**
 * Playwright reporter for long runs (K-26) and a per-project summary (K-24).
 *
 * Why a custom reporter: the default `list` reporter prints one line per finished
 * test, so a 5-minute test looks like a hung run. This one
 *
 * - prints a "still running" line 5 seconds into a test, with the elapsed time;
 * - prints a warning when a test ends slower than the budget;
 * - writes `test-results/summary.json` with per-project counts, so a run can be
 *   summarised without parsing console output;
 * - distinguishes first-time failures, retried-then-passed (flaky) and failures
 *   that persisted through retries.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter'

/** A test that takes longer than this gets a "still running" line. */
export const SLOW_TEST_MS = 5_000
/** And this gets a warning when it finishes. */
export const WARN_TEST_MS = 60_000

interface TestRecord {
  title: string
  project: string
  status: TestResult['status']
  durationMs: number
  retries: number
}

export default class StageReporter implements Reporter {
  private readonly startedAt = Date.now()
  private readonly running = new Map<string, { title: string; timer: NodeJS.Timeout; at: number }>()
  private readonly records: TestRecord[] = []

  onBegin(_config: unknown, suite: { allTests(): TestCase[] }): void {
    const total = suite.allTests().length
    console.log(`\n[stage] run started — ${total} test(s)`)
  }

  onTestBegin(test: TestCase): void {
    const key = this.key(test)
    const timer = setInterval(() => {
      const entry = this.running.get(key)
      if (!entry) return
      const elapsed = ((Date.now() - entry.at) / 1000).toFixed(1)
      // A long test is not a hung test: say so before anyone kills the run.
      console.log(`[stage] still running (${elapsed}s): ${entry.title}`)
    }, SLOW_TEST_MS)

    // Do not keep the process alive for the interval.
    timer.unref?.()
    this.running.set(key, { title: `${test.title} (${test.parent?.project()?.name ?? 'default'})`, timer, at: Date.now() })
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const key = this.key(test)
    const entry = this.running.get(key)
    if (entry) {
      clearInterval(entry.timer)
      this.running.delete(key)
    }

    const durationMs = result.duration
    const project = test.parent?.project()?.name ?? 'default'

    this.records.push({
      title: test.title,
      project,
      status: result.status,
      durationMs,
      retries: result.retry,
    })

    if (durationMs >= WARN_TEST_MS) {
      console.log(`[stage] slow test (${(durationMs / 1000).toFixed(1)}s): ${test.title} [${project}]`)
    }
    if (result.status === 'failed' && result.retry === 0) {
      console.log(`[stage] first failure: ${test.title} [${project}]`)
    }
  }

  onEnd(result: FullResult): void {
    for (const entry of this.running.values()) clearInterval(entry.timer)
    this.running.clear()

    const byProject = new Map<string, { passed: number; failed: number; skipped: number; flaky: number }>()
    for (const record of this.records) {
      const bucket = byProject.get(record.project) ?? { passed: 0, failed: 0, skipped: 0, flaky: 0 }
      if (record.status === 'passed') bucket.passed += 1
      else if (record.status === 'failed' || record.status === 'timedOut') bucket.failed += 1
      else if (record.status === 'skipped') bucket.skipped += 1
      if (record.status === 'passed' && record.retries > 0) bucket.flaky += 1
      byProject.set(record.project, bucket)
    }

    console.log('\n[stage] summary')
    for (const [project, bucket] of [...byProject.entries()].sort()) {
      const flaky = bucket.flaky > 0 ? `, flaky ${bucket.flaky}` : ''
      console.log(
        `[stage]   ${project.padEnd(16)} passed ${bucket.passed}, failed ${bucket.failed}, skipped ${bucket.skipped}${flaky}`,
      )
    }

    const slowest = [...this.records].sort((a, b) => b.durationMs - a.durationMs).slice(0, 5)
    if (slowest.length > 0) {
      console.log('[stage] slowest tests')
      for (const record of slowest) {
        console.log(`[stage]   ${(record.durationMs / 1000).toFixed(1)}s  ${record.title} [${record.project}]`)
      }
    }

    const summary = {
      status: result.status,
      durationMs: Date.now() - this.startedAt,
      projects: Object.fromEntries(byProject),
      slowest: slowest.map((record) => ({
        title: record.title,
        project: record.project,
        durationMs: record.durationMs,
      })),
    }

    const outDir = path.resolve('test-results')
    try {
      mkdirSync(outDir, { recursive: true })
      writeFileSync(path.join(outDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`)
      console.log('[stage] wrote test-results/summary.json')
    } catch {
      // Reporting must never fail a run.
    }
  }

  private key(test: TestCase): string {
    return `${test.parent?.project()?.name ?? 'default'}::${test.titlePath().join(' > ')}`
  }
}
