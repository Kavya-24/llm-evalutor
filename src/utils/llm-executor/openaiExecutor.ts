/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import type { ResponseFormatJSONSchema } from 'openai/resources/shared';
import type {
  ProviderConfig,
  EvaluationConfig,
  Thread,
  EvaluationResult,
  EvaluationOutputFormat,
} from "../../types/index.js";
import { ProviderName } from "../../types/provider.js";
import { EvaluationError } from "../error.js";
import { prepareMessagesContentPrompt } from '../../types/thread.js';
import AbstractExecutor from './abstractExecutor.js';
import { Logger } from '../logger.js';


const logger = new Logger('OpenAIExecutor');

class OpenAIExecutor extends AbstractExecutor {
  private readonly providerConfig: ProviderConfig;
  private readonly client: OpenAI;

  public constructor(provider: ProviderConfig) {
    super(provider);
    if (provider.provider !== ProviderName.OPENAI) {
      throw new EvaluationError('OpenAIExecutor requires OpenAI provider config');
    }

    this.providerConfig = provider;
    this.client = new OpenAI({ apiKey: provider.apiKey });
  }

  public async judgeSingle(
    evaluationConfig: EvaluationConfig,
    thread: Thread
  ): Promise<EvaluationResult> {
  
    let output: EvaluationOutputFormat = {
      successful: false,
      failure_reasoning: null,
    };
  
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let usage: any = undefined;
  
    try {
      const inputMessages: ChatCompletionMessageParam[] = [
        {
          role: 'system',
          content: this.buildEvaluationPrompt(evaluationConfig),
        },
        {
          role: 'user',
          content: prepareMessagesContentPrompt(thread.messages),
        },
      ];

      const response = await this.client.chat.completions.create({
        model: this.providerConfig.model,
        messages: inputMessages,
        max_tokens: 1024,
        response_format: {
          type: "json_schema",
          json_schema: this.prepareJSONOutputSchema(evaluationConfig),
        },
      });
  
      usage = response.usage;
  
      const choice = response.choices?.[0];
      const responseText = choice?.message?.content;
  
      if ((responseText == null) || typeof responseText !== "string") {
        throw new EvaluationError("Empty or non-string response from model");
      }
  
      try {
        const parsed = JSON.parse(responseText);
        output = parsed as EvaluationOutputFormat;
      } catch (parseErr) {
        throw new EvaluationError(
          `Invalid JSON returned by model: ${(parseErr as Error).message}`
        );
      }
  
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
  
      logger.error(`Failed to evaluate thread ${thread.id}: ${detail}`);
  
      output = {
        successful: false,
        failure_reasoning: detail,
      };
    }
  
    const cachedTokens =
      usage?.prompt_tokens_details?.cached_tokens ?? 0;
  
    return {
      thread_id: thread.id,
      output: {
        successful: output.successful ?? false,
        failure_reasoning: output.failure_reasoning ?? null,
      },
      timestamp: new Date().toISOString(),
      provider_used: 'openai',
      model_used: this.providerConfig.model,
      evaluation_cost: {
        promptTokens: usage?.prompt_tokens ?? 0,
        outputTokens: usage?.completion_tokens ?? 0,
        cachedTokens,
        totalTokens:
          usage?.total_tokens ??
          (usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0),
      },
    };
  }

  private buildEvaluationPrompt(
    evaluationConfig: EvaluationConfig
  ): string {
    return `You are an evaluator for LLM conversations. You will be given a sample thread (with user and assistant messages)
${evaluationConfig.system_prompt}

For this conversation, 
${this.prepareTagsPrompt(evaluationConfig)}
${this.prepareQuestionsPrompt(evaluationConfig)}

Output format:
${JSON.stringify(this.prepareJSONOutputSchema(evaluationConfig), null, 2)}
`
  }

  private prepareJSONOutputSchema(
    evaluationConfig: EvaluationConfig,
  ): ResponseFormatJSONSchema['json_schema'] {
    const properties: Record<string, unknown> = {
      successful: {
        type: 'boolean',
      },
      failure_reasoning: {
        type: ['string', 'null'],
      },
    };
    const required: string[] = ['successful'];

    if (evaluationConfig.tags && evaluationConfig.tags.length > 0) {
      properties.tags = {
        type: 'array',
        items: { type: 'string' },
      };
      required.push('tags');
    }

    if (evaluationConfig.queries && evaluationConfig.queries.length > 0) {
      evaluationConfig.queries.forEach((query, idx) => {
        const key = `question_${idx}`;
        properties[key] = {
          type: 'string',
          description: `Answer / Reasoning for query: ${query}`,
        };
        required.push(key);
      });
    }

    return {
      name: 'evaluation_output',
      strict: false,
      schema: {
        type: 'object',
        properties,
        required,
        additionalProperties: false,
      },
    };
  }

  private prepareTagsPrompt(evaluationConfig: EvaluationConfig) : string {
    if (!evaluationConfig.tags || evaluationConfig.tags.length === 0) { return ""; }
    return `Assign appropriate tags chosen from this list: ${evaluationConfig.tags.join(', ')}`;
  }

  private prepareQuestionsPrompt(evaluationConfig: EvaluationConfig): string {
    if (!evaluationConfig.queries || evaluationConfig.queries.length === 0) { return ""; }
    return `Answer each of question_ of the conversations. ${evaluationConfig.queries.map((query, idx) => `question_${idx}: ${query}`).join('\n')}`;
  }
}


export default OpenAIExecutor;