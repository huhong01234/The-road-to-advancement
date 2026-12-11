import express from 'express'
import cors from 'cors'// 跨域(协议、域名、端口不同)
const app = express()
import { LLM } from '../lib/llm.js'

const llm = new LLM('qwen3.5:0.8b', 'http://localhost:11434', 'sk-xxx')



app.use(express.json())
app.use(cors())



app.post('/chat', async (req, res) => {
    const { msg } = req.body
    const message = [
        { role: 'system', content: '你是一个AI助手,如果有需要，你可以直接调用ListFiles工具来查找目录下的所有文件' },
        { role: 'user', content: msg },
    ]
    //跟ollama qwen 模型交互
    const reply = await llm.chat(message)
    res.json({
        msg: reply,
    })




})





app.listen(3000, () => {
    console.log('服务器 is running on port 3000')
})
