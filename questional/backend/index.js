import Koa from 'koa';
// import Router from '@koa/router';
const app = new Koa();
import homeRouter from './routes/home.js';
import cors from '@koa/cors';
import questionRouter from './routes/question.js';



app.use(cors());



app.use(homeRouter.routes());

// app.use((ctx)=>{
//     ctx.body='你好，世界';
// })

app.use(questionRouter.routes());





app.listen(3000,()=>{
    console.log('server is running at port 3000');
})
