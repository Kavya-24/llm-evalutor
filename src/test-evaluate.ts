import fs from 'fs';
import path from 'path';
import { evaluate } from './evaluate.js';
import { type ProviderConfig, ProviderName, type EvaluateInput, type EvaluationResult, type Thread } from './types/index.js';
import * as dotenv from 'dotenv';
dotenv.config();


async function runEvaluation() {
  const threadsPath = path.resolve('./sample-threads.json');
  const threads = JSON.parse(fs.readFileSync(threadsPath, 'utf-8')) as Thread[];
  const apiKey = process.env.OPENAI_API_KEY ?? ''

  const provider = {
    provider: ProviderName.OPENAI,
    model: 'gpt-4o-mini',
    apiKey: apiKey,
  } as const satisfies ProviderConfig;

  const evaluationConfig = {
    system_prompt: 'You are evaluating whether the assistant successfully answered the user\'s question. Return JSON with: { successful: boolean, failure_reasoning?: string, tags?: string[] }',
    tags: ['accuracy', 'completeness', 'clarity']
  };

  const evaluateInput: EvaluateInput = {
    judge_type: 'single',
    threads,
    provider,
    evaluation_config: evaluationConfig,
    concurrency: 3,
  };

  console.log('Starting evaluation...');
  console.log(`Evaluating ${threads.length} threads\n`);

  try {
    const results: EvaluationResult[] = await evaluate(evaluateInput);

    // Save results to file
    const resultsPath = path.resolve('./evaluation-results.json');
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    console.log(`\n✓ Evaluation complete! Results saved to: ${resultsPath}`);

    // Print summary
    const successful = results.filter(r => r.output.successful).length;
    const failed = results.length - successful;
    console.log(`\nSummary:`);
    console.log(`  Total: ${results.length}`);
    console.log(`  Successful: ${successful}`);
    console.log(`  Failed: ${failed}`);
    console.log(`  Success Rate: ${((successful / results.length) * 100).toFixed(1)}%`);

    // Print cost summary
    const totalTokens = results.reduce((sum, r) => sum + r.evaluation_cost.totalTokens, 0);
    const totalPromptTokens = results.reduce((sum, r) => sum + r.evaluation_cost.promptTokens, 0);
    const totalOutputTokens = results.reduce((sum, r) => sum + r.evaluation_cost.outputTokens, 0);
    console.log(`\nToken Usage:`);
    console.log(`  Prompt Tokens: ${totalPromptTokens}`);
    console.log(`  Output Tokens: ${totalOutputTokens}`);
    console.log(`  Total Tokens: ${totalTokens}`);

    return results;
  } catch (error) {
    console.error('Evaluation failed:', error);
    process.exit(1);
  }
}



await runEvaluation()