import OpenAI from 'openai';
import { logger } from '../utils/logger';

function getOpenAIClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL;
  if (apiKey && apiKey.length > 10) {
    return new OpenAI({ apiKey, baseURL });
  }
  return null;
}

export function getAIModel(): string {
  return process.env.OPENAI_MODEL || 'qwen3.7-plus';
}

export function isAIEnabled(): boolean {
  return !!getOpenAIClient();
}

export async function chatCompletion(systemPrompt: string, userPrompt: string): Promise<string> {
  const client = getOpenAIClient();
  if (!client) {
    throw new Error('AI未配置，请检查 OPENAI_API_KEY 环境变量');
  }

  try {
    const completion = await client.chat.completions.create({
      model: getAIModel(),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content || '';
    logger.info(`AI调用成功，消耗token: ${completion.usage?.total_tokens || 'unknown'}`);
    return content;
  } catch (error: any) {
    logger.error('AI调用失败:', error.message || error);
    throw error;
  }
}
