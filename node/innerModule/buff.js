// const {Buffer}=require('node:buffer');//引入buffer类
// const buff=new Buffer.from('hello world','utf-8');//创建一个buffer对象
// console.log(buff.toString());//将buffer对象转换为字符串

const{Blob}=require('node:buffer');
const buff1=new Buffer.from('hello world','utf-8');
console.log(buff1.toString());
