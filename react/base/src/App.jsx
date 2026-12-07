import { useState, useRef } from 'react'
import './app.css'



function App() {
    const [age, setAge] = useState(18);//返回[18,setAge(()=>{})]
    const list = ['html', 'css', 'js', 'react']
    const usernameRef = useRef(null)
    const passwordRef = useRef(null)
    const login=()=>{
        console.log(usernameRef.current.value,passwordRef.current.value)
    }

    return (
        <div>
            <h2>hello world</h2>
            <p>age:{age}</p>
            <button className='btn' onClick={() => { setAge(age + 1); }}>点击增加年龄</button>
            {
                list.map((item) => {
                    return <div key={item}>{item}</div>
                })
            }
            <div className="login">
                <input placeholder="请输入用户名" ref={usernameRef} />
                <input placeholder="请输入密码" ref={passwordRef} />
                <button onClick={login}>登录</button>

            </div>


        </div>
    )
}

export default App