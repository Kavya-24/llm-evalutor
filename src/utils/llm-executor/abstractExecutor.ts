import type { EvaluationConfig, Thread, EvaluationResult } from "../../types/index.js";
import type { ProviderConfig } from "../../types/provider.js";

abstract class AbstractExecutor {
  public constructor(protected readonly provider: ProviderConfig) {}

  public abstract judgeSingle(
    evaluationConfig: EvaluationConfig,
    thread: Thread,
  ): Promise<EvaluationResult>;
}

export default AbstractExecutor;