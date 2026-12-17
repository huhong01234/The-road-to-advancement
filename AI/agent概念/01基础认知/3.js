while(true){
//准备上下文（压缩，组装）
    const response= await llm.chat(messages)

    //是否继续往下走（是否有工具调用、流式输出是否中断、Hoo是否阻止了后续的执行、超出了最大执行次数、上下文是否太长、）
    if (response.tool_call.length==0){
        break
    }
    for (const tool_call of response.tool_call){//工具的串行、并发执行
        const result=await executeTool(tool_call)
        messages.push(result)
    }
}