import type { EvaluationConfig, EvaluationResult, ProviderConfig, Thread } from "../../types/index.js";
import { ProviderName } from "../../types/provider.js";
import { EvaluationError } from "../error.js";
import type AbstractExecutor from "./abstractExecutor.js";
import OpenAIExecutor from "./openaiExecutor.js";

function createExecutor(provider: ProviderConfig): AbstractExecutor {
  switch (provider.provider) {
    case ProviderName.OPENAI:
      return new OpenAIExecutor(provider);
    default:
      throw new EvaluationError(`Unsupported provider: ${provider.provider}`);
  }
}

export async function executeThreads(
  threads: Thread[],
  evaluationConfig: EvaluationConfig,
  providerConfig: ProviderConfig
): Promise<EvaluationResult[]> {

  const executor = createExecutor(providerConfig);

  const results = await Promise.all(
    threads.map(async (thread): Promise<EvaluationResult | null> => {
      try {
        return await executor.judgeSingle(evaluationConfig, thread);
      } catch (err) {
        console.error(`Failed thread ${thread.id}:`, err);
        return null;
      }
    })
  );
  return results.filter((r): r is EvaluationResult => r !== null);
}