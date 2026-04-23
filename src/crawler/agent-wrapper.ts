import { AndroidAgent } from '@midscene/android';
import { retry, RetryOptions, sleep } from '../utils/retry';
import { logger } from '../utils/logger';

/**
 * Default retry options for agent operations
 */
const DEFAULT_AGENT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  delayMs: 2000,
  exponentialBackoff: true,
  maxDelayMs: 10000,
};

/**
 * Retryable agent operation wrapper
 */
export class RetryableAgent {
  private agent: AndroidAgent;
  private retryOptions: RetryOptions;

  constructor(agent: AndroidAgent, retryOptions?: Partial<RetryOptions>) {
    this.agent = agent;
    this.retryOptions = { ...DEFAULT_AGENT_RETRY_OPTIONS, ...retryOptions };
  }

  /**
   * Retryable aiTap - click on element
   */
  async aiTap(prompt: string): Promise<void> {
    logger.debug(`aiTap: ${prompt}`);
    await retry(
      async () => this.agent.aiTap(prompt),
      this.retryOptions
    );
  }

  /**
   * Retryable aiInput - input text
   */
  async aiInput(prompt: string, params: { value: string }): Promise<void> {
    logger.debug(`aiInput: ${prompt} -> "${params.value}"`);
    await retry(
      async () => this.agent.aiInput(prompt, params),
      this.retryOptions
    );
  }

  /**
   * Retryable aiAct - perform action
   */
  async aiAct(prompt: string): Promise<void> {
    logger.debug(`aiAct: ${prompt}`);
    await retry(
      async () => this.agent.aiAct(prompt),
      this.retryOptions
    );
  }

  /**
   * Retryable aiString - extract string value
   */
  async aiString(prompt: string): Promise<string> {
    logger.debug(`aiString: ${prompt}`);
    return await retry(
      async () => this.agent.aiString(prompt),
      this.retryOptions
    );
  }

  /**
   * Retryable aiBoolean - check boolean condition
   */
  async aiBoolean(prompt: string): Promise<boolean> {
    logger.debug(`aiBoolean: ${prompt}`);
    return await retry(
      async () => this.agent.aiBoolean(prompt),
      this.retryOptions
    );
  }

  /**
   * Retryable aiQuery - query structured data
   */
  async aiQuery<T>(prompt: string): Promise<T> {
    logger.debug(`aiQuery: ${prompt}`);
    return await retry(
      async () => this.agent.aiQuery<T>(prompt),
      this.retryOptions
    );
  }

  /**
   * Retryable aiScroll - scroll in direction
   */
  async aiScroll(
    target: string,
    options?: {
      scrollType?: 'singleAction' | 'scrollToBottom' | 'scrollToTop' | 'scrollToRight' | 'scrollToLeft' | 'once' | 'untilBottom' | 'untilTop' | 'untilRight' | 'untilLeft';
      direction?: 'up' | 'down' | 'left' | 'right';
      distance?: number | null;
    }
  ): Promise<void> {
    logger.debug(`aiScroll: ${target}`, options);
    await retry(
      async () => this.agent.aiScroll(target, options || {}),
      this.retryOptions
    );
  }

  /**
   * Retryable back - go back
   */
  async back(): Promise<void> {
    logger.debug('back');
    await retry(
      async () => this.agent.back(),
      this.retryOptions
    );
  }

  /**
   * Retryable launch - launch app
   */
  async launch(packageName: string): Promise<void> {
    logger.debug(`launch: ${packageName}`);
    await retry(
      async () => this.agent.launch(packageName),
      { ...this.retryOptions, maxAttempts: 5 }
    );
  }

  /**
   * Retryable terminate - terminate app
   */
  async terminate(packageName: string): Promise<void> {
    logger.debug(`terminate: ${packageName}`);
    await retry(
      async () => this.agent.terminate(packageName),
      this.retryOptions
    );
  }

  /**
   * Run adb shell command (no retry for adb commands)
   */
  async runAdbShell(command: string): Promise<string> {
    return await this.agent.runAdbShell(command);
  }

  /**
   * Get underlying agent for special operations
   */
  getRawAgent(): AndroidAgent {
    return this.agent;
  }
}

/**
 * Create retryable agent wrapper
 */
export function createRetryableAgent(
  agent: AndroidAgent,
  retryOptions?: Partial<RetryOptions>
): RetryableAgent {
  return new RetryableAgent(agent, retryOptions);
}

/**
 * Retryable operation with custom prompt and fallback
 */
export async function retryableOperation<T>(
  agent: AndroidAgent,
  operation: string,
  fn: () => Promise<T>,
  options?: Partial<RetryOptions>
): Promise<T | null> {
  const retryOpts = { ...DEFAULT_AGENT_RETRY_OPTIONS, ...options };

  try {
    return await retry(fn, retryOpts);
  } catch (error) {
    logger.warn(`${operation} 失败`, { error: String(error) });
    return null;
  }
}

/**
 * Safe aiBoolean - returns false on failure instead of throwing
 */
export async function safeAiBoolean(
  agent: AndroidAgent,
  prompt: string,
  options?: Partial<RetryOptions>
): Promise<boolean> {
  try {
    const retryOpts = { ...DEFAULT_AGENT_RETRY_OPTIONS, ...options };
    return await retry(
      async () => agent.aiBoolean(prompt),
      retryOpts
    );
  } catch {
    logger.warn(`aiBoolean 失败，返回 false: ${prompt}`);
    return false;
  }
}

/**
 * Safe aiString - returns empty string on failure
 */
export async function safeAiString(
  agent: AndroidAgent,
  prompt: string,
  options?: Partial<RetryOptions>
): Promise<string> {
  try {
    const retryOpts = { ...DEFAULT_AGENT_RETRY_OPTIONS, ...options };
    return await retry(
      async () => agent.aiString(prompt),
      retryOpts
    );
  } catch {
    logger.warn(`aiString 失败，返回空: ${prompt}`);
    return '';
  }
}

export { sleep };