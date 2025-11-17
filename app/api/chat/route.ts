import { streamText, convertToModelMessages, tool, jsonSchema, stepCountIs } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { NextRequest } from 'next/server';
import { getSystemPrompt } from '@/lib/prompts';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

async function callMCPTool(toolName: string, args: Record<string, unknown>) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/chat-context`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`MCP tool call failed: ${response.statusText}`);
    }

    const data = await response.json();
    const textContent = data.content?.[0]?.text || JSON.stringify(data);
    
    return textContent;
  } catch (error) {
    console.error(`[MCP API] Error calling tool ${toolName}:`, error);
    return `Error calling tool ${toolName}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export async function POST(req: NextRequest) {
  if (!OPENAI_API_KEY) {
    return new Response('OPENAI_API_KEY not configured', { status: 500 });
  }

  try {
    const body = await req.json();
    const { messages, model = 'gpt-4o' } = body;
    
    // Extract last message content - handle both {content: string} and {parts: [...]} formats
    let lastMsgContent = '';
    const lastMsg = messages?.[messages.length - 1];
    
    if (lastMsg) {
      if ('content' in lastMsg && lastMsg.content) {
        lastMsgContent = String(lastMsg.content);
      } else if ('parts' in lastMsg && Array.isArray(lastMsg.parts)) {
        const textPart = lastMsg.parts.find((p: { type?: string }) => p.type === 'text');
        if (textPart && 'text' in textPart) {
          lastMsgContent = String(textPart.text);
        }
      }
    }

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: 'Messages must be an array' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Get available tools from MCP server
    const toolsResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/chat-context`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        method: 'tools/list',
        params: {},
      }),
    });

    const toolsData = await toolsResponse.json();
    const availableTools = toolsData.tools || [];

    /**
     * Recursively transforms a property schema, preserving all JSON Schema fields.
     * Handles arrays (items), nested objects (properties), and all metadata fields.
     */
    function transformPropertySchema(prop: unknown): Record<string, unknown> {
      // Handle null/undefined
      if (!prop || typeof prop !== 'object') {
        return { type: 'string' };
      }

      const source = prop as Record<string, unknown>;
      const result: Record<string, unknown> = {};

      // Always preserve type (default to string if missing)
      result.type = source.type || 'string';

      // Copy all standard JSON Schema fields
      const fieldsToCopy = [
        'description',
        'enum',
        'format',
        'default',
        'minimum',
        'maximum',
        'exclusiveMinimum',
        'exclusiveMaximum',
        'multipleOf',
        'minLength',
        'maxLength',
        'pattern',
        'minItems',
        'maxItems',
        'uniqueItems',
        'minProperties',
        'maxProperties',
        'const',
        'examples'
      ];

      for (const field of fieldsToCopy) {
        if (source[field] !== undefined) {
          result[field] = source[field];
        }
      }

      // CRITICAL: Handle array items recursively
      if (source.type === 'array' && source.items) {
        result.items = transformPropertySchema(source.items);
      }

      // CRITICAL: Handle nested object properties recursively
      if (source.type === 'object') {
        if (source.properties && typeof source.properties === 'object') {
          const nestedProps: Record<string, unknown> = {};
          for (const [key, nestedProp] of Object.entries(source.properties)) {
            nestedProps[key] = transformPropertySchema(nestedProp);
          }
          result.properties = nestedProps;
        }
        
        // Preserve required array
        if (source.required && Array.isArray(source.required)) {
          result.required = source.required;
        }
        
        // Preserve additionalProperties
        if (source.additionalProperties !== undefined) {
          result.additionalProperties = source.additionalProperties;
        }
      }

      // Handle anyOf, oneOf, allOf (for union types)
      if (source.anyOf && Array.isArray(source.anyOf)) {
        result.anyOf = source.anyOf.map(s => transformPropertySchema(s));
      }
      if (source.oneOf && Array.isArray(source.oneOf)) {
        result.oneOf = source.oneOf.map(s => transformPropertySchema(s));
      }
      if (source.allOf && Array.isArray(source.allOf)) {
        result.allOf = source.allOf.map(s => transformPropertySchema(s));
      }

      return result;
    }

    // Create tool definitions for AI SDK
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const toolsObject: Record<string, any> = {};
    
    for (const toolDef of availableTools) {
      // Get the input schema from MCP tool definition
      const inputSchema = toolDef.inputSchema as { 
        type?: string; 
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        properties?: Record<string, any>; 
        required?: string[] 
      };
      
      // Ensure the root schema has type: "object"
      if (inputSchema.type !== 'object') {
        inputSchema.type = 'object';
      }
      
      // Ensure properties exists and is an object
      const properties = inputSchema.properties || {};
      const required = inputSchema.required || [];
      
      // Build the JSON Schema object directly - ensure type: "object" is explicit
      const schemaProperties: Record<string, unknown> = {};
      
      // Transform properties recursively to preserve all JSON Schema fields
      for (const [key, prop] of Object.entries(properties)) {
        if (!prop || typeof prop !== 'object') {
          continue;
        }
        
        schemaProperties[key] = transformPropertySchema(prop);
      }
      
      // Build the complete JSON Schema object with explicit type: "object"
      // CRITICAL: Ensure type is explicitly set as a string literal, not inferred
      // Remove any undefined values that could cause serialization issues
      const jsonSchemaObj: {
        type: 'object';
        properties: Record<string, unknown>;
        required?: string[];
        additionalProperties: false;
      } = {
        type: 'object',
        properties: schemaProperties,
        additionalProperties: false,
      };
      
      // Add required array only if it has items
      if (required.length > 0 && required.length > 0) {
        jsonSchemaObj.required = required.filter((r): r is string => typeof r === 'string');
      }
      
      // Remove any undefined values to prevent serialization issues
      const cleanSchema = JSON.parse(JSON.stringify(jsonSchemaObj));
      
      // Ensure the schema object is a plain object literal
      // Remove any undefined values that could cause serialization issues
      const cleanProperties: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(cleanSchema.properties || {})) {
        if (value !== undefined && value !== null) {
          cleanProperties[key] = value;
        }
      }
      
      const schemaForJsonSchema: {
        type: 'object';
        properties: Record<string, unknown>;
        required?: string[];
        additionalProperties: false;
      } = {
        type: 'object',
        properties: cleanProperties,
        additionalProperties: false,
      };
      
      // Only add required if it exists and has items
      if (cleanSchema.required && Array.isArray(cleanSchema.required) && cleanSchema.required.length > 0) {
        schemaForJsonSchema.required = cleanSchema.required.filter((r: unknown): r is string => typeof r === 'string' && r.length > 0);
      }
      
      // Verify the schema before passing to jsonSchema
      if (schemaForJsonSchema.type !== 'object') {
        throw new Error(`Schema type is "${schemaForJsonSchema.type}" not "object"`);
      }
      
      // Use jsonSchema() wrapper - required by AI SDK v5
      // jsonSchema() wraps the schema in { jsonSchema: { ... } }
      // The tool() function will unwrap this correctly when inputSchema is used
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const wrappedSchema = jsonSchema(schemaForJsonSchema as any);
      
      const toolDefObj = {
        description: toolDef.description,
        inputSchema: wrappedSchema,
        execute: async (args: Record<string, unknown>) => {
          const result = await callMCPTool(toolDef.name, args);
          return result;
        },
      };
      
      // @ts-expect-error - Dynamic tool schemas work at runtime
      toolsObject[toolDef.name] = tool(toolDefObj);
    }

    const openai = createOpenAI({
      apiKey: OPENAI_API_KEY,
    });

    // Convert messages to the format expected by the model
    // useChat sends messages with {role, content}, but convertToModelMessages expects UIMessage[] with parts
    // Transform messages to UIMessage format if needed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uiMessages = messages.map((msg: any) => {
      if (msg.parts) {
        // Already in UIMessage format
        return msg;
      }
      // Convert {role, content} to UIMessage format with parts
      return {
        role: msg.role,
        parts: [
          {
            type: 'text',
            text: msg.content || '',
          },
        ],
      };
    });

    let modelMessages;
    try {
      modelMessages = convertToModelMessages(uiMessages);
    } catch (error) {
      console.error('Error converting messages:', error);
      console.error('UI Messages:', JSON.stringify(uiMessages, null, 2));
      return new Response(
        JSON.stringify({ 
          error: 'Failed to convert messages',
          details: error instanceof Error ? error.message : String(error),
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Check if the last message is about creator data - if not, don't include tools
    // Use the extracted lastMsgContent from above (already handles both formats)
    const lastMessageContent = lastMsgContent.toLowerCase();
    
    const creatorDataKeywords = ['creator', 'analytics', 'video', 'payout', 'views', 'post', 'kalshi', 'dashboard', 'earnings', 'spend', 'compare', 'comparison', 'vs', 'versus'];
    const isCreatorDataQuery = creatorDataKeywords.some(keyword => lastMessageContent.includes(keyword));
    
    // Only include tools for creator data queries
    const toolsToUse = isCreatorDataQuery && Object.keys(toolsObject).length > 0 ? toolsObject : undefined;
    
    const result = streamText({
      model: openai(model),
      messages: modelMessages,
      tools: toolsToUse,
      // CRITICAL: Enable multi-step tool calling in AI SDK v5
      // Without stopWhen, defaults to stepCountIs(1) which stops after tool execution
      // With stopWhen: stepCountIs(5), allows: Step 1 (tool call) → Step 2 (text response) → additional steps if needed
      stopWhen: stepCountIs(5),
      system: getSystemPrompt(!!toolsToUse),
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('MCP API error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
