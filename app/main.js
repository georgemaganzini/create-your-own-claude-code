import OpenAI from "openai";
import { writeFileSync, readFileSync } from "fs";
import { spawnSync } from "child_process";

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
  
  let messages = [
    {role: "user", content: prompt},
  ];
  
  let tools = [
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
    {
      "type": "function",
      "function": {
        "name": "Write",
        "description": "Write content to a file",
        "parameters": {
          "type": "object",
          "required": ["file_path", "content"],
          "properties": {
            "file_path": {
              "type": "string",
              "description": "The path of the file to write to"
            },
            "content": {
              "type": "string",
              "description": "The content to write to the file"
            }
          }
        }
      }
    },
    {
      "type": "function",
      "function": {
        "name": "Bash",
        "description": "Execute a shell command",
        "parameters": {
          "type": "object",
          "required": ["command"],
          "properties": {
            "command": {
              "type": "string",
              "description": "The command to execute"
            }
          }
        }
      }
    }
  ]
  
  let response = await client.chat.completions.create({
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
        if (tool.function.name == "Read") {
          let readPath = JSON.parse(tool.function.arguments)
          let result = readFileSync(readPath.file_path, 'utf8');
          
          messages.push({
            role: "tool",
            tool_call_id: tool.id,
            content: result,
          })
        }

        if (tool.function.name == "Write") {
          let args = JSON.parse(tool.function.arguments)
          let writePath = args.file_path
          let writeContent = args.content
          writeFileSync(writePath, writeContent);

          messages.push({
            role: "tool",
            tool_call_id: tool.id,
            content: 'File written successfully',
          })
        }

        if (tool.function.name == "Bash") {
          let args = JSON.parse(tool.function.arguments)
          let command = args.command

          let output = spawnSync(command, {
            shell: true,
            encoding: "utf8",
          })

          messages.push({
            role: "tool",
            tool_call_id: tool.id,
            content: JSON.stringify({
              stdout: output.stdout ?? "",
              stderr: output.stderr ?? "",
            }),
          })
        }

      };
      
      response = await client.chat.completions.create({
        model,
        messages,
        tools,
      });
      
      tool_calls = response.choices[0].message.tool_calls
      
      continue;
    }
  }
  
  console.log(response.choices[0].message.content);
}

main();
