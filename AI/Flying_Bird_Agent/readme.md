# 开发一个智能体

## 初始化
1. pnpm add ai @ai-sdk/openai  dotenv
 - ai:是一个 vercel 的AI SDK，没有它那就用fetch发送请求，有了它就不需要自己处理SSE流式解析、错误重试、请求格式等基本工作
 - @ai-sdk/openai ：是openAI兼容协议适配器
 - dotenv：是环境变量的解析工具

2. 配置 tsconfig.json


## 进程持久化
 1. readline:读取用户输入
 2. 消息历史：把之前的对话传给模型


 ### 模型的调用
 1. 调用模型：streamText + model
 2. 消息管理：messages数组，用于存储用户和模型的对话
 3. 交互循环：ask函数递归，用于与用户进行交互，readline -> streamText -> push -> readline 的循环




# 从能聊天到能干活
 - 差一个循环：模型不止跑一次，而是跑一个循环----想、做、看结果
 - think -> act -> observe

 ## 工具组成
 1. description
 2. inputSchema
 3. execute(执行器)

## streamText + whenstop
导致了 AI SDK 会自动创建一个循环，直到stopWhen条件不满足循环结束。但这个循环是隐藏起来的，我们无法干预。

- 生产级别的Agent都需要自己能控制循环，每次循环中间做一些其他的操作。比如：token追踪、超时处理、错误处理等。
## 自己手动开发Agent Loop
1. 定义了工具：（description, inputSchema, execute）
2. streamText 加了 tools 参数
3. 用 fullStream 替换 textStream 处理工具调用和结果返回
4. 加了一个while循环，每次循环处理一个消息

# 给 Agent 装保险丝

1. 死循环检测
- 通用重复（单个工具调用重复，参数相同，结果也相同）
- 乒乓循环：A-B-A-B 重复调用，结果也无进展

* 工具指纹：工具名+参数做一次确定性的JSON序列化，然后哈希加密。
* 同样的输入+同样的输出===无进展
* 滑动窗口：维护一个窗口，窗口内存储最近的工具调用记录。如果窗口内有重复的工具调用记录，说明有死循环。

- 5次：提醒模型、8次：阻断工具调用，强制结束循环，10次：强制结束循环

2. Token预算
- 模型的过度生成
- 用户直接方便查看token的使用情况
* 输入+输出=token消耗



3. API容错
- 做错误分类
- 值得重试的错误就采用指数退避+随机抖动的方式重试
- 在没一次循环中都要检查LLM的返回，如果存在错误信息，就重试。



# 工具系统（Tool System）
1. 打造一个工具注册表（Tool Registry）(解耦工具的定义和调用)
2. 打造真实工具
3. 工具并发的问题：同时写入和读取文件，会导致文件内容不一致。
- 解决：打造一个读写锁，允许并发的工具获取共享锁，不允许并发的工具 获取一个”独占锁“


## 工具列表
1. 读取文件 readFile
2. 写入文件 writeFile
3. 读取目录下的所有文件和子目录 listDir
4. 编辑文件 editFile
5. 按模式找文件 glob
6. 精准搜索内容 grep
7. 命令执行工具 bash
8. 抓取网页 fetchUrl
9. 搜索网络 search  (tavily 搜索引擎 内容提取很准确)
