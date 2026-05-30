import {
  BedrockRuntimeClient,
  ConverseCommand,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { NovaProResponse } from './types';

const REGION = 'ap-southeast-2';
const NOVA_PRO_MODEL_ID = process.env.NOVA_PRO_MODEL_ID || 'amazon.nova-pro-v1:0';
const TITAN_EMBED_MODEL_ID = process.env.TITAN_EMBED_MODEL_ID || 'amazon.titan-embed-text-v2:0';

const client = new BedrockRuntimeClient({ region: REGION });

const ANALYSIS_PROMPT = `Analyze this video and return a JSON object with the following structure:

{
  "summary": "A comprehensive summary of the video content (200 words max)",
  "key_concepts": [
    {
      "concept": "Name of the concept",
      "definition": "Clear definition suitable for a glossary",
      "timestamp": "HH:MM:SS when the concept is introduced"
    }
  ],
  "action_items": [
    {
      "item": "A concrete, actionable task identified in the video",
      "timestamp": "HH:MM:SS when the action item is mentioned"
    }
  ],
  "segments": [
    {
      "start_time": "HH:MM:SS",
      "end_time": "HH:MM:SS",
      "topic": "Topic title for this segment",
      "visual_description": "Specific description of what is shown visually in this segment"
    }
  ]
}

Rules:
- Timestamps must be accurate to within 5 seconds
- Segments should be 2-5 minutes in length
- Key concepts should be suitable for a glossary
- Action items must be concrete and actionable
- Visual descriptions must be specific about what is shown on screen

Return ONLY valid JSON, no markdown or explanation`;

export async function analyzeVideoWithNovaPro(s3Uri: string): Promise<NovaProResponse> {
  const response = await client.send(
    new ConverseCommand({
      modelId: NOVA_PRO_MODEL_ID,
      messages: [
        {
          role: 'user',
          content: [
            {
              video: {
                format: 'mp4',
                source: {
                  s3Location: {
                    uri: s3Uri,
                  },
                },
              },
            },
            {
              text: ANALYSIS_PROMPT,
            },
          ],
        },
      ],
      inferenceConfig: {
        temperature: 0.1,
        maxTokens: 4096,
      },
    })
  );

  const outputContent = response.output?.message?.content;
  if (!outputContent || outputContent.length === 0) {
    throw new Error('No response content from Nova Pro');
  }

  const textBlock = outputContent.find((block) => 'text' in block);
  if (!textBlock || !('text' in textBlock)) {
    throw new Error('No text content in Nova Pro response');
  }

  let jsonText = textBlock.text!;

  // Strip markdown code fences if present
  const fenceMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    jsonText = fenceMatch[1].trim();
  }

  return JSON.parse(jsonText) as NovaProResponse;
}

export async function generateTextEmbedding(text: string): Promise<number[]> {
  const response = await client.send(
    new InvokeModelCommand({
      modelId: TITAN_EMBED_MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        inputText: text,
        dimensions: 1024,
        normalize: true,
      }),
    })
  );

  const responseBody = JSON.parse(new TextDecoder().decode(response.body));
  return responseBody.embedding;
}
