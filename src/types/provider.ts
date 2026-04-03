import { EvaluationError } from "../utils/error.js";

export enum ProviderName {
  CLAUDE = 'claude',
  OPENAI = 'openai',
  GEMINI = 'gemini',
}

const PROVIDER_MODELS = {
  [ProviderName.CLAUDE]: [
    'claude-3-5-sonnet-20241022',
    'claude-3-opus-20250219',
    'claude-3-sonnet-20240229',
    'claude-3-haiku-20240307',
  ],
  [ProviderName.OPENAI]: [
    'gpt-4-turbo',
    'gpt-4',
    'gpt-3.5-turbo',
    'gpt-4o-mini'
  ],
  [ProviderName.GEMINI]: [
    'gemini-2.0-flash',
    'gemini-1.5-pro',
    'gemini-1.5-flash',
    'gemini-pro',
  ]
} as const;


export type ClaudeModel = typeof PROVIDER_MODELS[ProviderName.CLAUDE][number];
export type OpenAIModel = typeof PROVIDER_MODELS[ProviderName.OPENAI][number];
export type GeminiModel = typeof PROVIDER_MODELS[ProviderName.GEMINI][number];

export type ModelIdentifier =
  | ClaudeModel
  | OpenAIModel
  | GeminiModel


export interface BaseProviderConfig {
  readonly provider: ProviderName;
  readonly model: ModelIdentifier;
  readonly apiKey: string;
}

export interface ClaudeProviderConfig extends BaseProviderConfig {
  readonly provider: ProviderName.CLAUDE;
  readonly model: ClaudeModel;
}

export interface OpenAIProviderConfig extends BaseProviderConfig {
  readonly provider: ProviderName.OPENAI;
  readonly model: OpenAIModel;
}

export interface GeminiProviderConfig extends BaseProviderConfig {
  readonly provider: ProviderName.GEMINI;
  readonly model: GeminiModel;
}

export type ProviderConfig =
  | ClaudeProviderConfig
  | OpenAIProviderConfig
  | GeminiProviderConfig


export function parseProviderConfig(config: unknown): ProviderConfig {
  if (typeof config !== 'object' || config === null) {
    throw new EvaluationError('Provider config must be an object');
  }

  const c = config as Record<string, unknown>;

  if (typeof c.provider !== 'string') {
    throw new EvaluationError('Missing provider');
  }

  if (!Object.values(ProviderName).includes(c.provider as ProviderName)) {
    throw new EvaluationError(`Invalid provider: ${c.provider}`);
  }

  if (typeof c.model !== 'string') {
    throw new EvaluationError('Missing model');
  }

  if (typeof c.apiKey !== 'string') {
    throw new EvaluationError('Missing apiKey');
  }

  const provider = c.provider as ProviderName;

  const allowedModels = PROVIDER_MODELS[provider] as readonly string[];

  if (!allowedModels.includes(c.model)) {
    throw new EvaluationError(`Invalid model for ${provider}: ${c.model}`);
  }

  return {
    provider,
    model: c.model as ModelIdentifier,
    apiKey: c.apiKey,
  } as ProviderConfig;
}