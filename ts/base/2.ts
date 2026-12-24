//类型系统
// boolean\string\number\object\null\undefined\symbol\bigint

let a="hello"
let b=new String("hello")// String  包装类型

b=a
// a=b  报错



let obj:Object
obj=true
obj='hi'
obj={}
obj=[]
// obj=null  // 报错
// obj=undefined  // 报错
obj=Symbol("id")
obj=100n

let obj2:{}
obj2={}
obj2=[]
obj2='1'


let obj3:object
obj3={}
obj3=[]
obj3=function(){}

// obj3='123'  // 报错
// obj3=100  // 报错


let s: 'hello'
s='hello'
//s='hi'  // 报错


let f:number | string
f=100
f='nb'


let gender:'male' | 'female'
gender='male'
gender='female'



let h:string&number

let j:{name:string}&{age:number}
j={
    name:'张三',
    age:18,
    // sex:'male',// 报错
}

type Age=number|string
let age:Age=18

const k={
    x:0
}
// console.log(typeof age);
type T0=typeof k // 类型：{x:number}
