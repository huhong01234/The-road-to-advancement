import 'dotenv/config'
import { streamText, type ModelMessage } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { createMockModel } from './mock-model.ts'
import { createInterface } from 'node:readline'
import { agentLoop, type BudgetState } from './agent/loop.ts'
import { ToolRegistry } from './tools/tool-registry.ts'
import { allTools } from './tools/file-tools.ts'
import { bashTool } from './tools/shell-tool.ts'
import { webFetchTool ,pickSearchTool} from './tools/web-search.ts'



const qwen = createOpenAI({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.DASHSCOPE_API_KEY,
})

const model = process.env.DASHSCOPE_API_KEY ? qwen.chat('deepseek-v4.1-flash-1214') : createMockModel()

const rl = createInterface({
    input: process.stdin,//从标准输入读取
    output: process.stdout,//输出到标准输出
})
const messages: ModelMessage[] = []
const SYSTEM = '你是一个Flying_Bird_Agent，一个专注于软件开发的AI助手，你说话简洁明了，喜欢用代码解决用户的问题。如果用户的问题不够清晰，你会反问而不是瞎猜。'
const budget: BudgetState = { used: 0, limit: 100000 }
const registry = new ToolRegistry()
registry.register(...allTools, bashTool, webFetchTool,pickSearchTool())
console.log(`已注册${registry.getAll().length}个工具`);
for (const tool of registry.getAll()) {
    const flags=[
        tool.isConcurrecySafe?'并行':'串行',
        tool.isReadOnly?'只读':'可写',
    ].join(',')
    console.log(`- ${tool.name}(${flags})`);
}

function ask() {
    rl.question('\nYou:', async (input) => {
        const trimmed = input.trim()
        if (!trimmed || trimmed === 'exit') {
            rl.close()
            return
        }
        messages.push({ role: 'user', content: trimmed })

        await agentLoop(model, registry, messages, SYSTEM, budget)//自己定义的Agent循环
        ask()
    })
}
ask()