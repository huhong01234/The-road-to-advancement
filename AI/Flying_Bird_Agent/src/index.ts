import 'dotenv/config'
import { streamText, type ModelMessage } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { createMockModel } from './mock-model.ts'
import { createInterface } from 'node:readline'
import { weatherTool } from './tools/utility-tools.ts'
import { agentLoop, type BudgetState } from './agent/loop.ts'



const qwen = createOpenAI({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.DASHSCOPE_API_KEY,
})

const model = process.env.DASHSCOPE_API_KEY ? qwen.chat('qwen3.8-max-0902') : createMockModel()

const rl = createInterface({
    input: process.stdin,//从标准输入读取
    output: process.stdout,//输出到标准输出
})
const messages: ModelMessage[] = []
const tools = { get_weather: weatherTool, }
const SYSTEM = '你是一个Flying_Bird_Agent，一个专注于软件开发的AI助手，你说话简洁明了，喜欢用代码解决用户的问题。如果用户的问题不够清晰，你会反问而不是瞎猜。'
const budget: BudgetState = { used: 0, limit: 10000 }
// async function main() {

//     const  result  = streamText({
//         model: model as any,
//         prompt: '用一句话介绍一下你自己',
//     })
//     for await (const chunk of result.textStream) {
//         process.stdout.write(chunk)
//     }
//     console.log()
// }
// main()

function ask() {
    rl.question('\nYou:', async (input) => {
        const trimmed = input.trim()
        if (!trimmed || trimmed === 'exit') {
            rl.close()
            return
        }
        messages.push({ role: 'user', content: trimmed })

        await agentLoop(model, tools, messages, SYSTEM, budget)//自己定义的Agent循环
        ask()
    })
}
ask()