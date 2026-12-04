const Koa=require('koa')
// const Router=require('@koa/router')
const app=new Koa()
// const router=new Router()
const userRouter=require('./routes/user.js')
app.use(userRouter.routes())
// function main(ctx){//中间件
//     ctx.body='hello koa'
// }
// app.use(main)
// router.get('/login',(ctx)=>{
//     ctx.body='登录成功'
// })

// app.use(router.routes())

const homeRouter=require('./routes/home.js')
app.use(homeRouter.routes())



app.listen(3000,()=>{
    console.log('server is running at http://localhost:3000')
})
