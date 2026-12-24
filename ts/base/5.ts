// interface 接口
interface Person{
    name:string,
    age:number,
    readonly sex:'male'|'female',
    girlfriend?:boolean,
}

const c:Person={
    name:'张三',
    age:18,
    sex:'male',
    // boyfriend:true,// 报错
}
// c.sex='female' // 报错

