const https=require('node:https');

// const server=https.createServer((req,res)=>{
//     res.end('hello world');
// });


// // 监听端口 3001
// server.listen(3001,()=>{
//     console.log('server is running at https://localhost:3001');
// });

https.get('https://api.juejin.cn/content_api/v1/content/article_rank?category_id=1&type=hot&count=3&from=1&aid=2608&uuid=7145810834685003271&spider=0'),
(res=>{
    res.on('data',(data)=>{
        chunk+=data;
    })
    res.on('end',()=>{
        // chunk=JSON.parse(chunk);
        console.log(chunk);
    })
})



