import OpenAI from 'openai';

function getOpenAIClient(): OpenAI | null {
  const apiKey = process.env.DASHSCOPE_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL = process.env.DASHSCOPE_BASE_URL || process.env.OPENAI_BASE_URL;
  if (apiKey && apiKey.length > 10) {
    return new OpenAI({ apiKey, baseURL, timeout: 90000, maxRetries: 0 });
  }
  return null;
}

export function getAIModel(): string {
  return process.env.AI_MODEL || process.env.OPENAI_MODEL || 'qwen3.7-plus';
}

export function isAIEnabled(): boolean {
  return !!getOpenAIClient();
}

export async function chatCompletion(systemPrompt: string, userPrompt: string): Promise<string> {
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('AI未配置，请检查 DASHSCOPE_API_KEY 环境变量');
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000);

    // 合并 system + user 为单条 user 消息，避免 qwen3.7-plus 在兼容模式下处理多消息时超时
    const combinedPrompt = `${systemPrompt}\n\n${userPrompt}`;

    const completion = await client.chat.completions.create({
      model: getAIModel(),
      messages: [
        { role: 'user', content: combinedPrompt },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    }, { signal: controller.signal as any });

    clearTimeout(timeoutId);
    const content = completion.choices[0]?.message?.content || '';
    return content;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      throw new Error('AI调用超时(180秒)，请稍后重试');
    }
    throw new Error('AI调用失败: ' + (error.message || error));
  }
}
