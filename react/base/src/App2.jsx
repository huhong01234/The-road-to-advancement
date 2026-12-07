import React,{useState} from 'react'
import Home from './home'
import About from './about'


function App2() {
    const [nav,setNav]=useState('home')
    const changeNav=(item)=>{
        setNav(item)
    }
  return (
    <div>
        <div className='header' style={{display:'flex',gap:'20px'}}>
            <div onClick={()=>changeNav('home')}>首页</div>
            <div onClick={()=>changeNav('About')}>关于</div>
        </div>
        <div className='context'>
            {
                nav==='home'?<Home></Home>:<About></About>

            }
        </div>
    </div>
  )
}

export default App2