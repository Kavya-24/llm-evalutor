import { EvaluationError } from "../utils/error.js";

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system',
}

export interface Message {
  readonly role: MessageRole;
  readonly content: string;
}

export interface Thread {
  readonly id: string;
  readonly messages: readonly Message[];
}


export function prepareMessagesContentPrompt(messages: readonly Message[]): string {
  return messages.map(message => `${message.role}: ${message.content}`).join('\n');
}

const VALID_MESSAGE_ROLES = new Set<string>(Object.values(MessageRole));




function parseMessage(m: unknown, i: number): Message {
  if (typeof m !== 'object' || m === null) {
    throw new EvaluationError(`messages[${i}] must be an object`);
  }

  const msg = m as Record<string, unknown>;

  if (typeof msg.role !== 'string' || !VALID_MESSAGE_ROLES.has(msg.role)) {
    throw new EvaluationError(`messages[${i}].role is invalid`);
  }

  if (typeof msg.content !== 'string') {
    throw new EvaluationError(`messages[${i}].content must be a string`);
  }

  return {
    role: msg.role as MessageRole,
    content: msg.content,
  };
}

function parseThread(thread: unknown): Thread {
  if (typeof thread !== 'object' || thread === null) {
    throw new EvaluationError('Thread must be an object');
  }

  const t = thread as Record<string, unknown>;

  if (typeof t.id !== 'string') {
    throw new EvaluationError('Thread.id must be a string');
  }

  if (!Array.isArray(t.messages)) {
    throw new EvaluationError('Thread.messages must be an array');
  }

  const messages: Message[] = t.messages.map(parseMessage);

  return {
    id: t.id,
    messages,
  };
}


export function parseThreads(threads: unknown) : Thread[] {
  if (!Array.isArray(threads)) {
    throw new EvaluationError('Threads must be an array');
  }

  return threads.map(parseThread);
}