import { describe, expect, it } from 'vitest';
import { mutableTitleContext } from './text-completion.js';

describe('mutableTitleContext', () => {
  it('masks credentials in the prompt and user messages sent for titles', () => {
    const context = mutableTitleContext({
      systemPrompt: 'Summarize the conversation.',
      messages: [
        { role: 'user', content: 'AWS 키는 AKIAIOSFODNN7EXAMPLE 입니다', timestamp: 1 },
      ],
    });

    expect(context.messages[0]).toMatchObject({
      role: 'user',
      content: 'AWS 키는 [REDACTED:token] 입니다',
      timestamp: 1,
    });
    expect(context.systemPrompt).toBe('Summarize the conversation.');
  });
});
