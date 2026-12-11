import React, { useState } from 'react'

function App() {
    const [result, setResult] = useState('')
    const [input, setInput] = useState('你好，帮我列出../目录下的所有文件')

    const send = async () => {
        // console.log('发送')
        setResult('思考中...')
        const response = await fetch('http://localhost:3000/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                msg: input
            })
        })
        const data = await response.json()
        console.log(data.msg)
        setResult(data.msg)

    }

    return (
        <div className="app">
            <div>
                <input type="text" defaultValue={input} onChange={(e) => setInput(e.target.value)} />
                <button onClick={send}>发送</button>
            </div>
            <div className="output">{result}</div>

        </div>
    )
}

export default App