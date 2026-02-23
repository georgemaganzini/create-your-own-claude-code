import OpenAI from "openai";
import { readFileSync } from "fs";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";


  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const model = "anthropic/claude-haiku-4.5"

  const messages = [
    {role: "user", content: prompt},
  ];

  const tools = [
    {
      "type": "function",
      "function": {
        "name": "Read",
        "description": "Read and return the contents of a file",
        "parameters": {
          "type": "object",
          "properties": {
            "file_path": {
              "type": "string",
              "description": "The path to the file to read"
            }
          },
          "required": ["file_path"]
        }
      }
    },
  ]

  const response = await client.chat.completions.create({
    model,
    messages,
    tools,
  });


  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  let choice = response.choices[0]
  if (choice) {
    let tool_calls = choice.message.tool_calls
    while (tool_calls) {
      messages.push(
        {
          role: "assistant",
          content: choice.message.content,
          tool_calls: tool_calls
        }
      )

      for (const tool of tool_calls) {
        console.log("tool.function:", tool.function)
        if (tool.function.name == "Read") {
          let path = JSON.parse(tool.function.arguments)
          const result = readFileSync(path.file_path, 'utf8');
          console.log("file data:", result)
          messages.push({
            role: "tool",
            tool_call_id: tool.id,
            content: result,
          })

          response = await client.chat.completions.create({
            model: "anthropic/claude-haiku-4.5",
            messages: [{ role: "user", content: messages }],
            tools: [
              {
                "type": "function",
                "function": {
                  "name": "Read",
                  "description": "Read and return the contents of a file",
                  "parameters": {
                    "type": "object",
                    "properties": {
                      "file_path": {
                        "type": "string",
                        "description": "The path to the file to read"
                      }
                    },
                    "required": ["file_path"]
                  }
                }
              },
            ]
          });
        }
      };

      continue;
    }
  }

  console.log("test output, 'content'")
  console.log(response.choices[0].message.content);
}

main();
