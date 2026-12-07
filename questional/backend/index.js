import Koa from 'koa';
// import Router from '@koa/router';
const app = new Koa();
import homeRouter from './routes/home.js';
import cors from '@koa/cors';
import bodyparser from 'koa-bodyparser';
import questionRouter from './routes/question.js';



// 跨端口访问（如前端 5500 → 后端 3000）需要回显 Origin 并允许携带 cookie
app.use(cors({ origin: (ctx) => ctx.get('Origin'), credentials: true }));

// 解析 POST 请求的 JSON 请求体
app.use(bodyparser());



app.use(homeRouter.routes());

// app.use((ctx)=>{
//     ctx.body='你好，世界';
// })

app.use(questionRouter.routes());





app.listen(3000,()=>{
    console.log('server is running at port 3000');
})
