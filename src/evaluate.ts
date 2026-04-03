import { generateHtmlReport } from './report-generator.js';
import { parseEvaluationConfig } from './types/evaluation.js';
import type { EvaluateInput, EvaluationResult } from './types/index.js';
import { parseProviderConfig } from './types/provider.js';
import { parseThreads } from './types/thread.js';
import { EvaluationError } from './utils/error.js';
import { executeThreads } from './utils/llm-executor/executorFactory.js';
import { Logger } from './utils/logger.js';


const logger = new Logger('evaluate');

export async function evaluate(
  input: EvaluateInput,
): Promise<EvaluationResult[]> {
  try {
    const { threads, providerConfig, evaluationConfig }: ValidatedEvaluationInput = validateEvaluationInput(input);
    logger.info(`Evaluating result for config: ${JSON.stringify(evaluationConfig)}`);
    const evaluationResults = await executeThreads(threads, evaluationConfig, providerConfig);
    generateHtmlReport(evaluationResults, {
      title: 'LLM Evaluation Report',
      outputPath: './evaluation-report.html',
    });
    return evaluationResults
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Error evaluating input: ${message}`);
    throw error;
  }
}


type ValidatedEvaluationInput = {
  threads: ReturnType<typeof parseThreads>;
  providerConfig: ReturnType<typeof parseProviderConfig>;
  evaluationConfig: ReturnType<typeof parseEvaluationConfig>;
};


function validateEvaluationInput(
  input: EvaluateInput
): ValidatedEvaluationInput {
  const evaluationConfig = parseEvaluationConfig(input.evaluation_config);
  const threads = parseThreads(input.threads);
  const providerConfig = parseProviderConfig(input.provider);

  if (input.judge_type === 'batch') {
    throw new EvaluationError('Batch execution not supported yet');
  }

  return {
    threads,
    providerConfig,
    evaluationConfig,
  };
}