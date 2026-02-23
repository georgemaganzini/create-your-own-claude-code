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

  const response = await client.chat.completions.create({
    model: "anthropic/claude-haiku-4.5",
    messages: [{ role: "user", content: prompt }],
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

  // while (false) {


    if (!response.choices || response.choices.length === 0) {
      throw new Error("no choices in response");
    }
    let choices = response.choices[0]
    if (choices) {
      let tool_calls = choices.message.tool_calls
      console.log("message:", choices.message)
      if (tool_calls) {
        tool_calls.forEach(tool => {
          if (tool.function.name == "Read") {
            let path = JSON.parse(tool.function.arguments)
            const data = readFileSync(path.file_path, 'utf8');
            console.log("file data:", data)
          }
        });
      }
    }
  // }

  // TODO: Uncomment the lines below to pass the first stage
  console.log("test output, 'content'")
  console.log(response.choices[0].message.content);
}

main();
