import { EvaluationError } from '../utils/error.js';
import type { ProviderConfig } from './provider.js';

export interface EvaluationOutputFormat {
  tags?: readonly string[];
  successful: boolean;
  failure_reasoning?: string | null;
  [key: string]: unknown;
}

export interface EvaluationConfig {
  system_prompt?: string;
  tags?: readonly string[];
  queries?: readonly string[];
}

export interface EvaluationCost {
  readonly promptTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  readonly totalTokens: number;
}

export interface EvaluationResult {
  readonly thread_id: string;
  readonly output: EvaluationOutputFormat;
  readonly timestamp: string;
  readonly provider_used: string;
  readonly model_used: string;
  readonly evaluation_cost: EvaluationCost;
}

export interface EvaluateInput {
  readonly judge_type: 'single' | 'batch';
  readonly threads: readonly { readonly id: string }[];
  readonly provider: ProviderConfig;
  readonly evaluation_config: EvaluationConfig;
  readonly concurrency?: number;
}

export const DEFAULT_SYSTEM_PROMPT =
  'Measure whether the assistant was able to successfully answer the user intent';

export function parseEvaluationConfig(config: unknown): EvaluationConfig {
  if (typeof config !== 'object' || config === null) {
    throw new EvaluationError('Configuration must be an object');
  }

  const c = config as Record<string, unknown>;

  const result: EvaluationConfig = {};

  if (c.system_prompt !== undefined) {
    if (typeof c.system_prompt !== 'string') {
      throw new EvaluationError('System prompt must be a string');
    }
    result.system_prompt = c.system_prompt;
  }

  if (c.tags !== undefined) {
    if (
      !Array.isArray(c.tags) ||
      !c.tags.every((tag): tag is string => typeof tag === 'string')
    ) {
      throw new EvaluationError('Tags must be an array of strings');
    }
    result.tags = c.tags;
  }

  if (c.queries !== undefined) {
    if (
      !Array.isArray(c.queries) ||
      !c.queries.every((q): q is string => typeof q === 'string')
    ) {
      throw new EvaluationError('Queries must be an array of strings');
    }
    result.queries = c.queries;
  }

  return result;
}
