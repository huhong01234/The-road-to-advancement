const http=require('node:http');

const server=http.createServer((req,res)=>{//req：请求对象 res：响应对象
    // console.log(req.url);
    // res.end('hello world');
    if(req.url==='/home'){
        res.end('welcom to home page');
    }else if(req.url==='/about'){
        res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
        res.end('关于我们页面');
    }else{
        res.end('404 not found');
    }
});

// 监听端口 3000
server.listen(3000,()=>{
    console.log('server is running at http://localhost:3000');
});

