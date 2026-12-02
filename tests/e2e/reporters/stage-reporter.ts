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

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter'

import {
  classifyFailure,
  cleanTitle,
  errorCodeIn,
  evidenceDir,
  redact,
  stageForErrorCode,
  type ProblemClass,
} from './classify'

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
  problemClass?: ProblemClass
  reason?: string
  countsAsProductRegression?: boolean
  layout?: string
  taskStage?: string
  errorCode?: string
}

/** Tags a test can declare; everything else is derived (K-23). */
export function testTags(test: TestCase): {
  layout?: string
  preset?: string
  severity?: string
  scope?: string
  taskStage?: string
  errorCode?: string
} {
  const read = (type: string) => test.annotations.find((entry) => entry.type === type)?.description
  return {
    layout: read('layout'),
    preset: read('preset'),
    severity: read('severity'),
    scope: read('scope'),
    taskStage: read('task-stage'),
    errorCode: read('error-code'),
  }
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
    const tags = testTags(test)
    // Declared before the record: the test may have failed, and the code lives in
    // either the assertion message or the annotation captured by the fixture.
    const message = `${result.error?.message ?? ''}\n${tags.errorCode ?? ''}`

    const record: TestRecord = {
      title: test.title,
      project,
      status: result.status,
      durationMs,
      retries: result.retry,
      layout: tags.layout,
      taskStage: stageForErrorCode(errorCodeIn(message) ?? '') ?? tags.taskStage,
    }

    // Push before enriching: a failure while collecting evidence must not hide the
    // test from the summary.
    this.records.push(record)

    if (result.status === 'failed' || result.status === 'timedOut') {
      const classification = classifyFailure({
        message,
        title: test.title,
        annotations: test.annotations,
      })
      record.problemClass = classification.problemClass
      record.reason = classification.reason
      record.countsAsProductRegression = classification.countsAsProductRegression
      try {
        this.stashEvidence(project, classification.problemClass, test, result)
      } catch {
        // Evidence collection must never change the outcome of a run.
      }
    }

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

    const byClass = new Map<string, number>()
    const byLayout = new Map<string, number>()
    const byStage = new Map<string, number>()
    let productFailures = 0
    for (const record of this.records) {
      if (record.problemClass) {
        byClass.set(record.problemClass, (byClass.get(record.problemClass) ?? 0) + 1)
        if (record.countsAsProductRegression) productFailures += 1
      }
      if (record.layout && (record.status === 'failed' || record.status === 'timedOut')) {
        byLayout.set(record.layout, (byLayout.get(record.layout) ?? 0) + 1)
      }
      if (record.taskStage && (record.status === 'failed' || record.status === 'timedOut')) {
        byStage.set(record.taskStage, (byStage.get(record.taskStage) ?? 0) + 1)
      }
    }

    console.log('\n[stage] summary')
    for (const [project, bucket] of [...byProject.entries()].sort()) {
      const flaky = bucket.flaky > 0 ? `, flaky ${bucket.flaky}` : ''
      console.log(
        `[stage]   ${project.padEnd(16)} passed ${bucket.passed}, failed ${bucket.failed}, skipped ${bucket.skipped}${flaky}`,
      )
    }

    if (byClass.size > 0) {
      console.log(`[stage] failures by class (product regressions: ${productFailures})`)
      for (const [problemClass, count] of [...byClass.entries()].sort()) {
        console.log(`[stage]   ${problemClass.padEnd(24)} ${count}`)
      }
      for (const [layout, count] of [...byLayout.entries()].sort()) {
        console.log(`[stage]   layout ${layout}: ${count}`)
      }
      for (const [stage, count] of [...byStage.entries()].sort()) {
        console.log(`[stage]   stage ${stage}: ${count}`)
      }
    }

    const failed = this.records.filter((record) => record.status === 'failed' || record.status === 'timedOut')
    if (failed.length > 0) {
      console.log('[stage] failed tests')
      for (const record of failed) {
        const where = record.problemClass ? ` [${record.problemClass}]` : ''
        console.log(`[stage]   ${record.project}: ${record.title}${where}`)
      }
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
      failureClasses: Object.fromEntries(byClass),
      productRegressions: productFailures,
      failuresByLayout: Object.fromEntries(byLayout),
      failuresByStage: Object.fromEntries(byStage),
      failed: failed.map((record) => ({
        title: record.title,
        project: record.project,
        problemClass: record.problemClass,
        reason: record.reason,
      })),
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

  /**
   * K-20: copies failure artifacts into
   * `test-results/<project>/<problem-class>/<test-id>/<run-id>/` so evidence can be
   * found by category without reading the console.
   */
  private stashEvidence(project: string, problemClass: ProblemClass, test: TestCase, result: TestResult): void {
    const runId = new Date(this.startedAt).toISOString().replace(/[:.]/g, '-')
    const dir = evidenceDir(project, problemClass, cleanTitle(test.titlePath()), runId)

    try {
      mkdirSync(dir, { recursive: true })
      for (const attachment of result.attachments) {
        if (!attachment.path) continue
        copyFileSync(attachment.path, path.join(dir, path.basename(attachment.path)))
      }
      writeFileSync(
        path.join(dir, 'failure.json'),
        `${JSON.stringify(
          {
            title: cleanTitle(test.titlePath()),
            project,
            problemClass,
            reason: classifyFailure({ message: result.error?.message, title: test.title, annotations: test.annotations }).reason,
            error: redact(result.error?.message ?? '').slice(0, 2000),
            retry: result.retry,
            durationMs: result.duration,
            tags: testTags(test),
          },
          null,
          2,
        )}\n`,
      )
    } catch {
      // Evidence collection must never fail the run.
    }
  }

  private key(test: TestCase): string {
    return `${test.parent?.project()?.name ?? 'default'}::${test.titlePath().join(' > ')}`
  }
}
